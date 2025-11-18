const User = require('../models/User');
const Product = require('../models/Product');
const Order = require('../models/Order');
const Payment = require('../models/Payment');

/**
 * Get admin dashboard page
 */
exports.getDashboard = (req, res) => {
  res.sendFile('admin.html', { root: './' });
};

/**
 * Get dashboard stats
 */
exports.getDashboardStats = async (req, res) => {
  try {
    const totalUsers = await User.countDocuments();
    const totalProducts = await Product.countDocuments();
    const totalOrders = await Order.countDocuments();
    
    // Calculate total revenue
    const orders = await Order.find();
    const totalRevenue = orders.reduce((sum, order) => sum + order.totalAmount, 0);
    
    // Get low stock products
    const lowStockProducts = await Product.find({ stock: { $lt: 10 } }).limit(5);
    
    // Get recent orders
    const recentOrders = await Order.find()
      .sort({ orderDate: -1 })
      .limit(5)
      .populate('user', 'name email');
    
    res.json({
      success: true,
      stats: {
        totalUsers,
        totalProducts,
        totalOrders,
        totalRevenue,
        lowStockProducts,
        recentOrders
      }
    });
  } catch (error) {
    console.error('Get dashboard stats error:', error);
    res.status(500).json({ success: false, message: 'Server error. Please try again later.' });
  }
};

/**
 * Get all users for admin
 */
exports.getAllUsers = async (req, res) => {
  try {
    const users = await User.find().select('-password');
    res.json({ success: true, users });
  } catch (error) {
    console.error('Get all users error:', error);
    res.status(500).json({ success: false, message: 'Server error. Please try again later.' });
  }
};

/**
 * Get user by ID for admin
 */
exports.getUserById = async (req, res) => {
  try {
    const { id } = req.params;
    const user = await User.findById(id).select('-password');
    
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }
    
    res.json({ success: true, user });
  } catch (error) {
    console.error('Get user by ID error:', error);
    res.status(500).json({ success: false, message: 'Server error. Please try again later.' });
  }
};

/**
 * Update user by ID for admin
 */
exports.updateUser = async (req, res) => {
  try {
    const { id } = req.params;
    const { name, email, role, isActive } = req.body;
    
    console.log('Update request:', { id, name, email, role, isActive });
    
    const user = await User.findById(id);
    if (!user) {
      console.warn('User not found:', id);
      return res.status(404).json({ success: false, message: 'User not found' });
    }
    
    // Update fields
    if (name) user.name = name;
    if (email) user.email = email;
    if (role) user.role = role;
    if (isActive !== undefined) user.isActive = isActive;
    
    await user.save();
    
    res.json({ success: true, message: 'User updated successfully', user });
  } catch (error) {
    console.error('Update user error:', error.message);
    res.status(500).json({ success: false, message: error.message || 'Server error. Please try again later.' });
  }
};

/**
 * Delete user by ID for admin
 */
exports.deleteUser = async (req, res) => {
  try {
    console.log('=== DELETE USER REQUEST ===');
    console.log('Session data:', {
      hasSession: !!req.session,
      adminLoggedIn: req.session ? req.session.adminLoggedIn : false,
      hasAdminUser: req.session ? !!req.session.adminUser : false,
      hasUserSession: req.session ? !!req.session.user : false,
      userRole: req.session && req.session.user ? req.session.user.role : 'none'
    });
    console.log('Auth headers:', {
      authorization: req.headers.authorization ? 'Present' : 'Not present',
      'x-admin-email': req.headers['x-admin-email'] || 'Not present',
      'x-admin-role': req.headers['x-admin-role'] || 'Not present'
    });
    
    const { id } = req.params;
    console.log('Attempting to delete user with ID:', id);
    
    // Check if trying to delete self - need to check both user session and admin session
    let isSelf = false;
    
    // Check user session
    if (req.session && req.session.user && id === req.session.user.id) {
      isSelf = true;
      console.log('Cannot delete self (user session)');
    }
    
    // Check admin session
    if (req.session && req.session.adminUser && id === req.session.adminUser.id) {
      isSelf = true;
      console.log('Cannot delete self (admin session)');
    }
    
    // Check admin headers
    const adminEmail = req.headers['x-admin-email'];
    if (adminEmail) {
      const adminUser = await User.findOne({ email: adminEmail });
      if (adminUser && adminUser._id.toString() === id) {
        isSelf = true;
        console.log('Cannot delete self (admin headers)');
      }
    }
    
    if (isSelf) {
      return res.status(400).json({ success: false, message: 'Cannot delete your own account' });
    }
    
    // Special protection for admin@tailwaggers.com
    const userToDelete = await User.findById(id);
    if (userToDelete && userToDelete.email === 'admin@tailwaggers.com') {
      console.log('Cannot delete main admin account');
      return res.status(400).json({ success: false, message: 'The super admin account cannot be deleted' });
    }
    
    const result = await User.deleteOne({ _id: id });
    
    if (result.deletedCount === 0) {
      console.log('User not found for deletion');
      return res.status(404).json({ success: false, message: 'User not found' });
    }
    
    console.log('User deleted successfully:', id);
    res.json({ success: true, message: 'User deleted successfully' });
  } catch (error) {
    console.error('Delete user error:', error);
    res.status(500).json({ success: false, message: 'Server error. Please try again later.' });
  }
};

