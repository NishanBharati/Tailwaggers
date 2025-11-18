/**
 * Password Reset Module
 * Handles password reset functionality with 6-digit verification codes
 */

const crypto = require('crypto');
const nodemailer = require('nodemailer');

// Store reset codes with expiration times (in memory for demo)
// In production, this should be stored in a database
const resetCodes = {};

// Store pending password reset requests
const pendingResets = {};

// Code expiration time (15 minutes in milliseconds)
const CODE_EXPIRATION = 15 * 60 * 1000;

// Log active reset codes periodically (for debugging)
setInterval(() => {
  console.log('Current password reset codes:', Object.keys(resetCodes));
  console.log('Current pending password resets:', Object.keys(pendingResets));
}, 60000); // Log every minute

/**
 * Generate a 6-digit verification code for password reset
 * @param {string} email - User's email address
 * @returns {string} - 6-digit verification code
 */
function generateResetCode(email) {
  // Generate a random 6-digit code
  const code = Math.floor(100000 + Math.random() * 900000).toString();
  
  // Store code with expiration (valid for 15 minutes)
  resetCodes[email] = {
    code,
    expires: Date.now() + CODE_EXPIRATION
  };
  
  console.log(`Generated password reset code for ${email}: ${code}`);
  return code;
}

/**
 * Verify a password reset code
 * @param {string} email - User's email address
 * @param {string} code - Verification code to check
 * @returns {Object} - Result of verification
 */
function verifyResetCode(email, code) {
  console.log(`Verifying password reset code ${code} for email ${email}`);
  
  // Check if verification data exists for this email
  if (!resetCodes[email]) {
    return { verified: false, message: 'Reset code not found' };
  }
  
  const storedData = resetCodes[email];
  
  // Check if code has expired
  if (Date.now() > storedData.expires) {
    // Clean up expired code
    delete resetCodes[email];
    return { verified: false, message: 'Reset code has expired' };
  }
  
  // Check if code matches
  if (code !== storedData.code) {
    return { verified: false, message: 'Invalid reset code' };
  }
  
  // Code is valid, clean up used code
  delete resetCodes[email];
  
  return { verified: true, message: 'Reset code verified successfully' };
}

/**
 * Store pending password reset data
 * @param {string} email - User's email address
 * @param {Object} data - Password reset data
 */
function storePendingReset(email, data) {
  pendingResets[email] = data;
  console.log(`Stored pending password reset data for: ${email}`);
}

/**
 * Get pending password reset data
 * @param {string} email - User's email address
 * @returns {Object|null} - Pending password reset data or null if not found
 */
function getPendingReset(email) {
  return pendingResets[email] || null;
}

/**
 * Remove pending password reset data
 * @param {string} email - User's email address
 */
function removePendingReset(email) {
  if (pendingResets[email]) {
    delete pendingResets[email];
    console.log(`Removed pending password reset data for: ${email}`);
  }
}

/**
 * Send password reset email with verification code
 * @param {Object} user - User object with name and email
 * @param {string} code - Verification code
 * @returns {Promise<Object>} - Result of sending email
 */
async function sendResetEmail(user, code) {
  // Email configuration for different services
  const emailConfig = {
    gmail: {
      service: 'gmail',
      auth: {
        user: process.env.GMAIL_USER || 'your-email@gmail.com',
        pass: process.env.GMAIL_PASS || 'your-password'
      }
    },
    sendgrid: {
      host: 'smtp.sendgrid.net',
      port: 587,
      secure: false,
      auth: {
        user: process.env.SENDGRID_USER || 'apikey',
        pass: process.env.SENDGRID_API_KEY || 'your-sendgrid-api-key'
      }
    },
    mailgun: {
      host: 'smtp.mailgun.org',
      port: 587,
      secure: false,
      auth: {
        user: process.env.MAILGUN_USER || 'postmaster@your-domain.mailgun.org',
        pass: process.env.MAILGUN_PASS || 'your-mailgun-password'
      }
    },
    outlook: {
      host: 'smtp-mail.outlook.com',
      port: 587,
      secure: false,
      auth: {
        user: process.env.OUTLOOK_USER || 'your-email@outlook.com',
        pass: process.env.OUTLOOK_PASS || 'your-password'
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
  
  // Get the verification code
  const resetCode = code;
  
  // Reset page URL
  const resetPageUrl = `${siteUrl}/reset-code.html?email=${encodeURIComponent(user.email)}`;
  
  // From email address
  const fromEmail = process.env.EMAIL_FROM || transportConfig.auth.user;
  
  // Email content
  const mailOptions = {
    from: `"Tail Waggers Pet Shop" <${fromEmail}>`,
    to: user.email,
    subject: 'Reset Your Password',
    text: `Hello ${user.name || 'there'},\n\nWe received a request to reset your password for your Tail Waggers Pet Shop account. Please use the verification code below to reset your password:\n\nVerification Code: ${resetCode}\n\nGo to ${resetPageUrl} and enter this code to reset your password.\n\nThis code will expire in 15 minutes.\n\nIf you did not request a password reset, please ignore this email.\n\nTail Waggers Pet Shop Team`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #ddd; border-radius: 10px;">
        <div style="text-align: center; margin-bottom: 20px;">
          <h1 style="color: #5d4037;">Tail Waggers Pet Shop</h1>
        </div>
        <p>Hello <strong>${user.name || 'there'}</strong>,</p>
        <p>We received a request to reset your password for your Tail Waggers Pet Shop account. Please use the verification code below to reset your password:</p>
        <div style="text-align: center; margin: 30px 0;">
          <div style="font-size: 32px; letter-spacing: 5px; font-weight: bold; background-color: #f5f5f5; padding: 15px; border-radius: 5px; display: inline-block;">${resetCode}</div>
        </div>
        <p>Go to our password reset page and enter this code to reset your password:</p>
        <div style="text-align: center; margin: 20px 0;">
          <a href="${resetPageUrl}" style="background-color: #ff8c00; color: white; padding: 12px 24px; text-decoration: none; border-radius: 5px; font-weight: bold;">Reset Your Password</a>
        </div>
        <p>This code will expire in 15 minutes.</p>
        <p>If you did not request a password reset, please ignore this email.</p>
        <div style="margin-top: 30px; padding-top: 20px; border-top: 1px solid #eee; text-align: center; color: #777;">
          <p>Tail Waggers Pet Shop Team</p>
        </div>
      </div>
    `
  };
  
  // Log email details for debugging
  console.log('Attempting to send password reset email to:', user.email);
  console.log('Using email service:', emailService);
  console.log('From address:', fromEmail);
  console.log('Reset code:', resetCode);
  console.log('Reset page URL:', resetPageUrl);
  
  // Send email
  try {
    const info = await transporter.sendMail(mailOptions);
    console.log('Password reset email sent successfully!');
    console.log('Password reset email message ID:', info.messageId);
    console.log('Sent to:', user.email);
    
    // For test accounts, log the URL where the email can be previewed
    if (transportConfig.host === 'smtp.ethereal.email') {
      console.log('Preview URL:', nodemailer.getTestMessageUrl(info));
    }
    
    return { success: true, messageId: info.messageId };
  } catch (error) {
    console.error('Error sending password reset email:', error);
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

module.exports = {
  generateResetCode,
  verifyResetCode,
  sendResetEmail,
  storePendingReset,
  getPendingReset,
  removePendingReset
};
