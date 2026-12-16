const express = require('express');
const router = express.Router();
const Product = require('../models/Product');

// Home page route
router.get('/', async (req, res, next) => {
  try {
    const allowedFilters = ['all', 'new', 'men', 'women'];
    const activeFilter = allowedFilters.includes(req.query.filter) ? req.query.filter : 'all';

    const products = await Product.find()
      .populate('category', 'name slug')
      .sort('createdAt')
      .lean();

    res.render('index', {
      title: 'Stride | Comfortable Everyday Shoes',
      products,
      activeFilter
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
