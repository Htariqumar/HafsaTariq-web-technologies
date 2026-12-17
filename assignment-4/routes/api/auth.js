const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const config = require('config');
const router = express.Router();
const User = require('../../models/User');
const { requireAuth } = require('../../middlewares/auth');

const EMAIL_PATTERN = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;

function signToken(user) {
  return jwt.sign(
    { sub: String(user._id), email: user.email, name: user.fullName },
    config.get('jwtSecret'),
    { expiresIn: '7d' }
  );
}

function publicUser(user) {
  return {
    id: String(user._id),
    fullName: user.fullName,
    email: user.email
  };
}

function setTokenCookie(res, token) {
  res.cookie('stride_token', token, {
    httpOnly: true,
    sameSite: 'lax',
    maxAge: 7 * 24 * 60 * 60 * 1000
  });
}

// @route   POST /api/auth/signup
// @desc    Create user account and return JWT token
router.post('/signup', async (req, res, next) => {
  try {
    const fullName = String(req.body.fullName || '').trim();
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');

    if (!fullName || !email || !password) {
      return res.status(400).json({ msg: 'Name, email, and password are required.' });
    }
    if (!EMAIL_PATTERN.test(email)) {
      return res.status(400).json({ msg: 'Please enter a valid email address.' });
    }
    if (password.length < 6) {
      return res.status(400).json({ msg: 'Password must be at least 6 characters.' });
    }

    const existing = await User.findOne({ email });
    if (existing) {
      return res.status(409).json({ msg: 'An account with this email already exists.' });
    }

    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(password, salt);
    const user = await User.create({ fullName, email, passwordHash });

    const token = signToken(user);
    setTokenCookie(res, token);

    return res.status(201).json({ token, user: publicUser(user) });
  } catch (err) {
    return next(err);
  }
});

// @route   POST /api/auth/login
// @desc    Authenticate user and return JWT token
router.post('/login', async (req, res, next) => {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');

    if (!email || !password) {
      return res.status(400).json({ msg: 'Email and password are required.' });
    }

    const user = await User.findOne({ email });
    if (!user) {
      return res.status(401).json({ msg: 'Invalid email or password.' });
    }

    const isMatch = await bcrypt.compare(password, user.passwordHash);
    if (!isMatch) {
      return res.status(401).json({ msg: 'Invalid email or password.' });
    }

    const token = signToken(user);
    setTokenCookie(res, token);

    return res.json({ token, user: publicUser(user) });
  } catch (err) {
    return next(err);
  }
});

// @route   GET /api/auth/me
// @desc    Verify token and return current logged-in user
router.get('/me', requireAuth, (req, res) => {
  res.json({ user: req.user });
});

// @route   POST /api/auth/logout
// @desc    Clear auth cookie
router.post('/logout', (req, res) => {
  res.clearCookie('stride_token');
  res.json({ msg: 'Logged out' });
});

module.exports = router;
