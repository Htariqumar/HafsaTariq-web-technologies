const express = require('express');
const router = express.Router();
const Order = require('../../models/Order');
const validateOrder = require('../../middlewares/validateOrder');
const { requireAuth } = require('../../middlewares/auth');

// Checkout lives on /cart
router.get('/', (req, res) => {
  res.redirect('/cart');
});

// Protected form-based checkout (redirects to /login if not authenticated)
router.post('/', requireAuth, validateOrder, async (req, res, next) => {
  try {
    const order = await Order.createFromCart(
      req.validatedCustomer,
      req.orderItemsInput,
      req.user.userId
    );
    res.clearCookie('stride_cart');
    res.redirect(`/cart?order=${encodeURIComponent(order.orderNumber)}`);
  } catch (err) {
    if (err.name === 'ValidationError') {
      return res.status(400).send(err.message);
    }
    return next(err);
  }
});

module.exports = router;
