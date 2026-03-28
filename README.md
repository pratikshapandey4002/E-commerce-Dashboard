# Full Stack Ecommerce Analytics Dashboard

An interview-ready Full Stack project showcasing advanced PostgreSQL data management alongside a stunning React frontend and Express backend.

## Tech Stack
- **Database:** PostgreSQL (Neon DB)
- **Backend:** Node.js, Express, `pg` (node-postgres)
- **Frontend:** React, Vite, Tailwind CSS, Recharts, Lucide React

---

## 🚀 Showcasing Advanced SQL Skills

The backend leverages a series of advanced PostgreSQL features implemented in `backend/routes/analytics.js` and `database/schema.sql` to demonstrate high-level data handling skills:

1. **Complex JOINs**: Extensive use of `INNER JOIN` and `LEFT JOIN` (e.g., across 4-5 tables like Users, Orders, Order Items, Products, Categories) to construct revenue figures.
2. **Aggregations & Math**: `SUM`, `COUNT`, `AVG` combined to calculate key KPIs like Average Order Value and Total Revenue.
3. **Window Functions**:
   - `RANK()` and `ROW_NUMBER()` used to rank Top Customers by spending (`spend_rank`).
   - Running total calculations over rows `ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW` for building financial charts.
4. **Common Table Expressions (CTEs)**: Used to define intermediate models `WITH CustomerSpends AS (...)` to cleanly aggregate metrics before ranking.
5. **Transactions**: The order processing SQL logic is implemented as a Stored Function (`process_new_order`) enforcing ACID rules.
6. **Materialized Views**: `mv_daily_revenue` demonstrates fast analytical caching query optimization.
7. **Pagination & ILIKE**: Implemented in product searches for robust API responses.

---

## 📦 How to Run the Project

### 1. Database Setup
1. Define your Postgres connection string using `.env`.
   Create a `.env` in the `database/` folder:
   ```env
   DATABASE_URL=postgres://user:password@host/db
   ```
2. Navigate to the database folder and run the seed script:
   ```bash
   cd database
   npm install
   npm run seed
   ```
   *This automatically applies `schema.sql`, cleans existing data, and generates 1000+ rows spanning Users, Products, Categories, Orders, etc.*

### 2. Backend Server
1. Create a `.env` file in the `backend/` directory with the connection string:
   ```env
   PORT=5000
   DATABASE_URL=postgres://user:password@host/db
   ```
2. Start the Express server:
   ```bash
   cd backend
   npm install
   npm run start
   ```
   *The server runs at `http://localhost:5000`*

### 3. Frontend Dashboard
1. The frontend uses Vite for rapid builds. To run it:
   ```bash
   cd frontend
   npm install
   npm run dev
   ```
2. Access the dashboard from your browser: `http://localhost:5173`.
