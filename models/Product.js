const mongoose = require('mongoose');

const ProductSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true
  },
  description: {
    type: String,
    required: true
  },
  price: {
    type: Number,
    required: true,
    min: 0
  },
  category: {
    type: String,
    required: true,
    enum: ['Dog', 'Cat', 'Fish', 'Bird', 'Small Pet', 'Reptile', 'Accessories', 'Food', 'Toys', 'Grooming', 'Health']
  },
  stock: {
    type: Number,
    default: 0,
    min: 0
  },
  images: {
    type: [String],
    default: ['default-product.jpg']
  },
  features: [String],
  specifications: {
    weight: String,
    dimensions: String,
    age: String,
    breed: String,
    color: String
  },
  ratings: [
    {
      user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
      },
      rating: {
        type: Number,
        min: 1,
        max: 5
      },
      review: String,
      date: {
        type: Date,
        default: Date.now
      }
    }
  ],
  avgRating: {
    type: Number,
    default: 0
  },
  isFeatured: {
    type: Boolean,
    default: false
  },
  isOnSale: {
    type: Boolean,
    default: false
  },
  salePrice: {
    type: Number,
    min: 0
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
});

// Calculate average rating before saving
ProductSchema.pre('save', function(next) {
  if (this.ratings.length > 0) {
    const totalRating = this.ratings.reduce((sum, item) => sum + item.rating, 0);
    this.avgRating = totalRating / this.ratings.length;
  }
  next();
});

module.exports = mongoose.model('Product', ProductSchema); 