const express = require('express');
const router = express.Router();
const paymentController = require('../controllers/paymentController');
const bodyParser = require('body-parser');

// Create a payment intent for a specific order
router.post('/create-payment-intent', paymentController.createPaymentIntent);

// Get payment details
router.get('/details/:paymentId', paymentController.getPaymentDetails);

// Get all payments for the current user
router.get('/user', paymentController.getUserPayments);

// Webhook endpoint for Stripe events
// Use raw bodyParser for Stripe webhooks
router.post(
  '/webhook',
  bodyParser.raw({ type: 'application/json' }),
  paymentController.handleWebhook
);

module.exports = router; 