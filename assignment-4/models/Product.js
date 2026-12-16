const mongoose = require('mongoose');
const slugify = require('slugify');

const ColorOptionSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    hex: { type: String, required: true, trim: true },
    note: { type: String, default: '', trim: true }
  },
  { _id: false }
);

const ProductSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true
    },
    slug: {
      type: String,
      unique: true
    },
    category: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Category',
      required: true
    },
    tags: {
      type: [String],
      default: []
    },
    badge: {
      type: String,
      default: null
    },
    price: {
      type: Number,
      required: true,
      min: 0
    },
    image: {
      type: String,
      default: '/images/products/everyday-slip-on.jpg'
    },
    colorName: {
      type: String,
      required: true,
      trim: true
    },
    colorHex: {
      type: String,
      required: true,
      trim: true
    },
    colorNote: {
      type: String,
      default: ''
    },
    colors: {
      type: [ColorOptionSchema],
      default: []
    },
    sizes: {
      women: { type: [String], default: [] },
      men: { type: [String], default: [] }
    },
    unavailableSizes: {
      type: [String],
      default: []
    },
    description: {
      type: String,
      trim: true
    },
    featured: {
      type: Boolean,
      default: false
    }
  },
  { timestamps: true }
);

ProductSchema.pre('save', function () {
  if (this.isModified('name') && !this.slug) {
    this.slug = slugify(this.name, { lower: true, strict: true });
  }
});

module.exports = mongoose.model('Product', ProductSchema);
