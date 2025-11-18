const Contact = require('../models/Contact');

/**
 * Test endpoint to verify the API is working
 */
exports.testEndpoint = async (req, res) => {
  try {
    console.log('Contact test endpoint hit!');
    
    // Return success response
    res.status(200).json({ 
      success: true, 
      message: 'Contact API is working properly!',
      timestamp: new Date()
    });
  } catch (error) {
    console.error('Test endpoint error:', error);
    res.status(500).json({ success: false, message: 'Server error in test endpoint.' });
  }
};

/**
 * Handle contact form submission
 */
exports.submitContact = async (req, res) => {
  try {
    console.log('Contact form submission received:', req.body);
    
    const { name, email, phone, subject, message, submissionId } = req.body;
    
    // Validate required fields
    if (!name || !email || !message) {
      console.log('Missing required fields:', { name, email, message });
      return res.status(400).json({ success: false, message: 'Name, email, and message are required fields' });
    }
    
    // Track submission IDs to prevent duplicates
    // Use a global variable to store recent submission IDs
    if (!global.recentSubmissionIds) {
      global.recentSubmissionIds = new Set();
    }
    
    // Check if this submission ID has been processed before
    if (submissionId && global.recentSubmissionIds.has(submissionId)) {
      console.log('Duplicate submission ID detected:', submissionId);
      return res.status(200).json({ 
        success: true, 
        message: 'Your message has been sent successfully! We will get back to you soon.',
        isDuplicate: true
      });
    }
    
    // Also check for duplicate content as a fallback
    const oneMinuteAgo = new Date(Date.now() - 60 * 1000);
    const existingMessage = await Contact.findOne({
      email: email,
      message: message,
      createdAt: { $gt: oneMinuteAgo }
    });
    
    if (existingMessage) {
      console.log('Duplicate content detected:', existingMessage._id);
      return res.status(200).json({ 
        success: true, 
        message: 'Your message has been sent successfully! We will get back to you soon.',
        isDuplicate: true
      });
    }
    
    // If we have a submission ID, add it to the set to prevent future duplicates
    if (submissionId) {
      global.recentSubmissionIds.add(submissionId);
      
      // Limit the size of the set to prevent memory leaks
      if (global.recentSubmissionIds.size > 1000) {
        // Convert to array, remove oldest entries, convert back to set
        const idsArray = Array.from(global.recentSubmissionIds);
        global.recentSubmissionIds = new Set(idsArray.slice(-500)); // Keep the most recent 500
      }
    }
    
    // Create new contact message
    const contact = new Contact({
      name,
      email,
      phone: phone || '',
      subject: subject || 'General Inquiry',
      message
    });
    
    console.log('Saving contact message:', contact);
    await contact.save();
    console.log('Contact message saved with ID:', contact._id);
    
    // Get notify function from server exports if available
    const { notify } = require('../server');
    
    // Send notification to admin panel
    if (typeof notify === 'function') {
      notify('contact', `New contact message from ${name}`, {
        contactId: contact._id,
        name: name,
        email: email,
        subject: subject || 'General Inquiry',
        preview: message.substring(0, 100) + (message.length > 100 ? '...' : ''),
        timestamp: new Date()
      });
      console.log('Admin notification sent for contact message');
    } else {
      console.warn('Notify function not available - admin notification skipped');
    }
    
    // Return success response with clear message
    res.status(201).json({ 
      success: true, 
      message: 'Your message has been sent successfully! We will get back to you soon.',
      contactId: contact._id
    });
  } catch (error) {
    console.error('Contact submission error:', error);
    res.status(500).json({ success: false, message: 'Server error. Please try again later.' });
  }
};

/**
 * Get all contact messages (admin only)
 */
exports.getAllMessages = async (req, res) => {
  try {
    console.log('=== CONTACT MESSAGES REQUEST ===');
    console.log('Session user:', req.session.user ? req.session.user.email : 'No user in session');
    console.log('Admin session:', req.session.adminLoggedIn ? 'Yes' : 'No');
    console.log('Admin user:', req.session.adminUser ? req.session.adminUser.email : 'No admin in session');
    console.log('Auth headers:', {
      authorization: req.headers.authorization ? 'Present' : 'Not present',
      'x-admin-email': req.headers['x-admin-email'] || 'Not present',
      'x-admin-role': req.headers['x-admin-role'] || 'Not present'
    });
    
    // Always fetch all messages for admin, regardless of user
    const messages = await Contact.find().sort({ createdAt: -1 });
    console.log(`Found ${messages.length} contact messages`);
    
    res.json({ success: true, messages });
  } catch (error) {
    console.error('Get all contact messages error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

/**
 * Get a specific contact message (admin only)
 */
exports.getMessage = async (req, res) => {
  try {
    const message = await Contact.findById(req.params.id);
    
    if (!message) {
      return res.status(404).json({ success: false, message: 'Message not found' });
    }
    
    // If status is new, mark as read
    if (message.status === 'new') {
      message.status = 'read';
      await message.save();
    }
    
    res.json({ success: true, message });
  } catch (error) {
    console.error('Get contact message error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

/**
 * Update message status (admin only)
 */
exports.updateMessageStatus = async (req, res) => {
  try {
    const { status } = req.body;
    
    if (!status || !['new', 'read', 'responded', 'archived'].includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid status' });
    }
    
    const message = await Contact.findById(req.params.id);
    
    if (!message) {
      return res.status(404).json({ success: false, message: 'Message not found' });
    }
    
    message.status = status;
    await message.save();
    
    res.json({ success: true, message: 'Status updated successfully' });
  } catch (error) {
    console.error('Update message status error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

/**
 * Delete a contact message (admin only)
 */
exports.deleteMessage = async (req, res) => {
  try {
    const message = await Contact.findById(req.params.id);
    
    if (!message) {
      return res.status(404).json({ success: false, message: 'Message not found' });
    }
    
    await Contact.findByIdAndDelete(req.params.id);
    
    res.json({ success: true, message: 'Message deleted successfully' });
  } catch (error) {
    console.error('Delete message error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
}; 