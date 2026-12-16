const express = require('express');
const router = express.Router();
const Order = require('../../models/Order');
const validateOrder = require('../../middlewares/validateOrder');

// Checkout lives on /cart in Stride's UI
router.get('/', (req, res) => {
  res.redirect('/cart');
});

// Form-based guest checkout (no login required)
router.post('/', validateOrder, async (req, res, next) => {
  try {
    const order = await Order.createFromCart(req.validatedCustomer, req.orderItemsInput);
    res.clearCookie('stride_cart');
    req.flash(
      'success',
      `Thank you, ${order.customer.name}! Order ${order.orderNumber} ($${order.total.toFixed(2)}) has been placed.`
    );
    res.redirect('/cart');
  } catch (err) {
    if (err.name === 'ValidationError') {
      req.flash('error', err.message);
      return res.redirect('/cart');
    }
    return next(err);
  }
});

module.exports = router;
