const express = require('express');
const router = express.Router();
const Product = require('../models/Product');
const { isAuthenticated, isAdmin } = require('../middlewares/auth');
const User = require('../models/User');
const mongoose = require('mongoose');

/**
 * GET featured products for homepage
 */
router.get('/featured-products', async (req, res) => {
  try {
    const products = await Product.find({ isFeatured: true }).limit(6);
    res.json({ success: true, products });
  } catch (error) {
    console.error('Get featured products error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

/**
 * Admin route to delete a product
 */
router.delete('/admin/products/:id', async (req, res) => {
  try {
    const { id } = req.params;
    
    // Find and delete the product
    const result = await Product.deleteOne({ _id: id });
    
    if (result.deletedCount === 0) {
      return res.status(404).json({ success: false, message: 'Product not found' });
    }
    
    res.json({ success: true, message: 'Product deleted successfully' });
  } catch (error) {
    console.error('Delete product error:', error);
    res.status(500).json({ success: false, message: 'Server error. Please try again later.' });
  }
});

/**
 * Admin route to update a product
 */
router.put('/admin/products/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { 
      name, description, price, category, stock, 
      isFeatured, isOnSale, salePrice 
    } = req.body;
    
    // Find the product by ID
    const product = await Product.findById(id);
    
    if (!product) {
      return res.status(404).json({ success: false, message: 'Product not found' });
    }
    
    // Update the product fields
    if (name) product.name = name;
    if (description) product.description = description;
    if (price !== undefined) product.price = price;
    if (category) product.category = category;
    if (stock !== undefined) product.stock = stock;
    if (isFeatured !== undefined) product.isFeatured = isFeatured;
    if (isOnSale !== undefined) product.isOnSale = isOnSale;
    if (salePrice !== undefined) product.salePrice = salePrice;
    
    // Save the updated product
    await product.save();
    
    res.json({ success: true, message: 'Product updated successfully', product });
  } catch (error) {
    console.error('Update product error:', error);
    res.status(500).json({ success: false, message: 'Server error. Please try again later.' });
  }
});

/**
 * GET popular products
 */
router.get('/popular-products', async (req, res) => {
  try {
    const products = await Product.find().sort({ avgRating: -1 }).limit(6);
    res.json({ success: true, products });
  } catch (error) {
    console.error('Get popular products error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

/**
 * GET on sale products
 */
router.get('/sale-products', async (req, res) => {
  try {
    const products = await Product.find({ isOnSale: true }).limit(6);
    res.json({ success: true, products });
  } catch (error) {
    console.error('Get sale products error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

/**
 * POST rate and review a product (authenticated users only)
 */
router.post('/products/:id/rate', isAuthenticated, async (req, res) => {
  try {
    const { id } = req.params;
    const { rating, review } = req.body;
    
    // Validate input
    if (!rating || rating < 1 || rating > 5) {
      return res.status(400).json({ success: false, message: 'Rating must be between 1 and 5' });
    }
    
    // Find product
    const product = await Product.findById(id);
    if (!product) {
      return res.status(404).json({ success: false, message: 'Product not found' });
    }
    
    // Check if user already rated this product
    const existingRatingIndex = product.ratings.findIndex(r => r.user.toString() === req.session.user.id);
    
    if (existingRatingIndex !== -1) {
      // Update existing rating
      product.ratings[existingRatingIndex].rating = rating;
      product.ratings[existingRatingIndex].review = review || product.ratings[existingRatingIndex].review;
      product.ratings[existingRatingIndex].date = new Date();
    } else {
      // Add new rating
      product.ratings.push({
        user: req.session.user.id,
        rating,
        review: review || '',
        date: new Date()
      });
    }
    
    // Save product (this will recalculate avgRating in pre-save hook)
    await product.save();
    
    res.json({ success: true, message: 'Rating submitted successfully', avgRating: product.avgRating });
  } catch (error) {
    console.error('Rate product error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

/**
 * GET check authentication status
 */
router.get('/auth/status', (req, res) => {
  if (req.session.user) {
    return res.json({ 
      isAuthenticated: true, 
      user: {
        name: req.session.user.name,
        email: req.session.user.email,
        role: req.session.user.role,
        profileImage: req.session.user.profileImage
      } 
    });
  }
  res.json({ isAuthenticated: false });
});

// Pet Points API endpoints
router.post('/points/add', async (req, res) => {
  try {
    if (!req.session.user) {
      return res.status(401).json({ success: false, message: 'Unauthorized' });
    }

    const { points, reason } = req.body;
    
    if (!points || isNaN(points)) {
      return res.status(400).json({ success: false, message: 'Valid points value required' });
    }

    // Get user from database to ensure we have the latest data
    const user = await User.findById(req.session.user.id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    // Add points
    user.petPoints = (user.petPoints || 0) + parseInt(points);
    await user.save();

    // Update session
    req.session.user.petPoints = user.petPoints;

    // Log the points activity if reason is provided
    if (reason) {
      console.log(`Points added: ${points} to user ${user.email} for ${reason}`);
    }

    return res.json({
      success: true,
      message: `${points} points added successfully`,
      currentPoints: user.petPoints
    });
  } catch (error) {
    console.error('Error adding points:', error);
    return res.status(500).json({ success: false, message: 'Server error' });
  }
});

// Get user's current points
router.get('/points', (req, res) => {
  if (!req.session.user) {
    return res.status(401).json({ success: false, message: 'Unauthorized' });
  }
  
  return res.json({
    success: true,
    points: req.session.user.petPoints || 0
  });
});

/**
 * POST update user profile data
 * This endpoint allows users to update their profile information
 */
router.post('/update-user', async (req, res) => {
  try {
    const { userId, name, email, phone, address } = req.body;
    
    // Validate input
    if (!userId || !mongoose.Types.ObjectId.isValid(userId)) {
      return res.status(400).json({ success: false, message: 'Valid user ID is required' });
    }
    
    // Find user
    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }
    
    // Update user fields if provided
    if (name) user.name = name;
    if (email) user.email = email;
    if (phone) user.phone = phone;
    
    // Handle address (which might be a string or an object)
    if (address) {
      if (typeof address === 'string') {
        // If address is a string, store it in the street field
        user.address = { street: address };
      } else if (typeof address === 'object') {
        // If address is an object, merge it with existing address
        user.address = { ...user.address, ...address };
      }
    }
    
    // Save user
    await user.save();
    
    // Update session if this is the current user
    if (req.session.user && req.session.user.id === userId) {
      req.session.user.name = user.name;
      req.session.user.email = user.email;
      req.session.user.phone = user.phone;
      req.session.user.address = user.address;
    }
    
    return res.json({
      success: true,
      message: 'User profile updated successfully',
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        address: user.address
      }
    });
  } catch (error) {
    console.error('Error updating user profile:', error);
    
    // Check for duplicate key error (email already exists)
    if (error.code === 11000) {
      return res.status(400).json({ 
        success: false, 
        message: 'Email address already in use by another account' 
      });
    }
    
    return res.status(500).json({ success: false, message: 'Server error' });
  }
});

/**
 * GET all users (admin only)
 */
router.get('/users', isAuthenticated, isAdmin, async (req, res) => {
  try {
    const users = await User.find({}, '-password'); // Exclude password field
    res.json({ success: true, users });
  } catch (error) {
    console.error('Get all users error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

/**
 * GET all products (accessible to all for now)
 */
router.get('/products', async (req, res) => {
  try {
    // Get all products from database
    const dbProducts = await Product.find({});
    
    // Process products to fix image paths
    const processedProducts = dbProducts.map(product => {
      const productObj = product.toObject();
      
      // Fix image paths based on product name and category
      if (productObj.images && productObj.images.length > 0) {
        // Special handling for PetEssence products
        if (productObj.name && productObj.name.includes('PetEssence')) {
          const productName = productObj.name.toLowerCase();
          
          if (productName.includes('shampoo')) {
            productObj.images = ['shoppet/shampoo.avif'];
          } else if (productName.includes('omega') || productName.includes('oil')) {
            productObj.images = ['shoppet/oil.jpg'];
          } else if (productName.includes('spray') || productName.includes('tick')) {
            productObj.images = ['shoppet/spray.webp'];
          } else if (productName.includes('dental') || productName.includes('chew')) {
            productObj.images = ['shoppet/dental.webp'];
          } else if (productName.includes('calm') || productName.includes('drop')) {
            productObj.images = ['supplement/Omega3.jpg'];
          } else if (productName.includes('coat') || productName.includes('shine')) {
            productObj.images = ['shoppet/brush.webp'];
          } else if (productName.includes('hair') || productName.includes('ball')) {
            productObj.images = ['supplement/SalmonOil.webp'];
          } else if (productName.includes('joint') || productName.includes('formula')) {
            productObj.images = ['shoppet/joint.jpg'];
          } else if (productName.includes('breath') || productName.includes('fresh')) {
            productObj.images = ['shoppet/probiotic.jpg'];
          }
        }
        // Special handling for pet categories
        else if (productObj.category) {
          const category = productObj.category.toLowerCase();
          const productName = productObj.name ? productObj.name.toLowerCase() : '';
          
          // Handle specific pet types
          if (category === 'dog') {
            if (productName.includes('labrador')) {
              productObj.images = ['petimage/LabradorRetrieverDog.jpg'];
            } else if (productName.includes('golden')) {
              productObj.images = ['petimage/GoldenRetriverDog.jpg'];
            } else if (productName.includes('pug')) {
              productObj.images = ['petimage/PugDog.jpg'];
            } else if (productName.includes('rottweiler')) {
              productObj.images = ['images/box3_image.jpg'];
            } else if (productName.includes('lhasa') || productName.includes('apso')) {
              productObj.images = ['images/box5_image.jpg'];
            } else if (productName.includes('spitz') || productName.includes('japanese')) {
              productObj.images = ['images/box8_image.jpg'];
            }
          }
          
          // Handle specific product categories
          if (category === 'food') {
            if (productName.includes('bird')) {
              productObj.images = ['shoppet/birdfood.webp'];
            } else {
              productObj.images = ['shoppet/fishfood.webp'];
            }
          } else if (category === 'toys') {
            productObj.images = ['images/toys.jpg'];
          } else if (category === 'accessories') {
            if (productName.includes('bed')) {
              productObj.images = ['shoppet/catbed.webp'];
            } else if (productName.includes('collar')) {
              productObj.images = ['images/collar.jpg'];
            }
          } else if (category === 'grooming') {
            if (productName.includes('kit')) {
              productObj.images = ['shoppet/nail.webp'];
            } else {
              productObj.images = ['shoppet/brush.webp'];
            }
          } else if (category === 'health') {
            productObj.images = ['supplement/Omega3.jpg'];
          }
        }
      }
      
      return productObj;
    });
    
    // Return the processed products
    console.log(`Returning ${processedProducts.length} products from database with fixed image paths`);
    return res.json({ success: true, products: processedProducts });
    
    // Removed fallback to hardcoded products to ensure we always use database products
    const hardcodedProducts = [
      // Pet listings
      { _id: 'pet1', name: 'Labrador Retriever', category: 'Dog', price: 1000.00, stock: 5, isFeatured: true, images: ['https://via.placeholder.com/50'] },
      { _id: 'pet2', name: 'Golden Retriever', category: 'Dog', price: 1200.00, stock: 3, isFeatured: true, images: ['https://via.placeholder.com/50'] },
      { _id: 'pet3', name: 'Pug Female', category: 'Dog', price: 800.00, stock: 2, isFeatured: true, images: ['https://via.placeholder.com/50'] },
      { _id: 'pet4', name: 'Rottweiler Female', category: 'Dog', price: 1500.00, stock: 1, isFeatured: false, images: ['https://via.placeholder.com/50'] },
      { _id: 'pet5', name: 'Lhasa Apso Female', category: 'Dog', price: 899.99, stock: 2, isFeatured: false, images: ['https://via.placeholder.com/50'] },
      { _id: 'pet6', name: 'Male Japanese Spitz', category: 'Dog', price: 999.99, stock: 1, isFeatured: false, images: ['https://via.placeholder.com/50'] },
      
      // Shop by pet products
      { _id: 'product1', name: 'Premium Dog Food', category: 'Food', price: 39.99, stock: 50, isOnSale: true, isFeatured: true, images: ['https://via.placeholder.com/50'] },
      { _id: 'product2', name: 'Interactive Cat Toys', category: 'Toys', price: 24.99, stock: 30, isFeatured: false, images: ['https://via.placeholder.com/50'] },
      { _id: 'product3', name: 'Comfort Pet Bed', category: 'Accessories', price: 49.99, stock: 20, isOnSale: true, isFeatured: true, images: ['https://via.placeholder.com/50'] },
      { _id: 'product4', name: 'Stylish Pet Collar', category: 'Accessories', price: 14.99, stock: 40, isFeatured: false, images: ['https://via.placeholder.com/50'] },
      { _id: 'product5', name: 'Pet Grooming Kit', category: 'Grooming', price: 34.99, stock: 25, isFeatured: false, images: ['https://via.placeholder.com/50'] },
      { _id: 'product6', name: 'Premium Bird Food', category: 'Food', price: 19.99, stock: 35, isFeatured: false, images: ['https://via.placeholder.com/50'] },
      
      // Pet Essence products
      { _id: 'pe_product1', name: 'PetEssence Shampoo', category: 'Grooming', price: 12.99, stock: 45, isFeatured: false, images: ['https://via.placeholder.com/50'] },
      { _id: 'pe_product2', name: 'PetEssence Omega Oil', category: 'Health', price: 19.99, stock: 30, isFeatured: true, images: ['https://via.placeholder.com/50'] },
      { _id: 'pe_product3', name: 'PetEssence Anti-Tick Spray', category: 'Health', price: 15.99, stock: 40, isFeatured: false, images: ['https://via.placeholder.com/50'] },
      { _id: 'pe_product4', name: 'PetEssence Dental Chews', category: 'Health', price: 9.99, stock: 60, isFeatured: false, images: ['https://via.placeholder.com/50'] },
      { _id: 'pe_product5', name: 'PetEssence Calming Drops', category: 'Health', price: 24.99, stock: 25, isFeatured: true, images: ['https://via.placeholder.com/50'] },
      { _id: 'pe_product6', name: 'PetEssence Coat Shine', category: 'Grooming', price: 17.99, stock: 35, isFeatured: false, images: ['https://via.placeholder.com/50'] },
      { _id: 'pe_product7', name: 'PetEssence Hairball Control', category: 'Health', price: 14.99, stock: 40, isFeatured: false, images: ['https://via.placeholder.com/50'] },
      { _id: 'pe_product8', name: 'PetEssence Joint Formula', category: 'Health', price: 29.99, stock: 20, isFeatured: true, images: ['https://via.placeholder.com/50'] },
      { _id: 'pe_product9', name: 'PetEssence Breath Freshener', category: 'Health', price: 8.99, stock: 50, isFeatured: false, images: ['https://via.placeholder.com/50'] },
      
      // Additional products
      { _id: 'fish1', name: 'Fish', category: 'Fish', price: 5.00, stock: 10, isFeatured: false, images: ['https://via.placeholder.com/50'] }
    ];
    
    res.json({ success: true, products: hardcodedProducts });
  } catch (error) {
    console.error('Get all products error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

module.exports = router; 