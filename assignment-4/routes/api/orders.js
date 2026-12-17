const express = require('express');
const mongoose = require('mongoose');
const router = express.Router();
const Order = require('../../models/Order');
const validateOrder = require('../../middlewares/validateOrder');
const { requireAuth } = require('../../middlewares/auth');

// @route   GET /api/orders
// @desc    Get logged-in user's orders (Protected)
router.get('/', requireAuth, async (req, res, next) => {
  try {
    const orders = await Order.find({ user: req.user.userId })
      .populate('items.product', 'name slug price')
      .sort('-createdAt')
      .limit(50)
      .lean();
    res.json(orders);
  } catch (err) {
    next(err);
  }
});

// @route   GET /api/orders/:id
// @desc    Get single order belonging to logged-in user (Protected)
router.get('/:id', requireAuth, async (req, res, next) => {
  try {
    const param = req.params.id;
    const idFilter = mongoose.Types.ObjectId.isValid(param)
      ? { _id: param }
      : { orderNumber: param };

    const order = await Order.findOne({ ...idFilter, user: req.user.userId })
      .populate('items.product', 'name slug price')
      .lean();

    if (!order) {
      return res.status(404).json({ msg: 'Order not found' });
    }
    res.json(order);
  } catch (err) {
    next(err);
  }
});

// @route   POST /api/orders
// @desc    Create a new order for logged-in user (Protected + Validated)
router.post('/', requireAuth, validateOrder, async (req, res, next) => {
  try {
    const order = await Order.createFromCart(
      req.validatedCustomer,
      req.orderItemsInput,
      req.user.userId
    );
    res.clearCookie('stride_cart');
    res.status(201).json(order);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
