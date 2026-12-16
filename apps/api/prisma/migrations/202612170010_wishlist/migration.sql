-- FR-05. Only product membership is persisted. Price, entitlement and stock stay live.
CREATE TABLE wishlist_items (
 user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE ON UPDATE CASCADE,
 product_id uuid NOT NULL REFERENCES products(id) ON DELETE CASCADE ON UPDATE CASCADE,
 created_at timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 PRIMARY KEY (user_id,product_id)
);
CREATE INDEX wishlist_items_product_id_idx ON wishlist_items(product_id);
