const mongoose = require('mongoose');
const Order = require('../models/Order');
const User = require('../models/User');
const Product = require('../models/Product');

/**
 * Create a new order
 */
exports.createOrder = async (req, res) => {
  try {
    const { items: rawItems, totalAmount, shippingAddress, paymentMethod, userId, userEmail, userName } = req.body;
    
    // Validate required fields
    if (!rawItems || !Array.isArray(rawItems) || rawItems.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Items array is required and must not be empty'
      });
    }

    // Process items to ensure they have required fields
    const items = await Promise.all(rawItems.map(async (item) => {
      // If we have a product ID, try to get the product details
      let productDetails = {};
      if (item.productId) {
        try {
          const product = await Product.findById(item.productId)
            .select('name price image description')
            .lean();
          
          if (product) {
            productDetails = {
              product: item.productId, // Save reference to the product
              name: product.name || item.name || 'Product',
              price: Number(item.price || product.price || 0),
              image: item.image || product.image || 'images/placeholder.jpg',
              description: item.description || product.description || ''
            };
          }
        } catch (err) {
          console.error('Error fetching product details:', err);
        }
      }
      
      return {
        product: item.productId, // Save reference to the product
        productId: item.productId || item._id || 'unknown',
        name: productDetails.name || item.name || 'Product',
        price: Number(item.price || productDetails.price || 0),
        quantity: Number(item.quantity) || 1,
        image: item.image || productDetails.image || 'images/placeholder.jpg',
        description: item.description || productDetails.description || '',
        ...item // Include any other fields
      };
    }));
    
    if (!totalAmount || isNaN(totalAmount) || totalAmount <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Valid total amount is required'
      });
    }
    
    if (!userId || !userEmail || !userName) {
      return res.status(400).json({
        success: false,
        message: 'User information is required'
      });
    }
    
    // Generate a unique order number
    const orderNumber = Order.generateOrderNumber();
    
    // Create new order with processed items
    const newOrder = new Order({
      orderNumber,
      userId,
      userEmail,
      userName,
      items, // Now contains properly formatted items with names
      totalAmount: Number(totalAmount) || items.reduce((sum, item) => sum + (item.price * item.quantity), 0),
      shippingAddress: shippingAddress || {},
      paymentMethod: paymentMethod || 'khalti',
      status: 'processing',
      paymentStatus: 'completed',
      createdAt: new Date()
    });
    
    const savedOrder = await newOrder.save();
    
    return res.status(201).json({
      success: true,
      message: 'Order created successfully',
      order: savedOrder
    });
  } catch (error) {
    console.error('Error creating order:', error);
    return res.status(500).json({
      success: false,
      message: 'Error creating order',
      error: error.message
    });
  }
};

/**
 * Get all orders (admin only)
 */
exports.getAllOrders = async (req, res) => {
  try {
    console.log('Getting all orders - Admin request');
    
    // Get all orders sorted by creation date (newest first)
    const orders = await Order.find().sort({ createdAt: -1 });
    
    console.log(`Found ${orders.length} orders`);
    
    return res.status(200).json({
      success: true,
      count: orders.length,
      orders
    });
  } catch (error) {
    console.error('Error getting all orders:', error);
    return res.status(500).json({
      success: false,
      message: 'Error retrieving orders',
      error: error.message
    });
  }
};

/**
 * Get orders for a specific user
 */
exports.getUserOrders = async (req, res) => {
  try {
    const userIdentifier = req.params.userId;
    console.log('Fetching orders for user identifier:', userIdentifier);
    
    // Validate user identifier
    if (!userIdentifier) {
      return res.status(400).json({
        success: false,
        message: 'User identifier is required'
      });
    }
    
    // Find orders for this user - try both userId and userEmail fields
    let orders = [];
    
    // First try to find by userId
    let userIdOrders = await Order.find({ userId: userIdentifier }).sort({ createdAt: -1 });
    
    // Then try to find by userEmail
    let userEmailOrders = await Order.find({ userEmail: userIdentifier }).sort({ createdAt: -1 });
    
    // Combine and deduplicate the results (using _id as the unique identifier)
    const combinedOrders = [...userIdOrders, ...userEmailOrders];
    const uniqueOrderIds = new Set();
    
    orders = combinedOrders.filter(order => {
      const orderIdString = order._id.toString();
      if (uniqueOrderIds.has(orderIdString)) {
        return false;
      }
      uniqueOrderIds.add(orderIdString);
      return true;
    });
    
    console.log(`Found ${orders.length} orders for user ${userIdentifier}`);
    
    return res.status(200).json({
      success: true,
      count: orders.length,
      orders
    });
  } catch (error) {
    console.error('Error getting user orders:', error);
    return res.status(500).json({
      success: false,
      message: 'Error retrieving user orders',
      error: error.message
    });
  }
};

