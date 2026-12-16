const express = require('express');
const mongoose = require('mongoose');
const router = express.Router();
const Product = require('../../models/Product');
const Category = require('../../models/Category');

const PAGE_SIZE = 8;

async function renderShopList(req, res, next, categoryDoc = null) {
  try {
    const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
    const searchQuery = String(req.query.search || '').trim();
    const activeFilter = categoryDoc ? categoryDoc.slug : (req.query.filter || 'all');

    const filter = {};
    if (categoryDoc) {
      filter.category = categoryDoc._id;
    } else if (activeFilter === 'new') {
      filter.tags = 'new';
    } else if (activeFilter === 'men' || activeFilter === 'women') {
      const cat = await Category.findOne({ slug: activeFilter });
      if (cat) filter.category = cat._id;
    }

    if (searchQuery) {
      const escaped = searchQuery.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      filter.$or = [
        { name: { $regex: escaped, $options: 'i' } },
        { colorName: { $regex: escaped, $options: 'i' } },
        { description: { $regex: escaped, $options: 'i' } }
      ];
    }

    const totalProducts = await Product.countDocuments(filter);
    const totalPages = Math.ceil(totalProducts / PAGE_SIZE);
    if (totalPages > 0 && page > totalPages) {
      return res.redirect(`${req.path}?page=${totalPages}`);
    }

    const products = await Product.find(filter)
      .populate('category', 'name slug')
      .skip((page - 1) * PAGE_SIZE)
      .limit(PAGE_SIZE)
      .lean();

    res.render('shop/index', {
      title: categoryDoc ? `${categoryDoc.name} | Stride` : 'Shop All Shoes | Stride',
      heading: categoryDoc ? categoryDoc.name : 'All Shoes',
      products,
      totalProducts,
      pageSize: PAGE_SIZE,
      currentPage: page,
      totalPages,
      categorySlug: categoryDoc ? categoryDoc.slug : undefined,
      activeFilter,
      searchQuery
    });
  } catch (err) {
    next(err);
  }
}

// Shop page with pagination & filters
router.get('/shop', (req, res, next) => renderShopList(req, res, next));

// Category products page
router.get('/shop/category/:slug', async (req, res, next) => {
  try {
    const category = await Category.findOne({ slug: req.params.slug });
    if (!category) {
      req.flash('error', 'Category not found.');
      return res.redirect('/shop');
    }
    return renderShopList(req, res, next, category);
  } catch (err) {
    return next(err);
  }
});

// Product detail page (by slug or ObjectId)
router.get('/product/:slug', async (req, res, next) => {
  try {
    const param = req.params.slug;
    const query = mongoose.Types.ObjectId.isValid(param) ? { _id: param } : { slug: param };
    const product = await Product.findOne(query).populate('category', 'name slug').lean();

    if (!product) {
      req.flash('error', 'Product not found.');
      return res.redirect('/shop');
    }

    res.render('shop/product', {
      title: `${product.name} | Stride`,
      product
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
