function parseCartCookie(rawCookie) {
  if (!rawCookie) return [];
  try {
    const parsed = JSON.parse(rawCookie);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

module.exports = (req, res, next) => {
  const cart = parseCartCookie(req.cookies.stride_cart);
  req.cart = cart;
  res.locals.cart = cart;
  res.locals.cartCount = cart.reduce((total, item) => total + (Number(item.quantity) || 0), 0);
  next();
};
