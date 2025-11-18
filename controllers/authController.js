const User = require('../models/User');
const bcrypt = require('bcryptjs');

/**
 * Show login page
 */
exports.getLogin = (req, res) => {
  if (req.session.user) {
    return res.redirect('/');
  }
  res.sendFile('login.html', { root: './' });
};

/**
 * Handle login form submission
 */
exports.postLogin = async (req, res) => {
  try {
    const { email, password } = req.body;
    
    // Validate input
    if (!email || !password) {
      return res.status(400).json({ success: false, message: 'Email and password are required' });
    }
    
    // Find user by email
    const user = await User.findOne({ email });
    if (!user) {
      return res.status(400).json({ success: false, message: 'Invalid email or password' });
    }
    
    // Compare password
    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return res.status(400).json({ success: false, message: 'Invalid email or password' });
    }
    
    // Check if email verification is required and user is verified
    if (user.hasOwnProperty('emailVerified') && !user.emailVerified) {
      // Import email verification module to resend verification if needed
      let emailVerification;
      try {
        emailVerification = require('../email-verification');
        
        // Generate a new 6-digit verification code
        const code = emailVerification.generateVerificationCode(email);
        
        // Send verification email
        await emailVerification.sendVerificationEmail({ name: user.name, email }, code);
      } catch (emailError) {
        console.error('Error with email verification module:', emailError);
      }
      
      return res.status(403).json({ 
        success: false, 
        message: 'Please verify your email address before logging in. A new verification email has been sent.', 
        requiresVerification: true
      });
    }
    
    // Check if account status is pending
    if (user.hasOwnProperty('accountStatus') && user.accountStatus === 'pending') {
      return res.status(403).json({ 
        success: false, 
        message: 'Your account is pending activation. Please check your email and verify your account.', 
        requiresVerification: true
      });
    }
    
    // Create session
    req.session.user = {
      id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
      emailVerified: user.emailVerified,
      petPoints: user.petPoints || 0,
      profileImage: user.profileImage
    };
    
    return res.json({ success: true, message: 'Login successful', redirect: '/' });
  } catch (error) {
    console.error('Login error:', error);
    return res.status(500).json({ success: false, message: 'Server error. Please try again later.' });
  }
};

/**
 * Show signup page
 */
exports.getSignup = (req, res) => {
  if (req.session.user) {
    return res.redirect('/');
  }
  res.sendFile('signup.html', { root: './' });
};

/**
 * Handle signup form submission
 */
exports.postSignup = async (req, res) => {
  try {
    const { name, email, password, confirmPassword, pets } = req.body;
    
    // Validate input
    if (!name || !email || !password) {
      return res.status(400).json({ success: false, message: 'All fields are required' });
    }
    
    if (password !== confirmPassword) {
      return res.status(400).json({ success: false, message: 'Passwords do not match' });
    }
    
    // Check if user already exists
    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(400).json({ success: false, message: 'Email already in use' });
    }
    
    // Import email verification module
    let emailVerification;
    try {
      emailVerification = require('../email-verification');
    } catch (error) {
      console.error('Email verification module not found:', error);
      // Proceed without email verification if the module is not available
    }
    
    // Create user data object but don't save to database yet
    const userData = {
      name,
      email,
      password,
      emailVerified: false,
      accountStatus: 'pending',
      pets: pets || []
    };
    
    // Generate verification token and send email if module is available
    let verificationSent = false;
    let token = null;
    
    if (emailVerification) {
      try {
        console.log('Generating verification token for:', email);
        
        // Generate 6-digit verification code
        token = emailVerification.generateVerificationCode(email);
        
        // Store code with user data (will be saved to database after verification)
        userData.verificationCode = token;
        userData.verificationCodeExpires = new Date(Date.now() + 15 * 60 * 1000); // 15 minutes
        
        // Store the pending user data in a temporary storage
        // We'll use the email verification module's token storage for this
        emailVerification.storePendingUser(email, userData);
        
        console.log('Sending verification email to:', email);
        
        // Send verification email
        const emailResult = await emailVerification.sendVerificationEmail(
          { name, email },
          token
        );
        
        if (emailResult.success) {
          console.log('Verification email sent successfully to:', email);
          verificationSent = true;
        } else {
          console.error('Failed to send verification email:', emailResult.error);
          // Continue with signup process but inform the user about the email issue
        }
      } catch (emailError) {
        console.error('Error sending verification email:', emailError);
        console.error('Error details:', emailError.message);
        // Continue with signup process but inform the user about the email issue
      }
    } else {
      console.error('Email verification module not available');
      // If email verification is not available, create the user immediately
      const newUser = new User(userData);
      await newUser.save();
    }
    
    // Check if email verification is enabled
    if (emailVerification) {
      // Prepare response with verification details
      const response = { 
        success: true, 
        message: 'Registration successful! Please check your email to verify your account.', 
        requiresVerification: true,
        redirect: '/verification-pending.html?email=' + encodeURIComponent(email),
        verificationSent: verificationSent
      };
      
      // If verification email wasn't sent successfully, include that in the response
      if (!verificationSent) {
        response.message = 'Account created, but we encountered an issue sending the verification email. Please try again or contact support.';
        response.verificationError = true;
      }
      
      return res.json(response);
    } else {
      // If email verification is not available, user was already created above
      // Create session for the new user
      const newUser = await User.findOne({ email });
      
      if (newUser) {
        req.session.user = {
          id: newUser._id,
          name: newUser.name,
          email: newUser.email,
          role: newUser.role,
          emailVerified: true, // Since we're not using email verification
          petPoints: newUser.petPoints || 0,
          profileImage: newUser.profileImage
        };
        
        return res.json({ success: true, message: 'Registration successful', redirect: '/' });
      } else {
        return res.status(500).json({ success: false, message: 'Failed to create user account. Please try again.' });
      }
    }
  } catch (error) {
    console.error('Signup error:', error);
    return res.status(500).json({ success: false, message: 'Server error. Please try again later.' });
  }
};

/**
 * Handle user logout
 */
exports.logout = (req, res) => {
  req.session.destroy();
  res.redirect('/');
}; 