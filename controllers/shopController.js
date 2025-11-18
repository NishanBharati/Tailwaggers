const Product = require('../models/Product');
const Cart = require('../models/Cart');
const Order = require('../models/Order');

/**
 * Get all products
 */
exports.getAllProducts = async (req, res) => {
  try {
    const products = await Product.find();
    res.json({ success: true, products });
  } catch (error) {
    console.error('Get products error:', error);
    res.status(500).json({ success: false, message: 'Server error. Please try again later.' });
  }
};

/**
 * Get products by category
 */
exports.getProductsByCategory = async (req, res) => {
  try {
    const { category } = req.params;
    const products = await Product.find({ category });
    res.json({ success: true, products });
  } catch (error) {
    console.error('Get products by category error:', error);
    res.status(500).json({ success: false, message: 'Server error. Please try again later.' });
  }
};

/**
 * Get a single product by ID
 */
exports.getProductById = async (req, res) => {
  try {
    const { id } = req.params;
    const product = await Product.findById(id);
    
    if (!product) {
      return res.status(404).json({ success: false, message: 'Product not found' });
    }
    
    res.json({ success: true, product });
  } catch (error) {
    console.error('Get product by ID error:', error);
    res.status(500).json({ success: false, message: 'Server error. Please try again later.' });
  }
};

/**
 * Search products
 */
exports.searchProducts = async (req, res) => {
  try {
    const { query } = req.query;
    
    if (!query) {
      return res.json({ success: true, products: [] });
    }
    
    const products = await Product.find({
      $or: [
        { name: { $regex: query, $options: 'i' } },
        { description: { $regex: query, $options: 'i' } },
        { category: { $regex: query, $options: 'i' } }
      ]
    });
    
    res.json({ success: true, products });
  } catch (error) {
    console.error('Search products error:', error);
    res.status(500).json({ success: false, message: 'Server error. Please try again later.' });
  }
};

/**
 * Get user's cart
 */
exports.getCart = async (req, res) => {
  try {
    let cart = await Cart.findOne({ user: req.session.user.id }).populate('items.product');
    
    if (!cart) {
      cart = new Cart({ user: req.session.user.id, items: [], totalAmount: 0 });
      await cart.save();
    }
    
    res.json({ success: true, cart });
  } catch (error) {
    console.error('Get cart error:', error);
    res.status(500).json({ success: false, message: 'Server error. Please try again later.' });
  }
};

/**
 * Add item to cart
 */
exports.addToCart = async (req, res) => {
  try {
    const { productId, quantity } = req.body;
    
    // Validate input
    if (!productId || !quantity || quantity < 1) {
      return res.status(400).json({ success: false, message: 'Invalid product or quantity' });
    }
    
    // Get product
    const product = await Product.findById(productId);
    if (!product) {
      return res.status(404).json({ success: false, message: 'Product not found' });
    }
    
    // Check stock
    if (product.stock < quantity) {
      return res.status(400).json({ success: false, message: 'Not enough stock available' });
    }
    
    // Find or create cart
    let cart = await Cart.findOne({ user: req.session.user.id });
    
    if (!cart) {
      cart = new Cart({
        user: req.session.user.id,
        items: [],
        totalAmount: 0
      });
    }
    
    // Check if product already in cart
    const itemIndex = cart.items.findIndex(item => item.product.toString() === productId);
    
    if (itemIndex > -1) {
      // Update quantity if product exists
      cart.items[itemIndex].quantity = quantity;
    } else {
      // Add new item
      cart.items.push({
        product: productId,
        quantity,
        price: product.isOnSale ? product.salePrice : product.price
      });
    }
    
    // Save cart
    await cart.save();
    
    // Return updated cart with populated product details
    const updatedCart = await Cart.findById(cart._id).populate('items.product');
    
    res.json({ success: true, message: 'Item added to cart', cart: updatedCart });
  } catch (error) {
    console.error('Add to cart error:', error);
    res.status(500).json({ success: false, message: 'Server error. Please try again later.' });
  }
};

/**
 * Remove item from cart
 */
exports.removeFromCart = async (req, res) => {
  try {
    const { productId } = req.params;
    
    // Find cart
    const cart = await Cart.findOne({ user: req.session.user.id });
    
    if (!cart) {
      return res.status(404).json({ success: false, message: 'Cart not found' });
    }
    
    // Remove item
    cart.items = cart.items.filter(item => item.product.toString() !== productId);
    
    // Save cart
    await cart.save();
    
    // Return updated cart
    const updatedCart = await Cart.findById(cart._id).populate('items.product');
    
    res.json({ success: true, message: 'Item removed from cart', cart: updatedCart });
  } catch (error) {
    console.error('Remove from cart error:', error);
    res.status(500).json({ success: false, message: 'Server error. Please try again later.' });
  }
};

/**
 * Update cart item quantity
 */
