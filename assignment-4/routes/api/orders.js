const express = require('express');
const mongoose = require('mongoose');
const router = express.Router();
const Order = require('../../models/Order');
const validateOrder = require('../../middlewares/validateOrder');

// @route   GET /api/orders
// @desc    Get recent orders
router.get('/', async (req, res, next) => {
  try {
    const orders = await Order.find()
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
// @desc    Get order by ID or orderNumber
router.get('/:id', async (req, res, next) => {
  try {
    const param = req.params.id;
    const query = mongoose.Types.ObjectId.isValid(param)
      ? { _id: param }
      : { orderNumber: param };

    const order = await Order.findOne(query)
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
// @desc    Create a new guest order (validated via validateOrder middleware)
router.post('/', validateOrder, async (req, res, next) => {
  try {
    const order = await Order.createFromCart(req.validatedCustomer, req.orderItemsInput);
    res.clearCookie('stride_cart');
    res.status(201).json(order);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
