const Category = require('../models/Category');

function parseCartCookie(rawCookie) {
  if (!rawCookie) return [];
  try {
    const parsed = JSON.parse(rawCookie);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

module.exports = async (req, res, next) => {
  // 1. Custom Flash Middleware (stored in session)
  if (!req.session.flash) {
    req.session.flash = { success: [], error: [] };
  }

  req.flash = function (type, message) {
    if (message) {
      if (!req.session.flash[type]) {
        req.session.flash[type] = [];
      }
      req.session.flash[type].push(message);
    } else {
      const messages = req.session.flash[type] || [];
      req.session.flash[type] = [];
      return messages;
    }
  };

  res.locals.success_msg = req.flash('success');
  res.locals.error_msg = req.flash('error');

  // 2. Load Categories from MongoDB for navbar/footer
  try {
    res.locals.categories = await Category.find().sort('name').lean();
  } catch {
    res.locals.categories = [];
  }

  // 3. Load Cart count from cookie
  const cart = parseCartCookie(req.cookies.stride_cart);
  res.locals.cart = cart;
  res.locals.cartCount = cart.reduce((total, item) => total + (Number(item.quantity) || 0), 0);
  res.locals.currentPath = req.path;

  next();
};
