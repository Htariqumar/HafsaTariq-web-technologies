const express = require('express');
const mongoose = require('mongoose');
const router = express.Router();
const Product = require('../../models/Product');
const Category = require('../../models/Category');

// @route   GET /api/products
// @desc    Get all products (supports ?featured=true, ?category=men|women, ?search=...)
router.get('/', async (req, res, next) => {
  try {
    const filter = {};
    if (req.query.featured === 'true') {
      filter.featured = true;
    }
    if (req.query.category && req.query.category !== 'all') {
      if (req.query.category === 'new') {
        filter.tags = 'new';
      } else {
        const cat = await Category.findOne({ slug: req.query.category });
        if (!cat) return res.json([]);
        filter.category = cat._id;
      }
    }
    if (req.query.search) {
      const escaped = String(req.query.search).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      filter.$or = [
        { name: { $regex: escaped, $options: 'i' } },
        { colorName: { $regex: escaped, $options: 'i' } },
        { description: { $regex: escaped, $options: 'i' } }
      ];
    }

    const products = await Product.find(filter).populate('category', 'name slug').lean();
    res.json(products);
  } catch (err) {
    next(err);
  }
});

// @route   GET /api/products/:slug
// @desc    Get single product by slug or MongoDB ID
router.get('/:slug', async (req, res, next) => {
  try {
    const param = req.params.slug;
    const query = mongoose.Types.ObjectId.isValid(param) ? { _id: param } : { slug: param };
    const product = await Product.findOne(query).populate('category', 'name slug').lean();
    if (!product) {
      return res.status(404).json({ msg: 'Product not found' });
    }
    res.json(product);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
