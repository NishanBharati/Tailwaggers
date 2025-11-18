const express = require('express');
const router = express.Router();
const shopController = require('../controllers/shopController');
const { isAuthenticated } = require('../middlewares/auth');

// Public routes
// GET all products
router.get('/products', shopController.getAllProducts);

// GET products by category
router.get('/products/category/:category', shopController.getProductsByCategory);

// GET product by ID
router.get('/products/:id', shopController.getProductById);

// GET search products
router.get('/search', shopController.searchProducts);

// Protected routes (require authentication)
// GET user's cart
router.get('/cart', isAuthenticated, shopController.getCart);

// POST add item to cart
router.post('/cart', isAuthenticated, shopController.addToCart);

// DELETE remove item from cart
router.delete('/cart/:productId', isAuthenticated, shopController.removeFromCart);

// PUT update cart item quantity
router.put('/cart/:productId', isAuthenticated, shopController.updateCartItem);

// POST create order
router.post('/orders', isAuthenticated, shopController.createOrder);

// GET user's orders
router.get('/orders', isAuthenticated, shopController.getUserOrders);

module.exports = router; 