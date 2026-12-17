const mongoose = require('mongoose');
const config = require('config');
const bcrypt = require('bcryptjs');
const connectDB = require('./config/db');
const Category = require('./models/Category');
const Product = require('./models/Product');
const Order = require('./models/Order');
const User = require('./models/User');

const MONGO_URI = config.get('mongoURI');

const isLocal = /^mongodb:\/\/(?:[^@/]*@)?(localhost|127\.0\.0\.1)(:\d+)?\//.test(MONGO_URI);
if (!isLocal && process.env.SEED_FORCE !== 'yes') {
  console.error('Refusing to seed: mongoURI is not a local database.');
  console.error('Set SEED_FORCE=yes only if you are sure you want to wipe that database.');
  process.exit(1);
}

const categories = [
  {
    name: "Women's Shoes",
    slug: 'women',
    description: 'Light, breathable everyday styles designed for comfort from morning to night.'
  },
  {
    name: "Men's Shoes",
    slug: 'men',
    description: 'Supportive sneakers, trail walkers, and all-weather boots built for daily miles.'
  }
];

const productsData = [
  {
    slug: 'everyday-slip-on',
    name: 'Everyday Slip-On',
    categorySlug: 'women',
    tags: ['new', 'bestsellers', 'everyday'],
    badge: 'New',
    price: 75,
    colorName: 'Warm White',
    colorHex: '#e8e0d2',
    colorNote: 'Limited edition',
    colors: [
      { name: 'Warm White', hex: '#e8e0d2', note: 'Limited edition' },
      { name: 'Charcoal', hex: '#5b5658' },
      { name: 'Midnight Blue', hex: '#2f3e55' },
      { name: 'Sage Green', hex: '#8c9a8a' }
    ],
    sizes: {
      women: ['5', '5.5', '6', '6.5', '7', '7.5', '8', '8.5', '9', '9.5', '10', '10.5', '11'],
      men: ['7', '7.5', '8', '8.5', '9', '9.5', '10', '10.5', '11', '11.5', '12']
    },
    unavailableSizes: ['11'],
    description: 'A light, soft slip-on made for busy days. Easy to pull on, breathable all day, and comfortable from the first step to the last.',
    featured: true
  },
  {
    slug: 'breeze-sneaker',
    name: 'Breeze Sneaker',
    categorySlug: 'women',
    tags: ['new', 'bestsellers', 'everyday'],
    badge: 'New',
    price: 100,
    colorName: 'Cloud White',
    colorHex: '#e3e7e4',
    colorNote: '',
    colors: [
      { name: 'Cloud White', hex: '#e3e7e4' },
      { name: 'Warm White', hex: '#e8e0d2' },
      { name: 'Stone', hex: '#a89f94' },
      { name: 'Midnight Blue', hex: '#2f3e55' }
    ],
    sizes: {
      women: ['5', '5.5', '6', '6.5', '7', '7.5', '8', '8.5', '9', '9.5', '10'],
      men: ['7', '7.5', '8', '8.5', '9', '9.5', '10', '10.5', '11', '12']
    },
    unavailableSizes: [],
    description: 'Featherlight tree-knit sneaker engineered for airy comfort. Keeps feet cool on warm city walks and long commutes.',
    featured: true
  },
  {
    slug: 'trail-walker',
    name: 'Trail Walker',
    categorySlug: 'men',
    tags: ['new', 'bestsellers', 'travel'],
    badge: 'New',
    price: 105,
    colorName: 'Stone',
    colorHex: '#a89f94',
    colorNote: '',
    colors: [
      { name: 'Stone', hex: '#a89f94' },
      { name: 'Charcoal', hex: '#5b5658' },
      { name: 'Forest Green', hex: '#3a4d3f' }
    ],
    sizes: {
      women: ['6', '6.5', '7', '7.5', '8', '8.5', '9', '9.5', '10'],
      men: ['7.5', '8', '8.5', '9', '9.5', '10', '10.5', '11', '11.5', '12']
    },
    unavailableSizes: ['11.5'],
    description: 'Grippy lugged sole meets cushioned merino support for gravel paths, park trails, and weekend travel.',
    featured: true
  },
  {
    slug: 'cloud-runner',
    name: 'Cloud Runner',
    categorySlug: 'men',
    tags: ['new', 'bestsellers', 'everyday'],
    badge: 'New',
    price: 110,
    colorName: 'Charcoal',
    colorHex: '#5b5658',
    colorNote: 'Best seller',
    colors: [
      { name: 'Charcoal', hex: '#5b5658', note: 'Best seller' },
      { name: 'Cloud White', hex: '#e3e7e4' },
      { name: 'Midnight Blue', hex: '#2f3e55' },
      { name: 'Sage Green', hex: '#8c9a8a' }
    ],
    sizes: {
      women: ['5.5', '6', '6.5', '7', '7.5', '8', '8.5', '9', '9.5', '10'],
      men: ['7', '7.5', '8', '8.5', '9', '9.5', '10', '10.5', '11', '12']
    },
    unavailableSizes: [],
    description: 'Responsive bio-foam midsole built for smooth daily miles, standing desks, and effortless all-day bounce.',
    featured: true
  },
  {
    slug: 'city-loafer',
    name: 'City Loafer',
    categorySlug: 'women',
    tags: ['bestsellers', 'weekend'],
    badge: null,
    price: 95,
    colorName: 'Sand',
    colorHex: '#d6c7ad',
    colorNote: '',
    colors: [
      { name: 'Sand', hex: '#d6c7ad' },
      { name: 'Warm White', hex: '#e8e0d2' },
      { name: 'Charcoal', hex: '#5b5658' }
    ],
    sizes: {
      women: ['5', '5.5', '6', '6.5', '7', '7.5', '8', '8.5', '9', '9.5', '10'],
      men: ['7.5', '8', '8.5', '9', '9.5', '10', '10.5', '11']
    },
    unavailableSizes: [],
    description: 'Tailored silhouette with slipper-soft interior cushioning. Polished enough for the office, relaxed enough for Sunday brunch.',
    featured: true
  },
  {
    slug: 'dash-lite',
    name: 'Dash Lite',
    categorySlug: 'men',
    tags: ['bestsellers', 'everyday'],
    badge: null,
    price: 90,
    colorName: 'Midnight Blue',
    colorHex: '#2f3e55',
    colorNote: '',
    colors: [
      { name: 'Midnight Blue', hex: '#2f3e55' },
      { name: 'Stone', hex: '#a89f94' },
      { name: 'Cloud White', hex: '#e3e7e4' }
    ],
    sizes: {
      women: ['6', '6.5', '7', '7.5', '8', '8.5', '9', '9.5'],
      men: ['7', '7.5', '8', '8.5', '9', '9.5', '10', '10.5', '11', '12']
    },
    unavailableSizes: [],
    description: 'Ultra-packable everyday trainer with a flexible knit upper that slips flat into any carry-on bag.',
    featured: true
  },
  {
    slug: 'weekend-canvas',
    name: 'Weekend Canvas',
    categorySlug: 'women',
    tags: ['bestsellers', 'weekend'],
    badge: null,
    price: 85,
    colorName: 'Sage Green',
    colorHex: '#8c9a8a',
    colorNote: '',
    colors: [
      { name: 'Sage Green', hex: '#8c9a8a' },
      { name: 'Sand', hex: '#d6c7ad' },
      { name: 'Warm White', hex: '#e8e0d2' }
    ],
    sizes: {
      women: ['5', '5.5', '6', '6.5', '7', '7.5', '8', '8.5', '9', '9.5', '10'],
      men: ['7', '7.5', '8', '8.5', '9', '9.5', '10', '10.5', '11']
    },
    unavailableSizes: [],
    description: 'Washed organic cotton canvas paired with a supportive sugarcane-based sole for laid-back everyday wear.',
    featured: true
  },
  {
    slug: 'storm-boot',
    name: 'Storm Boot',
    categorySlug: 'men',
    tags: ['bestsellers', 'travel'],
    badge: null,
    price: 135,
    colorName: 'Forest Green',
    colorHex: '#3a4d3f',
    colorNote: 'Water-repellent',
    colors: [
      { name: 'Forest Green', hex: '#3a4d3f', note: 'Water-repellent' },
      { name: 'Charcoal', hex: '#5b5658' },
      { name: 'Stone', hex: '#a89f94' }
    ],
    sizes: {
      women: ['6', '6.5', '7', '7.5', '8', '8.5', '9', '9.5', '10'],
      men: ['7.5', '8', '8.5', '9', '9.5', '10', '10.5', '11', '11.5', '12']
    },
    unavailableSizes: ['11.5'],
    description: 'Weather-shielded merino wool boot with a cushioned collar and high-traction sole built for wet mornings.',
    featured: true
  }
];

async function seed() {
  try {
    await connectDB();

    await Order.deleteMany({});
    await Product.deleteMany({});
    await Category.deleteMany({});
    await User.deleteMany({});
    console.log('Cleared existing orders, products, categories, and users.');

    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash('password123', salt);
    await User.create({
      fullName: 'Hafsa Tariq',
      email: 'hafsa@example.com',
      passwordHash
    });

    const categoryMap = {};
    for (const cat of categories) {
      const created = await Category.create(cat);
      categoryMap[cat.slug] = created._id;
    }

    const productDocs = productsData.map(({ categorySlug, ...rest }) => ({
      ...rest,
      image: `/images/products/${rest.slug}.jpg`,
      category: categoryMap[categorySlug]
    }));

    await Product.insertMany(productDocs);

    console.log(`Seeded ${categories.length} categories, ${productDocs.length} products, and demo user (hafsa@example.com / password123).`);
    await mongoose.disconnect();
    process.exit(0);
  } catch (err) {
    console.error('Seed failed:', err);
    process.exit(1);
  }
}

seed();
