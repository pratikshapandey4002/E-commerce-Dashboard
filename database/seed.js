require('dotenv').config();
const { Client } = require('pg');
const { faker } = require('@faker-js/faker');
const fs = require('fs');
const path = require('path');

// Configure connection
const client = new Client({
    connectionString: process.env.DATABASE_URL
});

async function runSeed() {
    try {
        console.log('Connecting to database...');
        await client.connect();

        // 1. Run the Raw SQL Schema to ensure tables exist
        console.log('Running Schema...');
        const schema = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf-8');
        await client.query(schema);
        console.log('Schema created successfully.');

        // Initialize variables to keep track of counts
        const NUM_USERS = 200;
        const NUM_CATEGORIES = 15;
        const NUM_PRODUCTS_PER_CAT = 10;
        const NUM_ORDERS = 500;

        // Clean tables (TRUNCATE cascades)
        console.log('Cleaning existing data...');
        // We do this to ensure fresh run every time seeding happens
        await client.query('TRUNCATE users, categories, products, orders, order_items, payments, reviews RESTART IDENTITY CASCADE;');

        // 2. Insert Users
        console.log(`Inserting ${NUM_USERS} users...`);
        const userValues = [];
        for (let i = 0; i < NUM_USERS; i++) {
            userValues.push(`(
                '${faker.person.firstName().replace(/'/g, "''")}',
                '${faker.person.lastName().replace(/'/g, "''")}',
                '${faker.internet.email().replace(/'/g, "''")}',
                '${faker.phone.number()}',
                '${faker.date.past({ years: 3 }).toISOString()}'
            )`);
            if (userValues.length === 500) {
                await client.query(`INSERT INTO users (first_name, last_name, email, phone, registration_date) VALUES ${userValues.join(',')};`);
                userValues.length = 0; // clear
            }
        }
        if (userValues.length > 0) {
            await client.query(`INSERT INTO users (first_name, last_name, email, phone, registration_date) VALUES ${userValues.join(',')};`);
        }

        // 3. Insert Categories
        console.log(`Inserting ${NUM_CATEGORIES} categories...`);
        const categoryValues = [];
        for (let i = 0; i < NUM_CATEGORIES; i++) {
            categoryValues.push(`(
                '${faker.commerce.department() + " " + i}',
                '${faker.commerce.productDescription().replace(/'/g, "''")}'
            )`);
        }
        await client.query(`INSERT INTO categories (name, description) VALUES ${categoryValues.join(',')};`);

        // 4. Insert Products
        console.log(`Inserting Products...`);
        const productValues = [];
        const { rows: categoriesRows } = await client.query('SELECT id FROM categories');
        for (let c = 0; c < categoriesRows.length; c++) {
            for (let p = 0; p < NUM_PRODUCTS_PER_CAT; p++) {
                productValues.push(`(
                    ${categoriesRows[c].id},
                    '${faker.commerce.productName().replace(/'/g, "''")}',
                    '${faker.commerce.productDescription().replace(/'/g, "''")}',
                    ${faker.commerce.price({ min: 10, max: 1500, dec: 2 })},
                    ${faker.number.int({ min: 10, max: 1000 })},
                    '${faker.date.past({ years: 2 }).toISOString()}'
                )`);
            }
        }
        await client.query(`INSERT INTO products (category_id, name, description, price, stock_quantity, created_at) VALUES ${productValues.join(',')};`);

        // 5. Insert Orders & Items
        console.log(`Inserting ${NUM_ORDERS} orders...`);
        const { rows: usersRows } = await client.query('SELECT id FROM users');
        const { rows: productsRows } = await client.query('SELECT id, price FROM products');
        
        for (let i = 0; i < NUM_ORDERS; i++) {
            // Random User
            const randomUserId = usersRows[faker.number.int({ min: 0, max: usersRows.length - 1 })].id;
            const orderDate = faker.date.past({ years: 2 }).toISOString();
            const status = faker.helpers.arrayElement(['Pending', 'Processing', 'Shipped', 'Delivered', 'Cancelled']);
            
            // Insert Order
            const { rows: orderRows } = await client.query(`
                INSERT INTO orders (user_id, order_date, status) 
                VALUES (${randomUserId}, '${orderDate}', '${status}') 
                RETURNING id;
            `);
            const orderId = orderRows[0].id;

            // Generate Order Items
            let totalAmount = 0;
            const numItems = faker.number.int({ min: 1, max: 5 });
            const items = [];
            for (let j = 0; j < numItems; j++) {
                const randomProduct = productsRows[faker.number.int({ min: 0, max: productsRows.length - 1 })];
                const quantity = faker.number.int({ min: 1, max: 5 });
                const unitPrice = randomProduct.price;
                items.push(`(
                    ${orderId},
                    ${randomProduct.id},
                    ${quantity},
                    ${unitPrice}
                )`);
                totalAmount += (quantity * unitPrice);
            }
            
            await client.query(`INSERT INTO order_items (order_id, product_id, quantity, unit_price) VALUES ${items.join(',')};`);
            
            // Update Order Total
            await client.query(`UPDATE orders SET total_amount = ${totalAmount} WHERE id = ${orderId};`);

            // 6. Insert Payment (skip if cancelled mostly)
            if (status !== 'Cancelled') {
                const paymentMethod = faker.helpers.arrayElement(['Credit Card', 'PayPal', 'Stripe', 'Bank Transfer']);
                let pStatus = 'Completed';
                if (status === 'Pending') pStatus = 'Pending';
                
                await client.query(`
                    INSERT INTO payments (order_id, payment_method, payment_status, payment_date, transaction_id) 
                    VALUES (${orderId}, '${paymentMethod}', '${pStatus}', '${orderDate}', '${faker.string.uuid()}')
                `);
            }
        }

        // 7. Refresh Materialized Views
        console.log('Refreshing Materialized Views...');
        await client.query('REFRESH MATERIALIZED VIEW mv_daily_revenue;');

        console.log('Seeding completed successfully!');
    } catch (error) {
        console.error('Error during seeding:', error);
    } finally {
        await client.end();
    }
}

// In case user hasn't supplied it via ENV but runs script
if (!process.env.DATABASE_URL) {
    console.error('ERROR: DATABASE_URL missing from environment variables.');
    console.error('Please create a .env file and add: DATABASE_URL=postgres://user:password@host/db');
    process.exit(1);
}

runSeed();
