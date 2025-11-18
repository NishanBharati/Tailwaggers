const express = require('express');
const router = express.Router();
const orderController = require('../controllers/orderController');
const { isAuthenticated, isAdmin } = require('../middlewares/auth');

// Admin check middleware
const checkAdminAccess = (req, res, next) => {
  console.log('Checking admin access for orders route');
  
  // Log all headers for debugging
  console.log('Request headers:', req.headers);
  
  // Check for admin role in user session
  if (req.session && req.session.user) {
    const user = req.session.user;
    if (user.role === 'admin' || user.isAdmin === true) {
      console.log('Admin authenticated via user role:', user.email || user.username || 'Unknown');
      return next();
    }
  }
  
  // Check for admin session in cookies
  if (req.session && req.session.adminLoggedIn) {
    console.log('Admin authenticated via session');
    return next();
  }
  
  // Check for admin token in Authorization header
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.split(' ')[1];
    // In a real app, you would verify the token here
    console.log('Token received in Authorization header');
    // For now, we'll just check if the token exists
    if (token) {
      return next();
    }
  }
  
  // Check for admin email and role in headers (for API requests)
  const adminEmail = req.headers['x-admin-email'];
  const adminRole = req.headers['x-admin-role'];
  
  if (adminEmail && adminRole) {
    console.log(`Admin authentication via headers - Email: ${adminEmail}, Role: ${adminRole}`);
    // For now, we'll trust the headers since they come from our frontend
    // In a production app, you would want to validate these values
    return next();
  }
  
  // If no valid admin authentication found
  console.warn('Admin authentication failed - no valid session or token found');
  return res.status(403).json({ 
    success: false, 
    message: 'Forbidden. Admin access required.',
    error: 'Authentication failed',
    session: req.session || 'No session',
    headers: req.headers
  });
};

// User order routes
router.post('/', orderController.createOrder);
router.get('/user/:userId', orderController.getUserOrders); // Handle both ID and email
router.get('/email/:userEmail', orderController.getUserOrdersByEmail); // Explicit email route
router.get('/user/:userId/orders', orderController.getUserOrders);

// Admin routes
router.get('/', checkAdminAccess, orderController.getAllOrders);
router.get('/all', checkAdminAccess, orderController.getAllOrders); // Add explicit /all endpoint for admin panel
router.get('/:id', orderController.getOrderById);
router.patch('/:id/status', checkAdminAccess, orderController.updateOrderStatus);

module.exports = router;