exports.updateCartItem = async (req, res) => {
  try {
    const { productId } = req.params;
    const { quantity } = req.body;
    
    // Validate quantity
    if (!quantity || quantity < 1) {
      return res.status(400).json({ success: false, message: 'Invalid quantity' });
    }
    
    // Find cart
    const cart = await Cart.findOne({ user: req.session.user.id });
    
    if (!cart) {
      return res.status(404).json({ success: false, message: 'Cart not found' });
    }
    
    // Find item
    const itemIndex = cart.items.findIndex(item => item.product.toString() === productId);
    
    if (itemIndex === -1) {
      return res.status(404).json({ success: false, message: 'Item not found in cart' });
    }
    
    // Check stock
    const product = await Product.findById(productId);
    if (product.stock < quantity) {
      return res.status(400).json({ success: false, message: 'Not enough stock available' });
    }
    
    // Update quantity
    cart.items[itemIndex].quantity = quantity;
    
    // Save cart
    await cart.save();
    
    // Return updated cart
    const updatedCart = await Cart.findById(cart._id).populate('items.product');
    
    res.json({ success: true, message: 'Cart updated', cart: updatedCart });
  } catch (error) {
    console.error('Update cart error:', error);
    res.status(500).json({ success: false, message: 'Server error. Please try again later.' });
  }
};

/**
 * Create a new order
 */
exports.createOrder = async (req, res) => {
  try {
    const { shippingAddress, paymentMethod } = req.body;
    
    // Validate input
    if (!shippingAddress || !paymentMethod) {
      return res.status(400).json({ success: false, message: 'Shipping address and payment method are required' });
    }
    
    // Validate payment method
    const supportedPaymentMethods = ['credit_card', 'paypal', 'stripe', 'cash_on_delivery'];
    if (!supportedPaymentMethods.includes(paymentMethod)) {
      return res.status(400).json({ 
        success: false, 
        message: 'Invalid payment method. Supported methods: ' + supportedPaymentMethods.join(', ') 
      });
    }
    
    // Get cart
    const cart = await Cart.findOne({ user: req.session.user._id }).populate('items.product');
    
    if (!cart || cart.items.length === 0) {
      return res.status(400).json({ success: false, message: 'Cart is empty' });
    }
    
    // Calculate total amount and verify stock
    let totalAmount = 0;
    for (const item of cart.items) {
      // Check if product exists and has sufficient stock
      const product = item.product;
      if (!product) {
        return res.status(400).json({ 
          success: false, 
          message: 'One or more products in your cart are no longer available' 
        });
      }
      
      if (product.stock < item.quantity) {
        return res.status(400).json({ 
          success: false, 
          message: `Not enough stock for ${product.name}. Available: ${product.stock}` 
        });
      }
      
      // Calculate price based on whether the product is on sale
      const price = product.isOnSale ? product.salePrice : product.price;
      totalAmount += price * item.quantity;
    }
    
    // Create order
    const order = new Order({
      user: req.session.user._id,
      products: cart.items.map(item => ({
        product: item.product._id,
        quantity: item.quantity,
        price: item.product.isOnSale ? item.product.salePrice : item.product.price
      })),
      totalAmount: totalAmount,
      shippingAddress,
      paymentMethod,
      orderDate: new Date(),
      status: paymentMethod === 'cash_on_delivery' ? 'processing' : 'pending'
    });
    
    // Save order
    await order.save();
    
    // If payment method is cash on delivery, update product stock and clear cart
    if (paymentMethod === 'cash_on_delivery') {
      // Update product stock
      for (const item of cart.items) {
        const product = await Product.findById(item.product._id);
        product.stock -= item.quantity;
        await product.save();
      }
      
      // Clear cart
      cart.items = [];
      await cart.save();
      
      // Notify admin
      req.app.locals.notify('new_order', 'New order created with Cash on Delivery', {
        orderId: order._id,
        userId: req.session.user._id,
        userName: req.session.user.name,
        amount: totalAmount,
        paymentMethod: 'cash_on_delivery'
      });
      
      return res.json({ 
        success: true, 
        message: 'Order created successfully with Cash on Delivery', 
        order,
        requiresPayment: false
      });
    } else {
      // For other payment methods, return order info and flag that payment is required
      return res.json({ 
        success: true, 
        message: 'Order created successfully. Redirecting to payment...', 
        order,
        requiresPayment: true,
        paymentMethod
      });
    }
  } catch (error) {
    console.error('Create order error:', error);
    res.status(500).json({ success: false, message: 'Server error. Please try again later.' });
  }
};

/**
 * Get user's orders
 */
exports.getUserOrders = async (req, res) => {
  try {
    const orders = await Order.find({ user: req.session.user.id })
      .populate('products.product')
      .sort({ orderDate: -1 });
    
    res.json({ success: true, orders });
  } catch (error) {
    console.error('Get user orders error:', error);
    res.status(500).json({ success: false, message: 'Server error. Please try again later.' });
  }
}; 