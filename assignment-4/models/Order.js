const mongoose = require('mongoose');

const FREE_SHIPPING_THRESHOLD = 75;
const FLAT_SHIPPING_FEE = 8;

const OrderItemSchema = new mongoose.Schema(
  {
    product: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      required: true
    },
    name: {
      type: String,
      required: true
    },
    colorName: {
      type: String,
      required: true
    },
    colorHex: {
      type: String,
      default: '#e8e0d2'
    },
    image: {
      type: String,
      default: '/images/products/everyday-slip-on.jpg'
    },
    sizeGroup: {
      type: String,
      enum: ['women', 'men'],
      default: 'women'
    },
    size: {
      type: String,
      required: true
    },
    quantity: {
      type: Number,
      required: true,
      min: 1,
      max: 20
    },
    price: {
      type: Number,
      required: true,
      min: 0
    }
  },
  { _id: false }
);

const OrderSchema = new mongoose.Schema(
  {
    orderNumber: {
      type: String,
      required: true,
      unique: true
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    customer: {
      name: { type: String, required: true, trim: true },
      email: { type: String, required: true, trim: true, lowercase: true },
      phone: { type: String, required: true, trim: true },
      address: { type: String, required: true, trim: true }
    },
    items: {
      type: [OrderItemSchema],
      required: true
    },
    subtotal: {
      type: Number,
      required: true,
      min: 0
    },
    shipping: {
      type: Number,
      required: true,
      min: 0
    },
    total: {
      type: Number,
      required: true,
      min: 0
    },
    status: {
      type: String,
      enum: ['pending', 'confirmed', 'shipped', 'delivered', 'cancelled'],
      default: 'confirmed'
    }
  },
  { timestamps: true }
);

/**
 * Resolve cart items against Product documents in MongoDB, compute totals on the server,
 * and persist a new Order document.
 */
OrderSchema.statics.createFromCart = async function (customer, rawItems, userId) {
  const Product = mongoose.model('Product');
  const resolvedItems = [];
  let subtotal = 0;

  for (const entry of rawItems) {
    const slugOrId = entry.slug || entry.id || entry.productId || entry.product;
    if (!slugOrId) continue;

    const query = mongoose.Types.ObjectId.isValid(slugOrId)
      ? { _id: slugOrId }
      : { slug: String(slugOrId) };

    const product = await Product.findOne(query);
    if (!product) continue;

    const quantity = Math.max(1, Math.min(20, parseInt(entry.quantity, 10) || 1));
    const sizeGroup = entry.sizeGroup === 'men' ? 'men' : 'women';
    const availableSizes = (product.sizes && product.sizes[sizeGroup]) || [];
    const size = String(entry.size || availableSizes[0] || '8');
    const colorName = String(entry.colorName || product.colorName);
    const colorHex = String(entry.colorHex || product.colorHex);

    resolvedItems.push({
      product: product._id,
      name: product.name,
      colorName,
      colorHex,
      image: product.image,
      sizeGroup,
      size,
      quantity,
      price: product.price
    });

    subtotal += product.price * quantity;
  }

  if (resolvedItems.length === 0) {
    const err = new Error('No valid products found in cart.');
    err.name = 'ValidationError';
    throw err;
  }

  const shipping = subtotal >= FREE_SHIPPING_THRESHOLD ? 0 : FLAT_SHIPPING_FEE;
  const total = subtotal + shipping;
  const orderNumber = `STR-${Math.floor(100000 + Math.random() * 900000)}`;

  return this.create({
    orderNumber,
    user: userId,
    customer,
    items: resolvedItems,
    subtotal,
    shipping,
    total,
    status: 'confirmed'
  });
};

module.exports = mongoose.model('Order', OrderSchema);
