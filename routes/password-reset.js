/**
 * Password Reset Routes
 * Handles all routes related to password reset
 */

const express = require('express');
const router = express.Router();
const User = require('../models/User');
const bcrypt = require('bcryptjs');

// Import the password reset module
const passwordReset = require('../password-reset');

// Route to request a password reset (sends 6-digit code)
router.post('/api/auth/reset-password', async (req, res) => {
  const { email } = req.body;
  
  if (!email) {
    return res.status(400).json({ success: false, message: 'Email is required' });
  }
  
  try {
    // Check if user exists
    const user = await User.findOne({ email });
    
    if (!user) {
      // For security reasons, don't reveal that the user doesn't exist
      // Instead, pretend we sent an email
      return res.json({ success: true, message: 'If your email is registered, you will receive a password reset code.' });
    }
    
    // Generate a 6-digit reset code
    const code = passwordReset.generateResetCode(email);
    
    // Send reset email
    const emailResult = await passwordReset.sendResetEmail({ name: user.name, email }, code);
    
    if (emailResult.success) {
      return res.json({ success: true, message: 'Password reset code sent successfully' });
    } else {
      console.error('Failed to send password reset email:', emailResult.error);
      return res.status(500).json({ success: false, message: 'Failed to send password reset email. Please try again later.' });
    }
  } catch (error) {
    console.error('Error in password reset request:', error);
    return res.status(500).json({ success: false, message: 'An error occurred. Please try again later.' });
  }
});

// Route to verify reset code
router.post('/api/auth/verify-reset-code', async (req, res) => {
  const { email, code } = req.body;
  
  if (!email || !code) {
    return res.status(400).json({ verified: false, message: 'Email and verification code are required' });
  }
  
  try {
    // Verify the reset code
    const result = passwordReset.verifyResetCode(email, code);
    
    if (result.verified) {
      // Store pending reset data
      passwordReset.storePendingReset(email, { verified: true, timestamp: Date.now() });
    }
    
    return res.json(result);
  } catch (error) {
    console.error('Error verifying reset code:', error);
    return res.status(500).json({ verified: false, message: 'An error occurred. Please try again later.' });
  }
});

// Route to complete password reset
router.post('/api/auth/reset-password-complete', async (req, res) => {
  const { email, newPassword } = req.body;
  
  if (!email || !newPassword) {
    return res.status(400).json({ success: false, message: 'Email and new password are required' });
  }
  
  try {
    // Check if user is verified for password reset
    const pendingReset = passwordReset.getPendingReset(email);
    
    if (!pendingReset || !pendingReset.verified) {
      return res.status(400).json({ success: false, message: 'Password reset not authorized. Please verify your email first.' });
    }
    
    // Check if reset request is expired (15 minutes)
    const resetExpiration = 15 * 60 * 1000; // 15 minutes in milliseconds
    if (Date.now() - pendingReset.timestamp > resetExpiration) {
      passwordReset.removePendingReset(email);
      return res.status(400).json({ success: false, message: 'Password reset session has expired. Please try again.' });
    }
    
    // Find user and update password
    const user = await User.findOne({ email });
    
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }
    
    // Update user's password - the pre-save hook in User model will hash it
    user.password = newPassword;
    await user.save();
    
    console.log(`Password reset successful for user: ${email}`);
    
    // Clean up pending reset data
    passwordReset.removePendingReset(email);
    
    return res.json({ success: true, message: 'Password reset successful' });
  } catch (error) {
    console.error('Error completing password reset:', error);
    return res.status(500).json({ success: false, message: 'An error occurred. Please try again later.' });
  }
});

module.exports = router;
