const mongoose = require('mongoose');

const OrderSchema = new mongoose.Schema({
  // Basic order information
  orderNumber: {
    type: String,
    required: true,
    unique: true
  },
  
  // User information (stored directly to avoid reference issues)
  userId: {
    type: String,
    required: true,
    index: true
  },
  userEmail: {
    type: String,
    required: true
  },
  userName: {
    type: String,
    required: true
  },
  
  // Order items with reference to Product model
  items: [{
    // Reference to the Product model
    product: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product'
    },
    // Keep direct fields for redundancy
    productId: {
      type: String,
      required: true
    },
    name: {
      type: String,
      required: true
    },
    price: {
      type: Number,
      required: true
    },
    quantity: {
      type: Number,
      required: true,
      min: 1
    },
    image: {
      type: String,
      default: '/images/product-placeholder.jpg'
    },
    // Additional fields that might be needed
    description: String
  }],
  
  // Order details
  totalAmount: {
    type: Number,
    required: true
  },
  status: {
    type: String,
    enum: ['pending', 'processing', 'shipped', 'delivered', 'cancelled'],
    default: 'processing'
  },
  paymentMethod: {
    type: String,
    required: true,
    enum: ['credit_card', 'paypal', 'khalti', 'cash_on_delivery']
  },
  
  // Payment details
  paymentId: String,
  paymentStatus: {
    type: String,
    enum: ['pending', 'completed', 'failed', 'refunded'],
    default: 'pending'
  },
  
  // Shipping information
  shippingAddress: {
    fullName: String,
    street: String,
    city: String,
    state: String,
    zipCode: String,
    country: String,
    phone: String
  },
  
  // Timestamps
  createdAt: {
    type: Date,
    default: Date.now,
    immutable: true // This ensures the createdAt date cannot be changed once set
  },
  updatedAt: {
    type: Date,
    default: Date.now
  },
  // Store the original creation date as a string to ensure it's preserved
  originalCreationDate: {
    type: String,
    default: function() {
      return new Date().toISOString();
    },
    immutable: true // This ensures the original date cannot be changed
  }
});

// Pre-save hook to update the updatedAt field
OrderSchema.pre('save', function(next) {
  this.updatedAt = Date.now();
  next();
});

// Generate a unique order number
OrderSchema.statics.generateOrderNumber = function() {
  const prefix = 'ORD';
  const timestamp = Date.now().toString().slice(-8);
  const random = Math.floor(Math.random() * 1000).toString().padStart(3, '0');
  return `${prefix}${timestamp}${random}`;
};

module.exports = mongoose.model('Order', OrderSchema);