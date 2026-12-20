BEGIN;
CREATE TABLE email_verifications (
  user_id uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  email varchar(320) NOT NULL,
  token_hash char(64) UNIQUE NOT NULL CHECK(token_hash ~ '^[0-9a-f]{64}$'),
  issued_at timestamptz(3) NOT NULL DEFAULT clock_timestamp(),
  expires_at timestamptz(3) NOT NULL DEFAULT clock_timestamp()+interval '15 minutes',
  CHECK (expires_at > issued_at AND expires_at <= issued_at + interval '16 minutes')
);
CREATE INDEX email_verification_expiry ON email_verifications(expires_at);

CREATE FUNCTION issue_email_verification(account_id uuid, digest text) RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE address text;
BEGIN
  SELECT email INTO address FROM public.users
    WHERE id=account_id AND status='ACTIVE' AND email_verified_at IS NULL FOR UPDATE;
  IF NOT FOUND THEN RETURN NULL; END IF;
  INSERT INTO public.email_verifications AS v(user_id,email,token_hash)
    VALUES(account_id,address,digest)
    ON CONFLICT (user_id) DO UPDATE SET email=excluded.email, token_hash=excluded.token_hash,
      issued_at=excluded.issued_at, expires_at=excluded.expires_at
    WHERE v.issued_at<=clock_timestamp()-interval '60 seconds';
  IF NOT FOUND THEN RETURN NULL; END IF;
  RETURN address;
END $$;
REVOKE ALL ON FUNCTION issue_email_verification(uuid,text) FROM PUBLIC;

-- No direct user verification update privilege. Consume inside the caller's
-- transaction so a failed audit rolls back the status and the challenge.
CREATE FUNCTION consume_email_verification(account_id uuid, digest text) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE address text;
BEGIN
  SELECT email INTO address FROM public.users
    WHERE id=account_id AND status='ACTIVE' AND email_verified_at IS NULL FOR UPDATE;
  IF NOT FOUND THEN RETURN false; END IF;
  DELETE FROM public.email_verifications
    WHERE user_id=account_id AND token_hash=digest AND email=address AND expires_at>clock_timestamp();
  IF NOT FOUND THEN RETURN false; END IF;
  UPDATE public.users SET email_verified_at=clock_timestamp(),updated_at=clock_timestamp()
    WHERE id=account_id;
  RETURN true;
END $$;
REVOKE ALL ON FUNCTION consume_email_verification(uuid,text) FROM PUBLIC;

-- One fixed 60-second window per action and pseudonymous principal. Retain
-- the existing in-process guard before doing any database work.
CREATE TABLE auth_windows (
  bucket char(64) PRIMARY KEY CHECK(bucket ~ '^[0-9a-f]{64}$'),
  expires_at timestamptz NOT NULL,
  attempts smallint NOT NULL CHECK (attempts BETWEEN 1 AND 8)
);
CREATE INDEX auth_window_expiry ON auth_windows(expires_at);
CREATE FUNCTION take_auth_attempt(subject_key text) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE stamp timestamptz := clock_timestamp();
BEGIN
  DELETE FROM public.auth_windows WHERE bucket IN (
    SELECT bucket FROM public.auth_windows WHERE expires_at<=stamp AND bucket<>subject_key
    ORDER BY expires_at LIMIT 8 FOR UPDATE SKIP LOCKED
  );
  INSERT INTO public.auth_windows AS w(bucket,expires_at,attempts)
    VALUES(subject_key,stamp+interval '60 seconds',1)
    ON CONFLICT(bucket) DO UPDATE
      SET attempts=CASE WHEN w.expires_at<=stamp THEN 1 ELSE w.attempts+1 END,
          expires_at=CASE WHEN w.expires_at<=stamp THEN stamp+interval '60 seconds' ELSE w.expires_at END
      WHERE w.expires_at<=stamp OR w.attempts<8;
  RETURN FOUND;
END $$;
REVOKE ALL ON FUNCTION take_auth_attempt(text) FROM PUBLIC;
COMMIT;
