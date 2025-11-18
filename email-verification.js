/**
 * Email Verification Module
 * Handles token generation, email sending, and verification
 */

// Dependencies
const crypto = require('crypto');
const nodemailer = require('nodemailer');

// In-memory token storage (replace with database in production)
const verificationTokens = {};

// In-memory pending user storage (replace with database in production)
const pendingUsers = {};

// Token expiration time (24 hours in milliseconds)
const TOKEN_EXPIRATION = 24 * 60 * 60 * 1000;

// For debugging purposes - log all tokens and pending users
setInterval(() => {
  console.log('Current verification tokens:', Object.keys(verificationTokens));
  console.log('Current pending users:', Object.keys(pendingUsers));
}, 60000); // Log every minute

/**
 * Generate a 6-digit verification code for a user
 * @param {string} email - User's email address
 * @returns {string} - 6-digit verification code
 */
function generateVerificationCode(email) {
  // Generate a random 6-digit code
  const code = Math.floor(100000 + Math.random() * 900000).toString();
  
  // Store code with expiration (valid for 15 minutes)
  verificationTokens[email] = {
    code,
    expires: Date.now() + (15 * 60 * 1000) // 15 minutes in milliseconds
  };
  
  console.log(`Generated verification code for ${email}: ${code}`);
  return code;
}

/**
 * Generate a verification token for a user (legacy method, kept for backward compatibility)
 * @param {string} email - User's email address
 * @returns {string} - Verification token
 */
function generateVerificationToken(email) {
  // Call the new code generation function instead
  return generateVerificationCode(email);
}

/**
 * Send verification email to user
 * @param {Object} user - User object with name and email
 * @param {string} token - Verification token
 * @returns {Promise} - Result of email sending
 */