/**
 * Get orders for a specific user by email
 */
exports.getUserOrdersByEmail = async (req, res) => {
  try {
    const userEmail = req.params.userEmail;
    console.log('Explicitly fetching orders for user email:', userEmail);
    
    // Validate user email
    if (!userEmail) {
      return res.status(400).json({
        success: false,
        message: 'User email is required'
      });
    }
    
    // Find orders for this user by email
    const orders = await Order.find({ userEmail }).sort({ createdAt: -1 });
    
    console.log(`Found ${orders.length} orders for user email ${userEmail}`);
    
    return res.status(200).json({
      success: true,
      count: orders.length,
      orders
    });
  } catch (error) {
    console.error('Error getting user orders by email:', error);
    return res.status(500).json({
      success: false,
      message: 'Error retrieving user orders',
      error: error.message
    });
  }
};

/**
 * Get a specific order by ID
 */
exports.getOrderById = async (req, res) => {
  try {
    const orderId = req.params.id;
    
    if (!orderId) {
      return res.status(400).json({
        success: false,
        message: 'Order ID is required'
      });
    }
    
    // Find the order and populate product details
    const order = await Order.findById(orderId)
      .populate({
        path: 'items.product',
        model: 'Product',
        select: 'name price image description',
        strictPopulate: false
      })
      .lean();
    
    if (!order) {
      return res.status(404).json({
        success: false,
        message: 'Order not found'
      });
    }
    
    // Ensure items array exists and has the required fields
    if (!order.items || !Array.isArray(order.items)) {
      order.items = [];
    }
    
    // Process each item to ensure it has all required fields
    order.items = await Promise.all(order.items.map(async (item) => {
      // If item has a populated product, use its details
      if (item.product && typeof item.product === 'object') {
        return {
          productId: item.product._id || item._id || 'unknown',
          name: item.product.name || item.name || 'Product',
          price: Number(item.price || item.product.price || 0),
          quantity: Number(item.quantity) || 1,
          image: item.image || item.product.image || '/images/product-placeholder.jpg',
          description: item.description || item.product.description || '',
          ...item // Include any other fields
        };
      }
      
      // If no populated product but has productId, try to fetch it
      if (item.productId) {
        try {
          const product = await Product.findById(item.productId)
            .select('name price image description')
            .lean();
          
          if (product) {
            return {
              productId: product._id,
              name: product.name || item.name || 'Product',
              price: Number(item.price || product.price || 0),
              quantity: Number(item.quantity) || 1,
              image: item.image || product.image || '/images/product-placeholder.jpg',
              description: item.description || product.description || '',
              ...item
            };
          }
        } catch (err) {
          console.error('Error fetching product details:', err);
        }
      }
      
      // Fallback to basic item data
      return {
        productId: item.productId || item._id || 'unknown',
        name: item.name || 'Product',
        price: Number(item.price) || 0,
        quantity: Number(item.quantity) || 1,
        image: item.image || '/images/product-placeholder.jpg',
        description: item.description || '',
        ...item
      };
    }));
    
    // Add any missing order fields
    const completeOrder = {
      orderNumber: order.orderNumber || `ORDER-${order._id.toString().substr(-6).toUpperCase()}`,
      status: order.status || 'completed',
      paymentStatus: order.paymentStatus || 'completed',
      paymentMethod: order.paymentMethod || 'khalti',
      createdAt: order.createdAt || new Date(),
      shippingAddress: order.shippingAddress || {},
      userEmail: order.userEmail || '',
      userName: order.userName || '',
      userId: order.userId || null,
      ...order
    };
    
    return res.status(200).json({
      success: true,
      order: completeOrder
    });
  } catch (error) {
    console.error('Error getting order by ID:', error);
    return res.status(500).json({
      success: false,
      message: 'Error retrieving order',
      error: error.message
    });
  }
};