/**
 * Get all products for admin
 */
exports.getAllProducts = async (req, res) => {
  try {
    const products = await Product.find();
    res.json({ success: true, products });
  } catch (error) {
    console.error('Get all products error:', error);
    res.status(500).json({ success: false, message: 'Server error. Please try again later.' });
  }
};

/**
 * Get product by ID for admin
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
 * Create a new product
 */
exports.createProduct = async (req, res) => {
  try {
    const { 
      name, description, price, category, stock, image,
      features, specifications, isFeatured, isOnSale, salePrice 
    } = req.body;
    
    // Validate required fields
    if (!name || !description || !price || !category) {
      return res.status(400).json({ success: false, message: 'Name, description, price and category are required' });
    }
    
    // Validate sale price (if product is on sale)
    if (isOnSale && salePrice !== null && salePrice !== undefined) {
      // Only validate if sale price is provided and product is on sale
      if (salePrice >= price) {
        return res.status(400).json({ success: false, message: 'Sale price must be less than regular price' });
      }
    } else if (isOnSale) {
      // If product is on sale but no sale price provided, set a default discount
      salePrice = price * 0.9; // 10% discount by default
    }
    
    // Handle image data
    let images = ['default-product.jpg'];
    if (image) {
      // If image is provided as base64 string, use it
      images = [image];
    }
    
    // Create new product
    const product = new Product({
      name,
      description,
      price,
      category,
      stock: stock || 0,
      images: images,
      features: features || [],
      specifications: specifications || {},
      isFeatured: isFeatured || false,
      isOnSale: isOnSale || false,
      salePrice: salePrice || 0
    });
    
    await product.save();
    
    // Determine if this is a pet or pet product for client-side categorization
    // Pet categories: Dog, Cat, Fish, Bird, Small Pet, Reptile
    // Product categories: Accessories, Food, Toys, Grooming, Health
    const petCategories = ['Dog', 'Cat', 'Fish', 'Bird', 'Small Pet', 'Reptile'];
    const isPet = petCategories.includes(category);
    
    // Add a displayType field to help with frontend categorization
    product.displayType = isPet ? 'pet' : 'product';
    
    res.status(201).json({ 
      success: true, 
      message: 'Product created successfully', 
      product,
      isPet: isPet
    });
  } catch (error) {
    console.error('Create product error:', error);
    res.status(500).json({ success: false, message: 'Server error. Please try again later.' });
  }
};

/**
 * Update product by ID
 */
exports.updateProduct = async (req, res) => {
  try {
    const { id } = req.params;
    const { 
      name, description, price, category, stock, 
      features, specifications, isFeatured, isOnSale, salePrice 
    } = req.body;
    
    const product = await Product.findById(id);
    if (!product) {
      return res.status(404).json({ success: false, message: 'Product not found' });
    }
    
    // Validate sale price (if product is on sale)
    if (isOnSale && salePrice >= (price || product.price)) {
      return res.status(400).json({ success: false, message: 'Sale price must be less than regular price' });
    }
    
    // Update fields
    if (name) product.name = name;
    if (description) product.description = description;
    if (price) product.price = price;
    if (category) product.category = category;
    if (stock !== undefined) product.stock = stock;
    if (features) product.features = features;
    if (specifications) product.specifications = specifications;
    if (isFeatured !== undefined) product.isFeatured = isFeatured;
    if (isOnSale !== undefined) product.isOnSale = isOnSale;
    if (salePrice !== undefined) product.salePrice = salePrice;
    
    await product.save();
    
    res.json({ success: true, message: 'Product updated successfully', product });
  } catch (error) {
    console.error('Update product error:', error);
    res.status(500).json({ success: false, message: 'Server error. Please try again later.' });
  }
};

/**
 * Delete product by ID
 */
exports.deleteProduct = async (req, res) => {
  try {
    const { id } = req.params;
    
    const result = await Product.deleteOne({ _id: id });
    
    if (result.deletedCount === 0) {
      return res.status(404).json({ success: false, message: 'Product not found' });
    }
    
    res.json({ success: true, message: 'Product deleted successfully' });
  } catch (error) {
    console.error('Delete product error:', error);
    res.status(500).json({ success: false, message: 'Server error. Please try again later.' });
  }
};

/**
 * Get all orders for admin
 */
