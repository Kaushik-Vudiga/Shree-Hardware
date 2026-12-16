CREATE TABLE invoice_sequences (
 financial_year varchar(9) PRIMARY KEY,
 last_number integer NOT NULL CHECK (last_number > 0)
);
