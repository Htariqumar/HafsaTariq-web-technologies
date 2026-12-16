# Assignment 3 — Making It Interactive: Cart, Validation, and Live Data

**Student:** Hafsa Tariq  
**Roll Number:** FA24-BCS-038  
**Reference Site:** Same reference site as Assignment 2 (Stride — comfortable everyday footwear storefront).

---

## Files in `assignment-3/`

- `index.html` — Storefront home page with dynamic product grid container, category/search filtering, and header cart item count badge.
- `product.html` — Dynamic product detail page reading `?id=` from the URL, rendering swatches, Men's/Women's size tabs, quantity selector, and working "Add to Cart".
- `cart.html` — Shopping cart & checkout page listing cart items, quantity controls, item removal, running subtotal/shipping/total, and regex-validated checkout form.
- `products.json` — External JSON product catalog loaded dynamically at page load via the Fetch API.
- `script.js` — Plain ES6+ JavaScript powering `fetch()`, DOM rendering, in-memory cart state (`localStorage`-synced across pages), `map`/`filter`/`reduce` calculations, and regex validation.
- `src/input.css` & `dist/output.css` — Tailwind CSS v4 source and compiled stylesheet.
- `package.json` — Tailwind CLI build script (`npm run build` / `npm run dev`).

---

## Implemented Features

1. **Dynamic Product Listing (`fetch` + JSON)**
   - Removed static product cards from `index.html` and moved all 8 products into `products.json`.
   - `fetchProducts()` uses `async`/`await` and the Fetch API to load `products.json` at page load and render the product grid dynamically.
   - Added category filter pills (`All`, `New Arrivals`, `Men`, `Women`) and live search using `Array.prototype.filter()` and `Array.prototype.map()`.

2. **Working "Add to Cart" & Header Badge**
   - Clicking **Add to Cart** on any product card on `index.html` or on `product.html` adds the item to the in-memory `cart` array (synced to `localStorage` so items persist across `index.html`, `product.html`, and `cart.html`).
   - Updates the visible `#cart-count` badge in the header via DOM manipulation and displays a toast confirmation.

3. **Interactive Cart Page (`cart.html`)**
   - Renders every item in `cart` using `.map()`.
   - Supports increasing/decreasing quantity (`.map()`) and removing items (`.filter()`).
   - Computes total item count, subtotal, shipping (free at `$75+`, otherwise `$8.00`), and order total using `.reduce()`.

4. **Checkout Form with Regex Validation**
   - Validates `name`, `email`, `phone`, and `address` on `submit` and `blur` using regular expressions (`VALIDATION_PATTERNS` in `script.js`).
   - Invalid formats or an empty cart display clear inline error messages and block form submission (`e.preventDefault()`).
   - Valid submission displays an order confirmation summary and resets the cart.

---

## Running Locally

Because `fetch('products.json')` requires HTTP (browsers block `fetch` over `file://`), serve `assignment-3/` with a local HTTP server:

```bash
# Option 1: Node
npx serve .

# Option 2: Python
python -m http.server 8000
```

Then open `http://localhost:8000/index.html` (or the printed port) in your browser.
