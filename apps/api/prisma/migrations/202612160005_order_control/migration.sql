ALTER TYPE "OrderPaymentStatus" ADD VALUE 'NOT_REQUIRED';
ALTER TABLE orders ADD COLUMN submission_key UUID, ADD COLUMN calculation_hash CHAR(64);
CREATE UNIQUE INDEX orders_customer_id_submission_key_key ON orders(customer_id,submission_key);
CREATE UNIQUE INDEX one_capture_per_attempt ON payment_transactions(payment_attempt_id)
WHERE transaction_type='CAPTURE' AND status='SUCCESS';
