const { stripe, notify } = require('../server');
const Order = require('../models/Order');
const Payment = require('../models/Payment');
const User = require('../models/User');

// Create a payment intent with Stripe
exports.createPaymentIntent = async (req, res) => {
  try {
    const { orderId } = req.body;
    
    if (!req.session.user) {
      return res.status(401).json({ 
        success: false, 
        message: 'Authentication required' 
      });
    }
    
    // Find the order
    const order = await Order.findById(orderId);
    
    if (!order) {
      return res.status(404).json({ 
        success: false, 
        message: 'Order not found' 
      });
    }
    
    // Verify that this order belongs to the logged-in user
    if (order.user.toString() !== req.session.user._id) {
      return res.status(403).json({ 
        success: false, 
        message: 'Unauthorized access to this order' 
      });
    }
    
    // Check if payment for this order already exists
    const existingPayment = await Payment.findOne({ order: orderId });
    
    if (existingPayment && existingPayment.status === 'succeeded') {
      return res.status(400).json({ 
        success: false, 
        message: 'Payment for this order already completed' 
      });
    }
    
    // Create payment intent with Stripe
    const paymentIntent = await stripe.paymentIntents.create({
      amount: Math.round(order.totalAmount * 100), // Stripe expects amount in cents
      currency: 'usd',
      metadata: {
        order_id: orderId,
        user_id: req.session.user._id
      }
    });
    
    // Create or update payment record
    let payment;
    if (existingPayment) {
      existingPayment.amount = order.totalAmount;
      existingPayment.paymentIntentId = paymentIntent.id;
      existingPayment.status = 'pending';
      payment = await existingPayment.save();
    } else {
      payment = new Payment({
        order: orderId,
        user: req.session.user._id,
        amount: order.totalAmount,
        paymentMethod: order.paymentMethod,
        paymentIntentId: paymentIntent.id
      });
      await payment.save();
    }
    
    // Create admin notification
    notify('payment_intent_created', 'Payment initiated', {
      orderId: orderId,
      userId: req.session.user._id,
      userName: req.session.user.name,
      amount: order.totalAmount,
      paymentIntentId: paymentIntent.id
    });
    
    return res.json({
      success: true,
      clientSecret: paymentIntent.client_secret,
      paymentId: payment._id
    });
  } catch (error) {
    console.error('Error creating payment intent:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to create payment intent',
      error: error.message
    });
  }
};

// Handle Stripe webhook events
exports.handleWebhook = async (req, res) => {
  const signature = req.headers['stripe-signature'];
  
  let event;
  
  try {
    event = stripe.webhooks.constructEvent(
      req.body,
      signature,
      process.env.STRIPE_WEBHOOK_SECRET
    );
  } catch (error) {
    console.error('Webhook signature verification failed:', error.message);
    return res.status(400).send(`Webhook Error: ${error.message}`);
  }
  
  const { type } = event;
  
  switch (type) {
    case 'payment_intent.succeeded':
      await handlePaymentIntentSucceeded(event.data.object);
      break;
    case 'payment_intent.payment_failed':
      await handlePaymentIntentFailed(event.data.object);
      break;
    // Add other webhook handlers as needed
  }
  
  // Return a 200 response to acknowledge receipt of the webhook
  res.json({ received: true });
};

// Get payment details
exports.getPaymentDetails = async (req, res) => {
  try {
    const { paymentId } = req.params;
    
    if (!req.session.user) {
      return res.status(401).json({ 
        success: false, 
        message: 'Authentication required' 
      });
    }
    
    const payment = await Payment.findById(paymentId)
      .populate('order')
      .populate('user', 'name email');
    
    if (!payment) {
      return res.status(404).json({ 
        success: false, 
        message: 'Payment not found' 
      });
    }
    
    // Check if this payment belongs to the logged-in user or if user is admin
    if (payment.user._id.toString() !== req.session.user._id && 
        req.session.user.role !== 'admin') {
      return res.status(403).json({ 
        success: false, 
        message: 'Unauthorized access to this payment' 
      });
    }
    
    return res.json({
      success: true,
      payment
    });
  } catch (error) {
    console.error('Error fetching payment details:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch payment details',
      error: error.message
    });
  }
};

// Get all payments for current user
exports.getUserPayments = async (req, res) => {
  try {
    if (!req.session.user) {
      return res.status(401).json({ 
        success: false, 
        message: 'Authentication required' 
      });
    }
    
    const payments = await Payment.find({ user: req.session.user._id })
      .populate('order')
      .sort({ createdAt: -1 });
    
    return res.json({
      success: true,
      payments
    });
  } catch (error) {
    console.error('Error fetching user payments:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch user payments',
      error: error.message
    });
  }
};

// Handle successful payment
async function handlePaymentIntentSucceeded(paymentIntent) {
  try {
    const { order_id, user_id } = paymentIntent.metadata;
    
    // Update payment record
    const payment = await Payment.findOne({ paymentIntentId: paymentIntent.id });
    if (payment) {
      payment.status = 'succeeded';
      await payment.save();
    }
    
    // Update order status
    const order = await Order.findById(order_id);
    if (order) {
      order.status = 'processing';
      await order.save();
    }
    
    // Create notification
    notify('payment_succeeded', 'Payment completed successfully', {
      orderId: order_id,
      userId: user_id,
      amount: paymentIntent.amount / 100, // Convert back from cents
      paymentId: payment ? payment._id : null
    });
    
    console.log(`Payment for order ${order_id} succeeded`);
    
  } catch (error) {
    console.error('Error handling payment success webhook:', error);
  }
}

// Handle failed payment
async function handlePaymentIntentFailed(paymentIntent) {
  try {
    const { order_id, user_id } = paymentIntent.metadata;
    
    // Update payment record
    const payment = await Payment.findOne({ paymentIntentId: paymentIntent.id });
    if (payment) {
      payment.status = 'failed';
      payment.errorMessage = paymentIntent.last_payment_error?.message || 'Payment failed';
      await payment.save();
    }
    
    // Create notification
    notify('payment_failed', 'Payment failed', {
      orderId: order_id,
      userId: user_id,
      amount: paymentIntent.amount / 100, // Convert back from cents
      paymentId: payment ? payment._id : null,
      error: paymentIntent.last_payment_error?.message || 'Unknown error'
    });
    
    console.log(`Payment for order ${order_id} failed:`, paymentIntent.last_payment_error?.message);
    
  } catch (error) {
    console.error('Error handling payment failure webhook:', error);
  }
} 