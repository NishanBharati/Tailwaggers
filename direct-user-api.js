const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');
const User = require('./models/User');

// Direct endpoint to get all users from the database
router.get('/check-all-users', async (req, res) => {
  try {
    console.log('Direct database check for all users requested');
    
    // Find all users in the database
    const users = await User.find({}).select('-password');
    
    console.log(`Found ${users.length} users in the database`);
    
    // Return the users as JSON
    res.json({ 
      success: true, 
      users,
      message: 'Successfully retrieved all users from database'
    });
  } catch (error) {
    console.error('Error in direct database check:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Error retrieving users from database',
      error: error.message
    });
  }
});

module.exports = router;
