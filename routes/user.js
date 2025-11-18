const express = require('express');
const router = express.Router();
const userController = require('../controllers/userController');
const { isAuthenticated } = require('../middlewares/auth');
const multer = require('multer');
const path = require('path');

// Configure multer storage for profile images
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, 'images/profile');
  },
  filename: function (req, file, cb) {
    cb(null, `user-${req.session.user.id}-${Date.now()}${path.extname(file.originalname)}`);
  }
});

// Filter files to accept only images
const fileFilter = (req, file, cb) => {
  if (file.mimetype.startsWith('image/')) {
    cb(null, true);
  } else {
    cb(new Error('Only image files are allowed!'), false);
  }
};

const upload = multer({ 
  storage: storage,
  fileFilter: fileFilter,
  limits: {
    fileSize: 1024 * 1024 * 5 // 5MB
  }
});

// Apply authentication middleware to all routes
router.use(isAuthenticated);

// GET profile page
router.get('/profile', userController.getProfile);

// GET user data
router.get('/data', userController.getUserData);

// PUT update user profile
router.put('/profile', userController.updateProfile);

// POST update profile image
router.post('/profile/image', upload.single('image'), userController.updateProfileImage);

// PUT change password
router.put('/password', userController.changePassword);

module.exports = router; 