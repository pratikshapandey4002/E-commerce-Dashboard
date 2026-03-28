const express = require('express');
const router = express.Router();
const db = require('../db');

// 1. Revenue Summary (Aggregations & Math)
router.get('/revenue-summary', async (req, res, next) => {
  try {
    const query = `
      SELECT 
        SUM(total_amount) AS total_revenue,
        COUNT(id) AS total_orders,
        AVG(total_amount) AS average_order_value
      FROM orders
      WHERE status != 'Cancelled';
    `;
    const { rows } = await db.query(query);
    res.json(rows[0]);
  } catch (err) {
    next(err);
  }
});

// 2. Sales Trend (Using Materialized View & Window Functions for Running Total)
router.get('/sales-trend', async (req, res, next) => {
  try {
    const query = `
      SELECT 
        order_date,
        total_revenue,
        SUM(total_revenue) OVER (ORDER BY order_date ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW) as running_total
      FROM mv_daily_revenue
      ORDER BY order_date ASC
      LIMIT 30; -- Last 30 days
    `;
    const { rows } = await db.query(query);
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

// 3. Top Selling Products (Complex JOINs, Aggregations, GROUP BY, ORDER BY)
router.get('/top-products', async (req, res, next) => {
  try {
    const query = `
      SELECT 
        p.id,
        p.name AS product_name,
        c.name AS category_name,
        SUM(oi.quantity) AS total_sold,
        SUM(oi.subtotal) AS total_revenue
      FROM products p
      INNER JOIN categories c ON p.category_id = c.id
      INNER JOIN order_items oi ON p.id = oi.product_id
      INNER JOIN orders o ON oi.order_id = o.id
      WHERE o.status != 'Cancelled'
      GROUP BY p.id, p.name, c.name
      ORDER BY total_sold DESC
      LIMIT 10;
    `;
    const { rows } = await db.query(query);
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

// 4. Top Customers (CTEs, Window Functions RANK, GROUP BY, HAVING)
router.get('/top-customers', async (req, res, next) => {
  try {
    const query = `
      WITH CustomerSpends AS (
        SELECT 
          u.id,
          u.first_name,
          u.last_name,
          COUNT(o.id) AS total_orders,
          SUM(o.total_amount) AS total_spent
        FROM users u
        LEFT JOIN orders o ON u.id = o.user_id AND o.status != 'Cancelled'
        GROUP BY u.id, u.first_name, u.last_name
        HAVING SUM(o.total_amount) > 0
      )
      SELECT 
        *,
        RANK() OVER (ORDER BY total_spent DESC) as spend_rank
      FROM CustomerSpends
      ORDER BY spend_rank
      LIMIT 10;
    `;
    const { rows } = await db.query(query);
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

// 5. Category Revenue (JOINs, Aggregations)
router.get('/category-revenue', async (req, res, next) => {
  try {
    const query = `
      SELECT 
        c.name AS name,
        COALESCE(SUM(oi.subtotal), 0)::FLOAT AS value
      FROM categories c
      LEFT JOIN products p ON c.id = p.category_id
      LEFT JOIN order_items oi ON p.id = oi.product_id
      LEFT JOIN orders o ON oi.order_id = o.id AND o.status != 'Cancelled'
      GROUP BY c.name
      HAVING SUM(oi.subtotal) > 0
      ORDER BY value DESC;
    `;
    const { rows } = await db.query(query);
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

// 6. Product Search (ILIKE for pattern matching, LIMIT OFFSET for pagination)
router.get('/products-search', async (req, res, next) => {
  try {
    const { q = '', page = 1, limit = 10 } = req.query;
    const offset = (page - 1) * limit;
    
    const query = `
      SELECT 
        p.id, p.name, p.price, p.stock_quantity, c.name AS category
      FROM products p
      LEFT JOIN categories c ON p.category_id = c.id
      WHERE p.name ILIKE $1 OR p.description ILIKE $1
      ORDER BY p.name ASC
      LIMIT $2 OFFSET $3;
    `;
    const values = [`%${q}%`, parseInt(limit), parseInt(offset)];
    
    const { rows } = await db.query(query, values);
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

// 7. Customer Insights (Repeat vs New) - Advanced Aggregation
router.get('/customer-insights', async (req, res, next) => {
  try {
    const query = `
      WITH CustomerOrderCounts AS (
        SELECT user_id, COUNT(id) AS order_count
        FROM orders
        GROUP BY user_id
      )
      SELECT 
        SUM(CASE WHEN order_count = 1 THEN 1 ELSE 0 END) AS new_customers,
        SUM(CASE WHEN order_count > 1 THEN 1 ELSE 0 END) AS repeat_customers
      FROM CustomerOrderCounts;
    `;
    const { rows } = await db.query(query);
    res.json(rows[0]);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
