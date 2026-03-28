-- Ecommerce DB Schema for Advanced Analytics
-- Designed for PostgreSQL

-- Drop existing tables and views if they exist to apply fresh schema
DROP MATERIALIZED VIEW IF EXISTS mv_daily_revenue CASCADE;
DROP VIEW IF EXISTS v_category_performance CASCADE;
DROP TABLE IF EXISTS payments CASCADE;
DROP TABLE IF EXISTS reviews CASCADE;
DROP TABLE IF EXISTS order_items CASCADE;
DROP TABLE IF EXISTS orders CASCADE;
DROP TABLE IF EXISTS products CASCADE;
DROP TABLE IF EXISTS categories CASCADE;
DROP TABLE IF EXISTS users CASCADE;

-- 1. Create Tables

CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    first_name VARCHAR(100) NOT NULL,
    last_name VARCHAR(100) NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    phone VARCHAR(50),
    registration_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    is_active BOOLEAN DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS categories (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100) UNIQUE NOT NULL,
    description TEXT,
    parent_category_id INT REFERENCES categories(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS products (
    id SERIAL PRIMARY KEY,
    category_id INT REFERENCES categories(id) ON DELETE SET NULL,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    price DECIMAL(10, 2) NOT NULL CHECK (price >= 0),
    stock_quantity INT NOT NULL DEFAULT 0 CHECK (stock_quantity >= 0),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS orders (
    id SERIAL PRIMARY KEY,
    user_id INT REFERENCES users(id) ON DELETE CASCADE,
    order_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    status VARCHAR(50) DEFAULT 'Pending' CHECK (status IN ('Pending', 'Processing', 'Shipped', 'Delivered', 'Cancelled')),
    total_amount DECIMAL(10, 2) NOT NULL DEFAULT 0.00
);

CREATE TABLE IF NOT EXISTS order_items (
    id SERIAL PRIMARY KEY,
    order_id INT REFERENCES orders(id) ON DELETE CASCADE,
    product_id INT REFERENCES products(id) ON DELETE RESTRICT,
    quantity INT NOT NULL CHECK (quantity > 0),
    unit_price DECIMAL(10, 2) NOT NULL CHECK (unit_price >= 0),
    -- Subtotal can be generated, but good for historical record in case price changes
    subtotal DECIMAL(10, 2) GENERATED ALWAYS AS (quantity * unit_price) STORED
);

CREATE TABLE IF NOT EXISTS payments (
    id SERIAL PRIMARY KEY,
    order_id INT REFERENCES orders(id) ON DELETE CASCADE,
    payment_method VARCHAR(50) NOT NULL CHECK (payment_method IN ('Credit Card', 'PayPal', 'Stripe', 'Bank Transfer')),
    payment_status VARCHAR(50) DEFAULT 'Pending' CHECK (payment_status IN ('Pending', 'Completed', 'Failed', 'Refunded')),
    payment_date TIMESTAMP,
    transaction_id VARCHAR(100) UNIQUE
);

CREATE TABLE IF NOT EXISTS reviews (
    id SERIAL PRIMARY KEY,
    product_id INT REFERENCES products(id) ON DELETE CASCADE,
    user_id INT REFERENCES users(id) ON DELETE CASCADE,
    rating INT NOT NULL CHECK (rating BETWEEN 1 AND 5),
    comment TEXT,
    review_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 2. Indexing for Performance
-- Indexes speed up foreign key lookups and commonly filtered columns.
CREATE INDEX IF NOT EXISTS idx_products_category ON products(category_id);
CREATE INDEX IF NOT EXISTS idx_orders_user ON orders(user_id);
CREATE INDEX IF NOT EXISTS idx_orders_date ON orders(order_date);
CREATE INDEX IF NOT EXISTS idx_order_items_order ON order_items(order_id);
CREATE INDEX IF NOT EXISTS idx_order_items_product ON order_items(product_id);
CREATE INDEX IF NOT EXISTS idx_payments_order ON payments(order_id);
CREATE INDEX IF NOT EXISTS idx_reviews_product ON reviews(product_id);

-- 3. Stored Functions and Procedures

-- Function to handle order processing with TRANSACTIONS
-- Showcases Transactions and Stored Functions
CREATE OR REPLACE FUNCTION process_new_order(
    p_user_id INT,
    p_status VARCHAR,
    p_items JSONB -- Expects array of {product_id, quantity, unit_price}
) RETURNS INT AS $$
DECLARE
    v_order_id INT;
    v_total DECIMAL(10, 2) := 0;
    item JSONB;
BEGIN
    -- Start order insertion
    INSERT INTO orders (user_id, status)
    VALUES (p_user_id, p_status)
    RETURNING id INTO v_order_id;
    
    -- Loop through JSONB items to insert order items and calculate total
    FOR item IN SELECT * FROM jsonb_array_elements(p_items)
    LOOP
        INSERT INTO order_items (order_id, product_id, quantity, unit_price)
        VALUES (
            v_order_id,
            (item->>'product_id')::INT,
            (item->>'quantity')::INT,
            (item->>'unit_price')::DECIMAL
        );
        
        -- Deduct stock
        UPDATE products 
        SET stock_quantity = stock_quantity - (item->>'quantity')::INT
        WHERE id = (item->>'product_id')::INT;
        
        -- Add to total
        v_total := v_total + ((item->>'quantity')::INT * (item->>'unit_price')::DECIMAL);
    END LOOP;
    
    -- Update the order total amount
    UPDATE orders SET total_amount = v_total WHERE id = v_order_id;
    
    RETURN v_order_id;
EXCEPTION
    WHEN OTHERS THEN
        -- Transaction is automatically rolled back if error occurs in function
        RAISE;
END;
$$ LANGUAGE plpgsql;


-- 4. Views for Analytics

-- Standard View to get basic category performance
CREATE OR REPLACE VIEW v_category_performance AS
SELECT 
    c.name AS category_name,
    COUNT(DISTINCT p.id) AS total_products,
    SUM(oi.quantity) AS total_items_sold,
    SUM(oi.subtotal) AS total_revenue
FROM categories c
LEFT JOIN products p ON c.id = p.category_id
LEFT JOIN order_items oi ON p.id = oi.product_id
LEFT JOIN orders o ON oi.order_id = o.id AND o.status != 'Cancelled'
GROUP BY c.name;


-- Materialized View for fast reporting on Daily Revenue & Metrics
-- Refreshed asynchronously for performance (e.g., via a pg_cron job)
CREATE MATERIALIZED VIEW IF NOT EXISTS mv_daily_revenue AS
SELECT 
    DATE(o.order_date) AS order_date,
    COUNT(DISTINCT o.id) AS total_orders,
    SUM(o.total_amount) AS total_revenue,
    AVG(o.total_amount) AS average_order_value,
    COUNT(DISTINCT o.user_id) AS unique_customers
FROM orders o
WHERE o.status != 'Cancelled'
GROUP BY DATE(o.order_date)
ORDER BY DATE(o.order_date) DESC;

CREATE UNIQUE INDEX IF NOT EXISTS idx_mv_daily_revenue_date ON mv_daily_revenue(order_date);
