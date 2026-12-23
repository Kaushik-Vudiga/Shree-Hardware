-- Optional authenticated ciphertext for the local private proof store.
ALTER TABLE wholesale_documents ADD COLUMN sealed_content bytea,
ADD CONSTRAINT proof_blob_size CHECK (sealed_content IS NULL OR
  (octet_length(sealed_content) = file_size_bytes + 28 AND file_size_bytes BETWEEN 1 AND 524288));
CREATE UNIQUE INDEX one_local_proof_per_kind ON wholesale_documents(application_id, document_type) WHERE sealed_content IS NOT NULL;
