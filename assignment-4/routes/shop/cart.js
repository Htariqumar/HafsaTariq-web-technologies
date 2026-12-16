const express = require('express');
const mongoose = require('mongoose');
const router = express.Router();
const Product = require('../../models/Product');

const CART_COOKIE = 'stride_cart';
const CART_COOKIE_MAX_AGE = 7 * 24 * 60 * 60 * 1000;
const FREE_SHIPPING_THRESHOLD = 75;
const FLAT_SHIPPING_FEE = 8;

function readCart(req) {
  try {
    const raw = req.cookies[CART_COOKIE];
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeCart(res, cart) {
  res.cookie(CART_COOKIE, JSON.stringify(cart), {
    maxAge: CART_COOKIE_MAX_AGE,
    httpOnly: false,
    sameSite: 'lax'
  });
}

function summarizeCart(cart) {
  const itemCount = cart.reduce((sum, item) => sum + item.quantity, 0);
  const subtotal = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const shipping = cart.length === 0 ? 0 : subtotal >= FREE_SHIPPING_THRESHOLD ? 0 : FLAT_SHIPPING_FEE;
  const total = subtotal + shipping;
  return { itemCount, subtotal, shipping, total };
}

async function addItemToCart(req, res, slugOrId, options = {}) {
  const query = mongoose.Types.ObjectId.isValid(slugOrId)
    ? { _id: slugOrId }
    : { slug: String(slugOrId) };
  const product = await Product.findOne(query).populate('category', 'slug').lean();
  if (!product) {
    return { error: 'Product not found', status: 404 };
  }

  const categorySlug = product.category ? product.category.slug : 'women';
  const sizeGroup = options.sizeGroup === 'men' ? 'men' : (options.sizeGroup === 'women' ? 'women' : (categorySlug === 'men' ? 'men' : 'women'));
  const availableSizes = ((product.sizes && product.sizes[sizeGroup]) || []).filter(
    (s) => !(product.unavailableSizes || []).includes(s)
  );
  const size = String(options.size || availableSizes[2] || availableSizes[0] || '8');
  const colorName = String(options.colorName || product.colorName);
  const colorHex = String(options.colorHex || product.colorHex);
  const quantity = Math.max(1, Math.min(20, parseInt(options.quantity, 10) || 1));

  const key = `${product.slug}::${colorName}::${sizeGroup}::${size}`;
  const cart = readCart(req);
  const existing = cart.find((item) => item.key === key);

  if (existing) {
    existing.quantity = Math.min(20, existing.quantity + quantity);
  } else {
    cart.push({
      key,
      id: product.slug,
      productId: String(product._id),
      name: product.name,
      price: product.price,
      image: product.image,
      colorName,
      colorHex,
      sizeGroup,
      size,
      quantity
    });
  }

  writeCart(res, cart);
  return { cart, ...summarizeCart(cart), addedName: product.name };
}

// Render Cart & Checkout page
router.get('/', (req, res) => {
  const cart = readCart(req);
  const summary = summarizeCart(cart);

  res.render('shop/cart', {
    title: 'Cart & Checkout | Stride',
    cartItems: cart,
    ...summary
  });
});

// Add item (JSON API style for JS fetch)
router.post('/add', async (req, res, next) => {
  try {
    const slugOrId = req.body.slug || req.body.id || req.body.productId;
    const result = await addItemToCart(req, res, slugOrId, req.body);
    if (result.error) {
      return res.status(result.status).json({ msg: result.error });
    }
    return res.json(result);
  } catch (err) {
    return next(err);
  }
});

// Add item (GET link support, matching sample web-app pattern)
router.get('/add/:id', async (req, res, next) => {
  try {
    const result = await addItemToCart(req, res, req.params.id, req.query);
    if (result.error) {
      req.flash('error', result.error);
      return res.redirect('/shop');
    }
    req.flash('success', `Added ${result.addedName} to cart.`);
    return res.redirect(req.get('Referrer') || '/cart');
  } catch (err) {
    return next(err);
  }
});

// Update item quantity
router.post('/update', (req, res) => {
  const { key, quantity } = req.body;
  const parsed = parseInt(quantity, 10);
  let cart = readCart(req);

  if (Number.isNaN(parsed) || parsed <= 0) {
    cart = cart.filter((item) => item.key !== key);
  } else {
    const clamped = Math.min(20, parsed);
    cart = cart.map((item) => (item.key === key ? { ...item, quantity: clamped } : item));
  }

  writeCart(res, cart);
  return res.json({ cart, ...summarizeCart(cart) });
});

// Remove item (JSON)
router.post('/remove', (req, res) => {
  const key = req.body.key;
  const cart = readCart(req).filter((item) => item.key !== key);
  writeCart(res, cart);
  return res.json({ cart, ...summarizeCart(cart) });
});

// Remove item (form POST fallback)
router.post('/remove/:id', (req, res) => {
  const target = req.params.id;
  const cart = readCart(req).filter((item) => item.key !== target && item.id !== target && item.productId !== target);
  writeCart(res, cart);
  req.flash('success', 'Item removed from cart.');
  res.redirect('/cart');
});

// Clear cart
router.post('/clear', (req, res) => {
  res.clearCookie(CART_COOKIE);
  if (req.headers.accept && req.headers.accept.includes('application/json')) {
    return res.json({ cart: [], itemCount: 0, subtotal: 0, shipping: 0, total: 0 });
  }
  req.flash('success', 'Cart cleared.');
  return res.redirect('/cart');
});

module.exports = router;
