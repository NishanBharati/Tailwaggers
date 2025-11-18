/**
 * Email Verification Routes
 * Handles all routes related to email verification
 */

const express = require('express');
const router = express.Router();

// Import the email verification module
const emailVerification = require('../email-verification');

// Route to handle email verification
router.get('/verify-email', async (req, res) => {
  const { token, email } = req.query;
  
  if (!token || !email) {
    return res.redirect('/verify-email.html?error=missing-params');
  }
  
  console.log('Verifying email with token:', token, 'for email:', email);
  
  // Verify the email with the token
  const result = emailVerification.verifyEmail(email, token);
  console.log('Verification result:', result);
  
  if (result.verified) {
    try {
      // Import User model
      const User = require('../models/User');
      
      // Get the pending user data
      const pendingUserData = emailVerification.getPendingUser(email);
      console.log('Pending user data found:', pendingUserData ? 'Yes' : 'No');
      
      // Check if user already exists in database (might have been created but not verified)
      const existingUser = await User.findOne({ email });
      console.log('Existing user found:', existingUser ? 'Yes' : 'No');
      
      if (pendingUserData) {
        console.log('Creating new user from pending data for:', email);
        
        // Create the user in the database now that email is verified
        const newUser = new User({
          ...pendingUserData,
          emailVerified: true,
          accountStatus: 'active',
          // Don't include the verification token in the final user record
          verificationToken: undefined,
          verificationTokenExpires: undefined
        });
        
        await newUser.save();
        console.log('User account created after email verification:', email);
        
        // Remove the pending user data
        emailVerification.removePendingUser(email);
        
        return res.redirect(`/verify-email.html?success=true&email=${encodeURIComponent(email)}`);
      } else if (existingUser) {
        console.log('Updating existing user:', email);
        
        // Update the existing user
        existingUser.emailVerified = true;
        existingUser.accountStatus = 'active';
        if (existingUser.verificationToken) delete existingUser.verificationToken;
        if (existingUser.verificationTokenExpires) delete existingUser.verificationTokenExpires;
        
        await existingUser.save();
        console.log('User account updated after email verification:', email);
        
        return res.redirect(`/verify-email.html?success=true&email=${encodeURIComponent(email)}`);
      } else {
        console.log('No user data found for email:', email);
        
        // For demonstration purposes, create a basic user account if nothing is found
        // This is to handle the case where the verification link is clicked in a different browser
        const newBasicUser = new User({
          name: email.split('@')[0], // Use part of email as name
          email: email,
          password: Math.random().toString(36).slice(-8), // Generate a random password
          emailVerified: true,
          accountStatus: 'active'
        });
        
        await newBasicUser.save();
        console.log('Created basic user account for:', email);
        
        return res.redirect(`/verify-email.html?success=true&email=${encodeURIComponent(email)}`);
      }
    } catch (error) {
      console.error('Error creating/updating user after verification:', error);
      return res.redirect('/verify-email.html?error=server-error');
    }
  } else {
    return res.redirect(`/verify-email.html?error=${encodeURIComponent(result.message)}`);
  }
});

// API route to verify email with code (for AJAX requests)
router.post('/api/auth/verify-email', async (req, res) => {
  const { code, email } = req.body;
  
  if (!code || !email) {
    return res.status(400).json({ verified: false, message: 'Missing verification code or email' });
  }
  
  console.log(`API: Verifying email ${email} with code ${code}`);
  
  // Verify the email with the code
  const result = emailVerification.verifyEmailWithCode(email, code);
  
  if (!result.verified) {
    return res.status(400).json(result);
  }
  
  // If verified, update user in database
  try {
    // Import User model
    const User = require('../models/User');
    
    // Get the pending user data
    const pendingUserData = emailVerification.getPendingUser(email);
    console.log('Pending user data found:', pendingUserData ? 'Yes' : 'No');
    
    // Check if user already exists in database (might have been created but not verified)
    const existingUser = await User.findOne({ email });
    console.log('Existing user found:', existingUser ? 'Yes' : 'No');
    
    if (pendingUserData) {
      console.log('Creating new user from pending data for:', email);
      
      // Create the user in the database now that email is verified
      const newUser = new User({
        ...pendingUserData,
        emailVerified: true,
        accountStatus: 'active',
        // Don't include the verification token in the final user record
        verificationToken: undefined,
        verificationTokenExpires: undefined
      });
      
      await newUser.save();
      console.log('User account created after email verification:', email);
      
      // Remove the pending user data
      emailVerification.removePendingUser(email);
      
      return res.json({ 
        verified: true, 
        message: 'Email verified successfully. Your account is now active.'
      });
    } else if (existingUser) {
      console.log('Updating existing user:', email);
      
      // Update the existing user
      existingUser.emailVerified = true;
      existingUser.accountStatus = 'active';
      if (existingUser.verificationToken) delete existingUser.verificationToken;
      if (existingUser.verificationTokenExpires) delete existingUser.verificationTokenExpires;
      
      await existingUser.save();
      console.log('User account updated after email verification:', email);
      
      return res.json({ 
        verified: true, 
        message: 'Email verified successfully. Your account is now active.'
      });
    } else {
      console.log('No user data found for email:', email);
      
      // For demonstration purposes, create a basic user account if nothing is found
      // This is to handle the case where the verification code is entered in a different browser
      const newBasicUser = new User({
        name: email.split('@')[0], // Use part of email as name
        email: email,
        password: Math.random().toString(36).slice(-8), // Generate a random password
        emailVerified: true,
        accountStatus: 'active'
      });
      
      await newBasicUser.save();
      console.log('Created basic user account for:', email);
      
      return res.json({ 
        verified: true, 
        message: 'Email verified successfully. Your account is now active.'
      });
    }
  } catch (error) {
    console.error('Error creating/updating user after verification:', error);
    return res.status(500).json({ 
      verified: false, 
      message: 'Server error while activating account. Please try again later.'
    });
  }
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
    
    // Generate a new 6-digit verification code
    const code = emailVerification.generateVerificationCode(email);
    
    // Send verification email
    const emailResult = await emailVerification.sendVerificationEmail(user, code);
    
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

module.exports = router;
