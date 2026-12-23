-- Append-only configuration proposals. No activation column or active table writes.
CREATE TABLE configuration_drafts (
 id uuid PRIMARY KEY,
 topic varchar(24) NOT NULL CHECK (topic IN ('SELLER','TAX','DELIVERY','OPERATIONS','SUPPORT')),
 code varchar(40) NOT NULL CHECK (code ~ '^[A-Z0-9_-]{1,40}$'),
 version integer NOT NULL CHECK (version>0),
 valid_from date NOT NULL,
 valid_until date,
 body jsonb NOT NULL CHECK (jsonb_typeof(body)='object' AND octet_length(body::text)<=16384),
 author_id uuid NOT NULL REFERENCES users(id) ON UPDATE CASCADE ON DELETE RESTRICT,
 created_at timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CHECK(valid_until IS NULL OR valid_until>valid_from),
 UNIQUE(topic,code,version),
 UNIQUE(id,author_id)
);
CREATE INDEX configuration_drafts_topic_created_at_id_idx ON configuration_drafts(topic,created_at,id);
CREATE TABLE configuration_reviews (
 draft_id uuid PRIMARY KEY,
 author_id uuid NOT NULL,
 reviewer_id uuid NOT NULL REFERENCES users(id) ON UPDATE CASCADE ON DELETE RESTRICT,
 decision varchar(20) NOT NULL CHECK(decision IN ('ENDORSED','REJECTED')),
 note varchar(500) NOT NULL CHECK(length(btrim(note))>=3),
 created_at timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY(draft_id,author_id) REFERENCES configuration_drafts(id,author_id) ON UPDATE CASCADE ON DELETE RESTRICT,
 UNIQUE(draft_id,author_id),
 CHECK (reviewer_id<>author_id)
);
CREATE INDEX configuration_reviews_reviewer_id_idx ON configuration_reviews(reviewer_id);
REVOKE ALL ON configuration_drafts,configuration_reviews FROM PUBLIC;