/**
 * Update order status (admin only)
 */
exports.updateOrderStatus = async (req, res) => {
  try {
    const orderId = req.params.id;
    const { status } = req.body;
    
    console.log(`Attempting to update order status: ID=${orderId}, Status=${status}`);
    console.log('Request body:', req.body);
    console.log('Request params:', req.params);
    
    if (!orderId) {
      return res.status(400).json({
        success: false,
        message: 'Order ID is required'
      });
    }
    
    if (!status) {
      return res.status(400).json({
        success: false,
        message: 'Status is required'
      });
    }
    
    // Accept any case for status and normalize it
    const normalizedStatus = status.charAt(0).toUpperCase() + status.slice(1).toLowerCase();
    console.log('Normalized status:', normalizedStatus);
    
    // More permissive status validation
    const validStatuses = ['Pending', 'Processing', 'Shipped', 'Delivered', 'Cancelled', 'Completed'];
    if (!validStatuses.includes(normalizedStatus)) {
      return res.status(400).json({
        success: false,
        message: `Status must be one of: ${validStatuses.join(', ')}` 
      });
    }
    
    // Try to find the order using different methods
    let updatedOrder = null;
    
    console.log('Looking for order with ID or orderNumber:', orderId);
    
    // First try to find by MongoDB ObjectId
    try {
      if (orderId.match(/^[0-9a-fA-F]{24}$/)) {
        console.log('ID appears to be a valid MongoDB ObjectId, trying findByIdAndUpdate');
        updatedOrder = await Order.findByIdAndUpdate(
          orderId,
          { status: normalizedStatus, updatedAt: Date.now() },
          { new: true }
        );
        console.log('Result of findByIdAndUpdate:', updatedOrder ? 'Found' : 'Not found');
      }
    } catch (findError) {
      console.log(`Error finding order by ID ${orderId}:`, findError.message);
      // This error is expected if the ID is not a valid ObjectId
      // We'll try other methods below
    }
    
    // If not found by ID, try to find by orderNumber
    if (!updatedOrder) {
      console.log(`Order not found by ID, trying to find by orderNumber: ${orderId}`);
      updatedOrder = await Order.findOneAndUpdate(
        { orderNumber: orderId },
        { status: normalizedStatus, updatedAt: Date.now() },
        { new: true }
      );
      console.log('Result of findOneAndUpdate by orderNumber:', updatedOrder ? 'Found' : 'Not found');
    }
    
    // If still not found, try a more flexible approach
    if (!updatedOrder) {
      console.log(`Order not found by orderNumber, trying more flexible search`);
      // Try to find the order using a more flexible approach
      const order = await Order.findOne({
        $or: [
          { _id: orderId },
          { orderNumber: orderId },
          { 'orderNumber': { $regex: new RegExp(orderId, 'i') }}
        ]
      });
      
      console.log('Result of flexible search:', order ? 'Found' : 'Not found');
      
      if (order) {
        order.status = normalizedStatus;
        order.updatedAt = Date.now();
        updatedOrder = await order.save();
        console.log('Order updated with save():', updatedOrder ? 'Success' : 'Failed');
      }
    }
    
    if (!updatedOrder) {
      console.error(`Order not found with ID: ${orderId}`);
      return res.status(404).json({
        success: false,
        message: 'Order not found'
      });
    }
    
    return res.status(200).json({
      success: true,
      message: 'Order status updated successfully',
      order: updatedOrder
    });
  } catch (error) {
    console.error('Error updating order status:', error);
    return res.status(500).json({
      success: false,
      message: 'Error updating order status',
      error: error.message
    });
  }
};

/**
 * Create order from payment data (used by payment verification routes)
 */
