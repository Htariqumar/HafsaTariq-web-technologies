const express = require('express');
const config = require('config');
const path = require('path');
const cookieParser = require('cookie-parser');
const cors = require('cors');

const connectDB = require('./config/db');

// Middlewares
const logger = require('./middlewares/logger');
const globalMiddleware = require('./middlewares/global');
const { notFound, errorHandler } = require('./middlewares/errorHandler');

// Page Routes
const indexRoutes = require('./routes/index');
const shopRoutes = require('./routes/shop/index');
const cartRoutes = require('./routes/shop/cart');
const checkoutRoutes = require('./routes/shop/checkout');

// API Routes
const apiAuthRoutes = require('./routes/api/auth');
const apiProductRoutes = require('./routes/api/products');
const apiCategoryRoutes = require('./routes/api/categories');
const apiOrderRoutes = require('./routes/api/orders');
const apiShopRoutes = require('./routes/api/shop');

const app = express();
const PORT = config.has('port') ? config.get('port') : 5000;

// Connect to MongoDB
connectDB().catch((err) => {
  console.error('MongoDB connection error:', err.message);
});

// Core Middlewares
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());
app.use(express.static(path.join(__dirname, 'public')));

// Custom Middlewares
app.use(logger);
app.use(globalMiddleware);

// Mount Page Routes
app.use('/', indexRoutes);
app.use('/cart', cartRoutes);
app.use('/checkout', checkoutRoutes);
app.use('/', shopRoutes);

// Mount API Routes
app.use('/api/auth', apiAuthRoutes);
app.use('/api/products', apiProductRoutes);
app.use('/api/categories', apiCategoryRoutes);
app.use('/api/orders', apiOrderRoutes);
app.use('/api/shop', apiShopRoutes);

// 404 & Error Handlers
app.use(notFound);
app.use(errorHandler);

app.listen(PORT, () => {
  console.log(`Stride server running on http://localhost:${PORT}`);
});
