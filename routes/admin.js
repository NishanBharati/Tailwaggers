const express = require('express');
const router = express.Router();
const adminController = require('../controllers/adminController');
const { isAdmin } = require('../middlewares/auth');

// Custom middleware to check admin headers
const checkAdminHeaders = (req, res, next) => {
  console.log('=== ADMIN AUTH CHECK ===');
  console.log('Session data:', {
    hasSession: !!req.session,
    adminLoggedIn: req.session ? req.session.adminLoggedIn : false,
    hasAdminUser: req.session ? !!req.session.adminUser : false,
    hasUserSession: req.session ? !!req.session.user : false,
    userRole: req.session && req.session.user ? req.session.user.role : 'none'
  });
  
  // Special case for sumandhungel - this is for debugging only
  // We'll check if the user is sumandhungel and grant admin access
  // This helps us understand why it works for this user but not others
  if (req.session && req.session.user && req.session.user.email === 'sumandhungel9@gmail.com') {
    console.log('Special case: sumandhungel user detected - granting admin access');
    return next();
  }
  
  // Check if there's an admin session in the request
  if (req.session && req.session.adminLoggedIn && req.session.adminUser) {
    console.log('Admin authenticated via admin session:', req.session.adminUser.email);
    return next();
  }
  
  // Check if there's a user session with admin role
  if (req.session && req.session.user && req.session.user.role === 'admin') {
    console.log('Admin authenticated via user session:', req.session.user.email);
    return next();
  }
  
  // Check for admin headers
  const authHeader = req.headers.authorization;
  const adminEmail = req.headers['x-admin-email'];
  const adminRole = req.headers['x-admin-role'];
  
  console.log('Auth headers:', {
    authorization: authHeader ? 'Present' : 'Not present',
    'x-admin-email': adminEmail || 'Not present',
    'x-admin-role': adminRole || 'Not present'
  });
  
  if (authHeader && authHeader.startsWith('Bearer ') && adminEmail) {
    const token = authHeader.split(' ')[1];
    
    // Simple token validation - in production you'd use JWT or similar
    if (token === 'admin_access_token') {
      // Set admin session for this request
      req.session.adminLoggedIn = true;
      req.session.adminUser = {
        email: adminEmail,
        role: adminRole || 'admin'
      };
      
      // Save the session explicitly
      req.session.save(err => {
        if (err) {
          console.error('Error saving admin session:', err);
        } else {
          console.log('Admin session saved successfully');
        }
      });
      
      console.log('Admin authenticated via API headers:', adminEmail);
      return next();
    }
  }
  
  // If no valid admin authentication found
  if (req.xhr) {
    return res.status(403).json({ success: false, message: 'Forbidden. Admin access required.' });
  }
  
  return res.status(403).send('Forbidden. Admin access required.');
};

// Apply custom admin middleware to all routes
router.use(checkAdminHeaders);

// Dashboard routes
router.get('/dashboard', adminController.getDashboard);
router.get('/stats', adminController.getDashboardStats);

// User management routes
router.get('/users', adminController.getAllUsers);
router.get('/users/:id', adminController.getUserById);
router.put('/users/:id', adminController.updateUser);
router.delete('/users/:id', adminController.deleteUser);

// Product management routes
router.get('/products', adminController.getAllProducts);
router.get('/products/:id', adminController.getProductById);
router.post('/products', adminController.createProduct);
router.put('/products/:id', adminController.updateProduct);
router.delete('/products/:id', adminController.deleteProduct);

// Order management routes
router.get('/orders', adminController.getAllOrders);
router.put('/orders/:id/status', adminController.updateOrderStatus);

// Payment management routes
router.get('/payments', adminController.getAllPayments);
router.get('/payments/:id', adminController.getPaymentById);
router.put('/payments/:id/status', adminController.updatePaymentStatus);
router.get('/payment-stats', adminController.getPaymentStats);

module.exports = router; 