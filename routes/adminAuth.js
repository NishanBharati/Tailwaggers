const express = require('express');
const router = express.Router();

/**
 * Route to establish a server-side admin session
 * This is called when an admin logs in through the admin panel
 */
router.post('/establish-session', (req, res) => {
  try {
    const { adminSession } = req.body;
    
    if (!adminSession || !adminSession.email || !adminSession.role) {
      return res.status(400).json({ 
        success: false, 
        message: 'Invalid admin session data' 
      });
    }
    
    // Set the admin session in the server-side session
    req.session.adminLoggedIn = true;
    req.session.adminUser = {
      id: adminSession.id || 'admin_' + Date.now(),
      email: adminSession.email,
      name: adminSession.name || 'Admin User',
      role: adminSession.role
    };
    
    // Save the session
    req.session.save(err => {
      if (err) {
        console.error('Error saving admin session:', err);
        return res.status(500).json({ 
          success: false, 
          message: 'Error establishing admin session' 
        });
      }
      
      console.log('Admin session established for:', adminSession.email);
      res.json({ 
        success: true, 
        message: 'Admin session established',
        adminUser: req.session.adminUser
      });
    });
  } catch (error) {
    console.error('Error in establish-session route:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Server error establishing admin session' 
    });
  }
});

/**
 * Route to check if admin session is valid
 */
router.get('/check-session', (req, res) => {
  const isAdminLoggedIn = !!(req.session && req.session.adminLoggedIn && req.session.adminUser);
  
  res.json({
    success: true,
    isAdminLoggedIn,
    adminUser: isAdminLoggedIn ? req.session.adminUser : null
  });
});

/**
 * Route to end admin session
 */
router.post('/logout', (req, res) => {
  if (req.session) {
    // Clear only admin-specific session data
    delete req.session.adminLoggedIn;
    delete req.session.adminUser;
    
    req.session.save(err => {
      if (err) {
        console.error('Error saving session after admin logout:', err);
      }
      res.json({ success: true, message: 'Admin logged out successfully' });
    });
  } else {
    res.json({ success: true, message: 'Admin logged out successfully' });
  }
});

module.exports = router;
