-- Existing RFQs have no approved destination. Never choose one on behalf of a customer.
ALTER TABLE quotation_requests ADD COLUMN address_id uuid REFERENCES customer_addresses(id) ON DELETE SET NULL;
CREATE INDEX quotation_requests_address_id_idx ON quotation_requests(address_id);
