const VALIDATION_PATTERNS = {
  name: /^[A-Za-z][A-Za-z\s'-]{1,59}$/,
  email: /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/,
  phone: /^(?=(?:\D*\d){10,15}\D*$)(?:\+?\d|\(\d)[\d\s()-]{8,19}\d$/,
  address: /^(?=(?:.*[A-Za-z]){4,})[A-Za-z0-9\s,.\-#/]{10,160}$/
};

function validateOrder(req, res, next) {
  const name = String(req.body.name || '').trim();
  const email = String(req.body.email || '').trim();
  const phone = String(req.body.phone || '').trim();
  const address = String(req.body.address || '').trim();

  const errors = {};
  if (!name || !VALIDATION_PATTERNS.name.test(name)) {
    errors.name = 'Name must be 2–60 letters (spaces, hyphens, or apostrophes allowed).';
  }
  if (!email || !VALIDATION_PATTERNS.email.test(email)) {
    errors.email = 'Enter a valid email address (e.g. name@example.com).';
  }
  if (!phone || !VALIDATION_PATTERNS.phone.test(phone)) {
    errors.phone = 'Enter a valid phone number with 10–15 digits.';
  }
  if (!address || !VALIDATION_PATTERNS.address.test(address)) {
    errors.address = 'Address must be at least 10 characters and include street/city details.';
  }

  const bodyItems = Array.isArray(req.body.items) ? req.body.items : null;
  const cookieItems = Array.isArray(res.locals.cart) ? res.locals.cart : [];
  const items = bodyItems && bodyItems.length > 0 ? bodyItems : cookieItems;

  if (!items || items.length === 0) {
    errors.cart = 'Your cart is empty. Please add at least one item before placing an order.';
  }

  if (Object.keys(errors).length > 0) {
    if (req.originalUrl.startsWith('/api')) {
      return res.status(400).json({ msg: 'Validation failed', errors });
    }
    req.flash('error', Object.values(errors)[0]);
    return res.redirect('/cart');
  }

  req.validatedCustomer = { name, email, phone, address };
  req.orderItemsInput = items;
  next();
}

module.exports = validateOrder;
