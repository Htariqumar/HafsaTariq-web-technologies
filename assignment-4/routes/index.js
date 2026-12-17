const express = require('express');
const path = require('path');
const router = express.Router();

const publicDir = path.join(__dirname, '../public');

// Home page route
router.get('/', (req, res) => {
  res.sendFile(path.join(publicDir, 'index.html'));
});

// Login / Signup page route
router.get('/login', (req, res) => {
  res.sendFile(path.join(publicDir, 'login.html'));
});

module.exports = router;
