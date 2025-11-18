// Authentication middleware for protected routes

/**
 * Middleware to check if user is authenticated
 */
exports.isAuthenticated = (req, res, next) => {
  if (req.session && req.session.user) {
    return next();
  }
  
  // If AJAX request
  if (req.xhr) {
    return res.status(401).json({ success: false, message: 'Unauthorized. Please login to continue.' });
  }
  
  // Redirect to login page for normal requests
  return res.redirect('/auth/login');
};

/**
 * Middleware to check if user is an admin
 * This checks for either user session with admin role OR admin session
 */
exports.isAdmin = (req, res, next) => {
  // First check if there's an admin session (independent of user session)
  if (req.session && req.session.adminLoggedIn && req.session.adminUser) {
    console.log('Admin authenticated via admin session:', req.session.adminUser.email);
    return next();
  }
  
  // As a fallback, also check if the user session has admin role
  if (req.session && req.session.user && req.session.user.role === 'admin') {
    console.log('Admin authenticated via user session:', req.session.user.email);
    return next();
  }
  
  // For API requests, also check the Authorization header
  // This is useful for admin panel that might be using localStorage for auth
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    try {
      const token = authHeader.split(' ')[1];
      // Simple token validation - in production you'd use JWT or similar
      if (token === 'admin_access_token') {
        console.log('Admin authenticated via API token');
        return next();
      }
    } catch (error) {
      console.error('Error validating admin token:', error);
    }
  }
  
  // If AJAX request
  if (req.xhr) {
    return res.status(403).json({ success: false, message: 'Forbidden. Admin access required.' });
  }
  
  // Redirect to login page or show error for normal requests
  return res.status(403).send('Forbidden. Admin access required.');
};

/**
 * Middleware to pass user info to views
 */
exports.setLocals = (req, res, next) => {
  res.locals.user = req.session.user || null;
  res.locals.isAuthenticated = req.session.user ? true : false;
  res.locals.isAdmin = req.session.user && req.session.user.role === 'admin';
  next();
}; 