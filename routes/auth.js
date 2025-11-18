const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');
const path = require('path');
const fs = require('fs');

// Custom login page handler to serve clean login page
router.get('/login', (req, res) => {
  if (req.session.user) {
    return res.redirect('/');
  }
  
  // Serve the login page directly without any error messages
  res.sendFile('login.html', { root: './' });
});

// POST login form
router.post('/login', authController.postLogin);

// GET signup page
router.get('/signup', authController.getSignup);

// POST signup form
router.post('/signup', authController.postSignup);

// GET logout
router.get('/logout', authController.logout);

module.exports = router;