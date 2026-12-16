const express = require('express');
const expressLayouts = require('express-ejs-layouts');
const config = require('config');
const path = require('path');
const session = require('express-session');
const cookieParser = require('cookie-parser');
const cors = require('cors');

const connectDB = require('./config/db');

// Middlewares
const logger = require('./middlewares/logger');
const globalMiddleware = require('./middlewares/global');
const { notFound, errorHandler } = require('./middlewares/errorHandler');

// Storefront Routes
const indexRoutes = require('./routes/index');
const shopRoutes = require('./routes/shop/index');
const cartRoutes = require('./routes/shop/cart');
const checkoutRoutes = require('./routes/shop/checkout');

// API Routes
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

// View Engine (EJS + Layouts)
app.use(expressLayouts);
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.set('layout', 'layout');

// Core Middlewares
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));
app.use(cookieParser());
app.use(
  session({
    secret: config.has('sessionSecret') ? config.get('sessionSecret') : 'stride-secret',
    resave: false,
    saveUninitialized: false
  })
);

// Custom Middlewares
app.use(logger);
app.use(globalMiddleware);

// Mount Storefront Routes
app.use('/', indexRoutes);
app.use('/cart', cartRoutes);
app.use('/checkout', checkoutRoutes);
app.use('/', shopRoutes);

// Mount API Routes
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
