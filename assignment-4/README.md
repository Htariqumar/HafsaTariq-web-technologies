# Assignment 4 — Stride Full-Stack Storefront (Express, MongoDB, HTML/JS)

**Student:** Hafsa Tariq  
**Roll Number:** FA24-BCS-038  

This project restructures the **Stride** footwear storefront into an Express + MongoDB + static HTML/JS architecture (without authentication, user roles, admin panels, or EJS).

---

## Folder Structure

- `config/` — `db.js` (Mongoose connection helper), `default.json`, `custom-environment-variables.json`
- `models/` — `Category.js`, `Product.js`, `Order.js`, `User.js`
- `middlewares/` — `logger.js`, `global.js` (cookie cart context), `auth.js` (`requireAuth` JWT guard), `validateOrder.js`, `errorHandler.js`
- `routes/` — Storefront HTML routes (`index.js`, `shop/index.js`, `shop/cart.js`, `shop/checkout.js`) and JSON APIs (`api/auth.js`, `api/products.js`, `api/categories.js`, `api/orders.js`, `api/shop.js`)
- `public/` — Static HTML pages (`index.html`, `shop.html`, `product.html`, `cart.html`, `login.html`), Tailwind CSS (`css/input.css`, `css/output.css`), client JS (`js/script.js`), and product/editorial images (`images/`)
- `seed.js` — Seeds categories, Stride products, and demo user (`hafsa@example.com` / `password123`) into MongoDB
- `server.js` — Express application entry point
- `postman_collection.json` — Postman requests for `/api/*` endpoints

---

## Setup & Running Locally

1. Install dependencies:
   ```bash
   cd assignment-4
   npm install
   ```
2. Build Tailwind CSS:
   ```bash
   npm run build:css
   ```
3. Make sure MongoDB is running locally (`mongodb://127.0.0.1:27017/stride-ecommerce`), then seed the database:
   ```bash
   npm run seed
   ```
4. Start the server:
   ```bash
   npm start
   # or for auto-reload:
   npm run dev
   ```
5. Open `http://localhost:5000` in your browser.
