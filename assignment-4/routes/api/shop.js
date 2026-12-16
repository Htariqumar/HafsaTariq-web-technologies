const express = require('express');
const mongoose = require('mongoose');
const router = express.Router();
const Category = require('../../models/Category');
const Product = require('../../models/Product');

const DEFAULT_PAGE_SIZE = 12;

// @route   GET /api/shop/home
// @desc    Categories + featured products for the storefront home
router.get('/home', async (req, res, next) => {
  try {
    const [categories, featured] = await Promise.all([
      Category.find().sort('name').lean(),
      Product.find({ featured: true }).populate('category', 'name slug').sort('createdAt').lean()
    ]);
    res.json({ categories, featured });
  } catch (err) {
    next(err);
  }
});

// @route   GET /api/shop/products
// @desc    Filtered/searched/paginated products for Stride storefront
router.get('/products', async (req, res, next) => {
  try {
    const filter = {};
    const requestedFilter = req.query.filter || req.query.category || 'all';

    if (requestedFilter === 'new') {
      filter.tags = 'new';
    } else if (requestedFilter && requestedFilter !== 'all') {
      const category = await Category.findOne({ slug: requestedFilter });
      if (!category) {
        return res.json({ products: [], page: 1, totalPages: 0, total: 0 });
      }
      filter.category = category._id;
    }

    if (req.query.search) {
      const text = String(req.query.search).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      if (text) {
        filter.$or = [
          { name: { $regex: text, $options: 'i' } },
          { colorName: { $regex: text, $options: 'i' } },
          { description: { $regex: text, $options: 'i' } }
        ];
      }
    }

    const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
    const limit = Math.max(1, Math.min(50, parseInt(req.query.limit, 10) || DEFAULT_PAGE_SIZE));
    const total = await Product.countDocuments(filter);

    const products = await Product.find(filter)
      .populate('category', 'name slug')
      .sort('createdAt')
      .skip((page - 1) * limit)
      .limit(limit)
      .lean();

    res.json({
      products,
      page,
      totalPages: Math.ceil(total / limit),
      total
    });
  } catch (err) {
    next(err);
  }
});

// @route   GET /api/shop/products/:slug
// @desc    Single product by slug or ID
router.get('/products/:slug', async (req, res, next) => {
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
