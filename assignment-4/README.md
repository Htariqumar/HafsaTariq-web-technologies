# Assignment 4 — Stride Full-Stack Storefront (Express, MongoDB, EJS)

**Student:** Hafsa Tariq  
**Roll Number:** FA24-BCS-038  

This project restructures the **Stride** footwear storefront into an Express + MongoDB + EJS architecture following the `web-app` folder structure (without authentication, user roles, or admin panels).

---

## Folder Structure

- `config/` — `db.js` (Mongoose connection helper), `default.json`, `custom-environment-variables.json`
- `models/` — `Category.js`, `Product.js`, `Order.js`
- `middlewares/` — `logger.js`, `global.js` (flash, categories, cart count), `validateOrder.js`, `errorHandler.js`
- `routes/` — Storefront pages (`index.js`, `shop/index.js`, `shop/cart.js`, `shop/checkout.js`) and JSON APIs (`api/products.js`, `api/categories.js`, `api/orders.js`, `api/shop.js`)
- `views/` — EJS templates (`layout.ejs`, `index.ejs`, `partials/`, `shop/`)
- `public/` — Static Tailwind CSS (`css/input.css`, `css/output.css`) and client JS (`js/script.js`)
- `seed.js` — Seeds categories and Stride products into MongoDB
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
