const express = require('express');
const router = express.Router();
const Category = require('../../models/Category');
const Product = require('../../models/Product');

// @route   GET /api/categories
// @desc    Get all categories
router.get('/', async (req, res, next) => {
  try {
    const categories = await Category.find().sort('name').lean();
    res.json(categories);
  } catch (err) {
    next(err);
  }
});

// @route   GET /api/categories/:slug
// @desc    Get single category and its products
router.get('/:slug', async (req, res, next) => {
  try {
    const category = await Category.findOne({ slug: req.params.slug }).lean();
    if (!category) {
      return res.status(404).json({ msg: 'Category not found' });
    }
    const products = await Product.find({ category: category._id }).populate('category', 'name slug').lean();
    res.json({ category, products });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