exports.createOrderFromPayment = async (paymentData) => {
  try {
    console.log('Creating order from payment data:', paymentData);
    
    const {
      userId,
      userEmail,
      userName,
      cartItems,
      totalAmount,
      shippingAddress,
      paymentMethod,
      paymentId
    } = paymentData;
    
    // Validate required fields
    if (!userId) {
      throw new Error('User ID is required');
    }
    
    // Set default values for guest users
    const finalUserEmail = userEmail || `guest_${Date.now()}@example.com`;
    const finalUserName = userName || 'Guest User';
    
    if (!cartItems || !Array.isArray(cartItems) || cartItems.length === 0) {
      throw new Error('Cart items are required');
    }
    
    if (!totalAmount || isNaN(totalAmount) || totalAmount <= 0) {
      throw new Error('Valid total amount is required');
    }
    
    // Process cart items to include product references and ensure all required fields
    const orderItems = [];
    
    for (const item of cartItems) {
      try {
        const productId = item.productId || item.id;
        let productDetails = {};
        let product = null;
        
        // Try to get product details if we have a product ID
        if (productId && productId !== 'default_product' && productId !== 'unknown') {
          try {
            // Check if productId is a valid ObjectId
            if (mongoose.Types.ObjectId.isValid(productId)) {
              product = await Product.findById(productId)
                .select('name price image description')
                .lean();
              
              if (product) {
                productDetails = {
                  name: product.name || item.name || 'Product',
                  price: parseFloat(item.price || product.price || 0),
                  image: product.image || item.image || '/images/product-placeholder.jpg',
                  description: product.description || item.description || ''
                };
              } else {
                console.log(`Product not found with ID: ${productId}, using item data`);
                productDetails = {
                  name: item.name || 'Product',
                  price: parseFloat(item.price) || 0,
                  image: item.image || '/images/product-placeholder.jpg',
                  description: item.description || ''
                };
              }
            } else {
              console.log(`Skipping product lookup - invalid productId format: ${productId}`);
              productDetails = {
                name: item.name || 'Product',
                price: parseFloat(item.price) || 0,
                image: item.image || '/images/product-placeholder.jpg',
                description: item.description || ''
              };
            }
          } catch (err) {
            console.error('Error fetching product details:', err);
            // Fallback to item data if there's an error
            productDetails = {
              name: item.name || 'Product',
              price: parseFloat(item.price) || 0,
              image: item.image || '/images/product-placeholder.jpg',
              description: item.description || ''
            };
          }
        } else if (productId === 'default_product' || productId === 'unknown') {
          // Handle default/unknown products
          productDetails = {
            name: item.name || 'Product',
            price: parseFloat(item.price) || 0,
            image: item.image || '/images/product-placeholder.jpg',
            description: item.description || ''
          };
        }
        
        // Create order item with proper fallbacks
        const orderItem = {
          product: productId && productId !== 'default_product' && 
                  mongoose.Types.ObjectId.isValid(productId) ? 
                  productId : null,
          productId: productId || 'unknown',
          name: productDetails.name || item.name || 'Product',
          price: productDetails.price || parseFloat(item.price) || 0,
          quantity: parseInt(item.quantity) || 1,
          image: productDetails.image || item.image || '/images/product-placeholder.jpg',
          description: productDetails.description || item.description || ''
        };
        
        orderItems.push(orderItem);
      } catch (itemError) {
        console.error('Error processing cart item:', itemError);
        // Skip this item but continue with others
      }
    }
    // Generate a unique order number
    const orderNumber = `ORD-${Date.now()}`;
    
    // Create new order
    const newOrder = new Order({
      orderNumber,
      userId,
      userEmail: finalUserEmail,
      userName: finalUserName,
      items: orderItems,
      totalAmount,
      shippingAddress: shippingAddress || {},
      paymentMethod: paymentMethod || 'khalti',
      paymentId: paymentId || `payment_${Date.now()}`,
      status: 'processing',
      paymentStatus: 'completed'
    });
    
    const savedOrder = await newOrder.save();
    console.log('Order created successfully:', savedOrder._id);
    
    // Return success response with order ID
    return {
      success: true,
      orderId: savedOrder._id,
      orderNumber: savedOrder.orderNumber
    };
  } catch (error) {
    console.error('Error creating order from payment:', error);
    // Return error response
    return {
      success: false,
      message: error.message || 'Failed to create order'
    };
  }
};
