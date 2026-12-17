const express = require('express');
const path = require('path');
const router = express.Router();

const publicDir = path.join(__dirname, '../../public');

// Shop & category listing pages
router.get('/shop', (req, res) => {
  res.sendFile(path.join(publicDir, 'shop.html'));
});

router.get('/shop/category/:slug', (req, res) => {
  res.sendFile(path.join(publicDir, 'shop.html'));
});

// Product detail page
router.get('/product/:slug', (req, res) => {
  res.sendFile(path.join(publicDir, 'product.html'));
});

router.get('/product', (req, res) => {
  res.sendFile(path.join(publicDir, 'product.html'));
});

module.exports = router;