exports.getAllOrders = async (req, res) => {
  try {
    console.log('Fetching all orders...');
    
    // Find all orders and sort by creation date (newest first)
    const orders = await Order.find()
      .sort({ createdAt: -1 });
    
    console.log(`Found ${orders.length} orders`);
    
    // Format the orders to include all necessary fields
    const formattedOrders = orders.map(order => ({
      _id: order._id,
      orderNumber: order.orderNumber,
      userId: order.userId,
      userEmail: order.userEmail,
      userName: order.userName,
      items: order.items.map(item => ({
        productId: item.productId,
        name: item.name,
        price: item.price,
        quantity: item.quantity,
        image: item.image
      })),
      totalAmount: order.totalAmount,
      status: order.status,
      paymentMethod: order.paymentMethod,
      paymentId: order.paymentId,
      paymentStatus: order.paymentStatus,
      shippingAddress: order.shippingAddress,
      createdAt: order.createdAt,
      updatedAt: order.updatedAt
    }));
    
    res.json({ 
      success: true, 
      count: formattedOrders.length,
      orders: formattedOrders 
    });
  } catch (error) {
    console.error('Get all orders error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Server error. Please try again later.' 
    });
  }
};

/**
 * Update order status
 */
exports.updateOrderStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;
    
    if (!status) {
      return res.status(400).json({ success: false, message: 'Status is required' });
    }
    
    const order = await Order.findById(id);
    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found' });
    }
    
    order.status = status;
    await order.save();
    
    res.json({ success: true, message: 'Order status updated successfully', order });
  } catch (error) {
    console.error('Update order status error:', error);
    res.status(500).json({ success: false, message: 'Server error. Please try again later.' });
  }
};

/**
 * Get all payments
 */
exports.getAllPayments = async (req, res) => {
  try {
    const payments = await Payment.find()
      .populate('user', 'name email')
      .populate('order')
      .sort({ createdAt: -1 });
    
    res.json({ success: true, payments });
  } catch (error) {
    console.error('Get all payments error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Server error. Please try again later.' 
    });
  }
};

/**
 * Get a single payment
 */
exports.getPaymentById = async (req, res) => {
  try {
    const { id } = req.params;
    const payment = await Payment.findById(id)
      .populate('user', 'name email')
      .populate({
        path: 'order',
        populate: {
          path: 'products.product',
          model: 'Product'
        }
      });
    
    if (!payment) {
      return res.status(404).json({
        success: false,
        message: 'Payment not found'
      });
    }
    
    res.json({ success: true, payment });
  } catch (error) {
    console.error('Get payment by ID error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Server error. Please try again later.' 
    });
  }
};

/**
 * Update payment status
 */
exports.updatePaymentStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;
    
    // Validate status
    const validStatuses = ['pending', 'processing', 'succeeded', 'failed', 'refunded'];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid status. Valid values: ' + validStatuses.join(', ')
      });
    }
    
    const payment = await Payment.findById(id);
    
    if (!payment) {
      return res.status(404).json({
        success: false,
        message: 'Payment not found'
      });
    }
    
    // Update payment status
    payment.status = status;
    
    // If payment succeeded or was refunded, update order status accordingly
    if (status === 'succeeded') {
      const order = await Order.findById(payment.order);
      if (order) {
        order.status = 'processing';
        await order.save();
      }
    } else if (status === 'refunded') {
      const order = await Order.findById(payment.order);
      if (order) {
        order.status = 'cancelled';
        await order.save();
      }
    }
    
    await payment.save();
    
    // Create notification
    req.app.locals.notify('payment_status_update', `Payment status updated to ${status}`, {
      paymentId: payment._id,
      orderId: payment.order,
      status: status,
      updatedBy: req.session.user.name || 'Admin'
    });
    
    res.json({
      success: true,
      message: 'Payment status updated successfully',
      payment
    });
  } catch (error) {
    console.error('Update payment status error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Server error. Please try again later.' 
    });
  }
};

/**
 * Get payment stats and summary
 */
exports.getPaymentStats = async (req, res) => {
  try {
    // Count payments by status
    const paymentStatusCount = await Payment.aggregate([
      { $group: { _id: '$status', count: { $sum: 1 } } }
    ]);
    
    // Get total revenue (from succeeded payments)
    const revenueResult = await Payment.aggregate([
      { $match: { status: 'succeeded' } },
      { $group: { _id: null, total: { $sum: '$amount' } } }
    ]);
    
    const totalRevenue = revenueResult.length > 0 ? revenueResult[0].total : 0;
    
    // Get payment counts by date (last 7 days)
    const last7Days = new Date();
    last7Days.setDate(last7Days.getDate() - 7);
    
    const paymentsByDate = await Payment.aggregate([
      { 
        $match: { 
          createdAt: { $gte: last7Days } 
        } 
      },
      {
        $group: {
          _id: { 
            $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } 
          },
          count: { $sum: 1 },
          revenue: { 
            $sum: { 
              $cond: [
                { $eq: ['$status', 'succeeded'] }, 
                '$amount', 
                0
              ] 
            } 
          }
        }
      },
      { $sort: { _id: 1 } }
    ]);
    
    // Get most recent payments
    const recentPayments = await Payment.find()
      .populate('user', 'name')
      .sort({ createdAt: -1 })
      .limit(5);
    
    res.json({
      success: true,
      stats: {
        paymentStatusCount,
        totalRevenue,
        paymentsByDate,
        recentPayments
      }
    });
  } catch (error) {
    console.error('Get payment stats error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Server error. Please try again later.' 
    });
  }
}; 