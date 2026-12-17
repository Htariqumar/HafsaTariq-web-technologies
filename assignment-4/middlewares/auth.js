const jwt = require('jsonwebtoken');
const config = require('config');
const User = require('../models/User');

function extractToken(req) {
  const authHeader = req.headers.authorization || '';
  if (authHeader.startsWith('Bearer ')) {
    return authHeader.slice('Bearer '.length).trim();
  }
  if (req.cookies && req.cookies.stride_token) {
    return req.cookies.stride_token;
  }
  return null;
}

async function requireAuth(req, res, next) {
  const token = extractToken(req);
  if (!token) {
    if (req.originalUrl.startsWith('/api')) {
      return res.status(401).json({ msg: 'Please log in to continue.' });
    }
    return res.redirect('/login?next=/cart');
  }

  try {
    const payload = jwt.verify(token, config.get('jwtSecret'));
    const user = await User.findById(payload.sub).select('-passwordHash').lean();
    if (!user) {
      if (req.originalUrl.startsWith('/api')) {
        return res.status(401).json({ msg: 'Session expired. Please log in again.' });
      }
      return res.redirect('/login?next=/cart');
    }

    req.user = {
      userId: String(user._id),
      email: user.email,
      fullName: user.fullName
    };
    return next();
  } catch {
    if (req.originalUrl.startsWith('/api')) {
      return res.status(401).json({ msg: 'Invalid or expired token. Please log in again.' });
    }
    return res.redirect('/login?next=/cart');
  }
}

module.exports = { requireAuth };
