ALTER TABLE quotations ADD COLUMN calculation_hash CHAR(64);
CREATE UNIQUE INDEX single_live_quote_per_request ON quotations(request_id)
WHERE status IN ('SENT','ACCEPTED','CONVERTED');
