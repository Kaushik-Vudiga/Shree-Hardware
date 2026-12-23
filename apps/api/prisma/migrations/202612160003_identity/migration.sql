-- V2 FR-04. The reviewed schema lacked reset state.
CREATE TABLE password_resets (
  user_id uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  token_hash char(64) UNIQUE NOT NULL,
  expires_at timestamptz(3) NOT NULL
);
-- Registration can never choose the assigned role.
CREATE FUNCTION public.grant_retail() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
BEGIN
  INSERT INTO public.user_roles(user_id, role_id)
    VALUES (NEW.id, (SELECT id FROM public.roles WHERE name='CUSTOMER_RETAIL'));
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.grant_retail() FROM PUBLIC;
CREATE TRIGGER register_retail AFTER INSERT ON users FOR EACH ROW EXECUTE FUNCTION public.grant_retail();