async function sendVerificationEmail(user, token) {
  // Configuration for email service
  // You can use environment variables to store these sensitive credentials
  const emailConfig = {
    // Gmail SMTP configuration
    gmail: {
      service: 'gmail',
      auth: {
        user: process.env.GMAIL_USER || 'your-email@gmail.com', // Your Gmail address
        pass: process.env.GMAIL_PASS || 'your-app-password' // Your Gmail app password (not your regular password)
      }
    },
    // SendGrid configuration
    sendgrid: {
      host: 'smtp.sendgrid.net',
      port: 587,
      secure: false,
      auth: {
        user: 'apikey', // SendGrid username is always 'apikey'
        pass: process.env.SENDGRID_API_KEY || 'your-sendgrid-api-key'
      }
    },
    // Mailgun configuration
    mailgun: {
      host: 'smtp.mailgun.org',
      port: 587,
      secure: false,
      auth: {
        user: process.env.MAILGUN_USER || 'postmaster@your-domain.mailgun.org',
        pass: process.env.MAILGUN_PASS || 'your-mailgun-password'
      }
    },
    // Outlook/Office365 configuration
    outlook: {
      host: 'smtp.office365.com',
      port: 587,
      secure: false,
      auth: {
        user: process.env.OUTLOOK_USER || 'your-email@outlook.com',
        pass: process.env.OUTLOOK_PASS || 'your-outlook-password'
      }
    }
  };
  
  // Select which email service to use (gmail, sendgrid, mailgun, outlook)
  const emailService = process.env.EMAIL_SERVICE || 'gmail';
  let transportConfig = emailConfig[emailService];
  
  // Fallback to test account if no valid configuration is found
  if (!transportConfig || !transportConfig.auth.user || transportConfig.auth.user.includes('your-email')) {
    console.log('No valid email configuration found. Using test account...');
    const testAccount = await nodemailer.createTestAccount();
    transportConfig = {
      host: 'smtp.ethereal.email',
      port: 587,
      secure: false,
      auth: {
        user: testAccount.user,
        pass: testAccount.pass
      }
    };
  }
  
  // Create reusable transporter
  const transporter = nodemailer.createTransport(transportConfig);
  
  // Get site URL from environment or use default
  const siteUrl = process.env.SITE_URL || 'http://localhost:3000';
  
  // Get the verification code (token is now a 6-digit code)
  const verificationCode = token;
  
  // Verification page URL
  const verificationPageUrl = `${siteUrl}/verify-code.html?email=${encodeURIComponent(user.email)}`;
  
  // From email address
  const fromEmail = process.env.EMAIL_FROM || transportConfig.auth.user;
  
  // Email content
  const mailOptions = {
    from: `"Tail Waggers Pet Shop" <${fromEmail}>`,
    to: user.email,
    subject: 'Verify Your Email Address',
    text: `Hello ${user.name},\n\nThank you for signing up with Tail Waggers Pet Shop! Please verify your email address using the verification code below:\n\nVerification Code: ${verificationCode}\n\nGo to ${verificationPageUrl} and enter this code to complete your registration.\n\nThis code will expire in 15 minutes.\n\nIf you did not sign up for an account, please ignore this email.\n\nTail Waggers Pet Shop Team`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #ddd; border-radius: 10px;">
        <div style="text-align: center; margin-bottom: 20px;">
          <h1 style="color: #5d4037;">Tail Waggers Pet Shop</h1>
        </div>
        <p>Hello <strong>${user.name}</strong>,</p>
        <p>Thank you for signing up with Tail Waggers Pet Shop! Please verify your email address using the verification code below:</p>
        <div style="text-align: center; margin: 30px 0;">
          <div style="font-size: 32px; letter-spacing: 5px; font-weight: bold; background-color: #f5f5f5; padding: 15px; border-radius: 5px; display: inline-block;">${verificationCode}</div>
        </div>
        <p>Go to our verification page and enter this code to complete your registration:</p>
        <div style="text-align: center; margin: 20px 0;">
          <a href="${verificationPageUrl}" style="background-color: #ff8c00; color: white; padding: 12px 24px; text-decoration: none; border-radius: 5px; font-weight: bold;">Enter Verification Code</a>
        </div>
        <p>This code will expire in 15 minutes.</p>
        <p>If you did not sign up for an account, please ignore this email.</p>
        <div style="margin-top: 30px; padding-top: 20px; border-top: 1px solid #eee; text-align: center; color: #777;">
          <p>Tail Waggers Pet Shop Team</p>
        </div>
      </div>
    `
  };
  
  // Log email details for debugging
  console.log('Attempting to send verification email to:', user.email);
  console.log('Using email service:', emailService);
  console.log('From address:', fromEmail);
  console.log('Verification code:', verificationCode);
  console.log('Verification page URL:', verificationPageUrl);
  
  // Send email
  try {
    const info = await transporter.sendMail(mailOptions);
    console.log('Verification email sent successfully!');
    console.log('Verification email message ID:', info.messageId);
    console.log('Sent to:', user.email);
    
    // For test accounts, log the URL where the email can be previewed
    if (transportConfig.host === 'smtp.ethereal.email') {
      console.log('Preview URL:', nodemailer.getTestMessageUrl(info));
    }
    
    return { success: true, messageId: info.messageId };
  } catch (error) {
    console.error('Error sending verification email:', error);
    console.error('Error details:', error.message);
    
    // More detailed error logging
    if (error.code) {
      console.error('Error code:', error.code);
    }
    if (error.response) {
      console.error('SMTP Response:', error.response);
    }
    
    return { success: false, error: error.message };
  }
}

/**
 * Verify a user's email with verification code
 * @param {string} email - User's email address
 * @param {string} code - Verification code to check
 * @returns {Object} - Result of verification
 */
function verifyEmailWithCode(email, code) {
  console.log(`Verifying email ${email} with code ${code}`);
  
  // Check if verification data exists for this email
  if (!verificationTokens[email]) {
    return { verified: false, message: 'Verification code not found' };
  }
  
  const storedData = verificationTokens[email];
  
  // Check if code has expired
  if (Date.now() > storedData.expires) {
    // Clean up expired code
    delete verificationTokens[email];
    return { verified: false, message: 'Verification code has expired' };
  }
  
  // Check if code matches
  if (code !== storedData.code) {
    return { verified: false, message: 'Invalid verification code' };
  }
  
  // Code is valid, clean up used code
  delete verificationTokens[email];
  
  return { verified: true, message: 'Email verified successfully' };
}

/**
 * Verify a user's email with token (legacy method, kept for backward compatibility)
 * @param {string} email - User's email address
 * @param {string} token - Verification token to check
 * @returns {Object} - Result of verification
 */
function verifyEmail(email, token) {
  // For backward compatibility, try to verify with the token as a code
  return verifyEmailWithCode(email, token);
}

/**
 * Get verification status for a user
 * @param {string} email - User's email
 * @returns {boolean} - Whether the user is verified
 */
function isEmailVerified(email) {
  // In a real implementation, this would check a database
  // For now, we'll assume a user is verified if they don't have a pending token
  return !verificationTokens[email];
}

/**
 * Store pending user data until verification
 * @param {string} email - User's email address
 * @param {Object} userData - User data to store
 */
function storePendingUser(email, userData) {
  pendingUsers[email] = userData;
  console.log(`Stored pending user data for: ${email}`);
}

/**
 * Get pending user data
 * @param {string} email - User's email address
 * @returns {Object|null} - User data or null if not found
 */
function getPendingUser(email) {
  return pendingUsers[email] || null;
}

/**
 * Remove pending user data
 * @param {string} email - User's email address
 */
function removePendingUser(email) {
  if (pendingUsers[email]) {
    delete pendingUsers[email];
    console.log(`Removed pending user data for: ${email}`);
  }
}

module.exports = {
  generateVerificationToken,
  generateVerificationCode,
  verifyEmail,
  verifyEmailWithCode,
  sendVerificationEmail,
  isEmailVerified,
  storePendingUser,
  getPendingUser,
  removePendingUser
};
