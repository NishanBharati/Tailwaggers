/**
 * Email Verification Server
 * This file integrates the email verification functionality with the main server
 */

const express = require('express');
const router = express.Router();
const dotenv = require('dotenv');
const path = require('path');

// Load environment variables
dotenv.config();

// Import the email verification module
const emailVerification = require('./email-verification');

// Route to handle email verification
router.get('/verify-email', (req, res) => {
  const { token, email } = req.query;
  
  if (!token || !email) {
    return res.redirect('/verify-email.html?error=missing-params');
  }
  
  // Verify the email with the token
  const result = emailVerification.verifyEmail(email, token);
  
  if (result.verified) {
    // Update user verification status in database
    // This would be implemented with your user model
    // For now, we'll just redirect to the success page
    return res.redirect(`/verify-email.html?success=true&email=${encodeURIComponent(email)}`);
  } else {
    return res.redirect(`/verify-email.html?error=${encodeURIComponent(result.message)}`);
  }
});

// API route to verify email with token (for AJAX requests)
router.post('/api/auth/verify-email', (req, res) => {
  const { token, email } = req.body;
  
  if (!token || !email) {
    return res.status(400).json({ verified: false, message: 'Missing token or email' });
  }
  
  // Verify the email with the token
  const result = emailVerification.verifyEmail(email, token);
  
  // If verified, update user in database
  if (result.verified) {
    // In a real implementation, you would update the user in your database
    // For example: await User.findOneAndUpdate({ email }, { emailVerified: true });
    
    // For demo purposes, we'll just return success
    return res.json({ verified: true, message: 'Email verified successfully' });
  }
  
  return res.json(result);
});

// API route to resend verification email
router.post('/api/auth/resend-verification', async (req, res) => {
  const { email } = req.body;
  
  if (!email) {
    return res.status(400).json({ success: false, message: 'Email is required' });
  }
  
  try {
    // In a real implementation, you would fetch the user from your database
    // For example: const user = await User.findOne({ email });
    
    // For demo purposes, we'll create a mock user
    const user = {
      name: email.split('@')[0],
      email: email
    };
    
    // Generate a new verification token
    const token = emailVerification.generateVerificationToken(email);
    
    // Send verification email
    const emailResult = await emailVerification.sendVerificationEmail(user, token);
    
    if (emailResult.success) {
      return res.json({ success: true, message: 'Verification email sent successfully' });
    } else {
      return res.status(500).json({ success: false, message: 'Failed to send verification email', error: emailResult.error });
    }
  } catch (error) {
    console.error('Error resending verification email:', error);
    return res.status(500).json({ success: false, message: 'An error occurred while resending verification email' });
  }
});

// Modify the signup process to include email verification
router.post('/auth/signup', async (req, res) => {
  const { name, email, password, confirmPassword, pets } = req.body;
  
  // Basic validation
  if (!name || !email || !password || !confirmPassword) {
    return res.status(400).json({ success: false, message: 'All fields are required' });
  }
  
  if (password !== confirmPassword) {
    return res.status(400).json({ success: false, message: 'Passwords do not match' });
  }
  
  try {
    // In a real implementation, you would check if the user already exists
    // and create a new user in your database
    // For example: const existingUser = await User.findOne({ email });
    
    // For demo purposes, we'll create a mock user
    const user = {
      id: Date.now(),
      name,
      email,
      role: 'user',
      emailVerified: false,
      pets: pets || [],
      createdAt: new Date().toISOString()
    };
    
    // Generate verification token
    const token = emailVerification.generateVerificationToken(email);
    
    // Send verification email
    const emailResult = await emailVerification.sendVerificationEmail(user, token);
    
    if (emailResult.success) {
      // In a real implementation, you would save the user to your database
      // For example: await new User(user).save();
      
      // Return success response
      return res.json({
        success: true,
        message: 'Account created successfully. Please check your email to verify your account.',
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          emailVerified: user.emailVerified,
          createdAt: user.createdAt
        }
      });
    } else {
      return res.status(500).json({ success: false, message: 'Failed to send verification email', error: emailResult.error });
    }
  } catch (error) {
    console.error('Error creating user:', error);
    return res.status(500).json({ success: false, message: 'An error occurred while creating your account' });
  }
});

module.exports = router;
