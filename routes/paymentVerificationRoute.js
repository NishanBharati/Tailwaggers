const express = require('express');
const axios = require('axios');
const router = express.Router();

// IMPORTANT: Store your secret key in environment variables in a real application
const KHALTI_LIVE_SECRET_KEY = process.env.KHALTI_LIVE_SECRET_KEY || '2fdb277ebbb144448fca0564e5c8c2f8'; // Your Live Secret Key

router.post('/verify-khalti-payment', async (req, res) => {
    const { token, amount } = req.body;

    if (!token || !amount) {
        return res.status(400).json({
            success: false,
            message: 'Token and amount are required for verification.'
        });
    }

    try {
        console.log(`Verifying Khalti payment with token: ${token}, amount: ${amount}`);
        const response = await axios.post(
            'https://khalti.com/api/v2/payment/verify/', // Khalti's official verification endpoint
            {
                token: token,
                amount: amount // Amount should be in paisa
            },
            {
                headers: {
                    'Authorization': `Key ${KHALTI_LIVE_SECRET_KEY}`
                }
            }
        );

        const data = response.data;
        console.log('Khalti verification API response:', data);

        // TODO: Add logic here to save transaction details to your database
        // and mark the order as paid (e.g., check data.state.name === 'Completed').

        return res.json({
            success: true,
            message: 'Payment verification successful (from Khalti API).',
            khaltiResponse: data
        });

    } catch (error) {
        console.error('Khalti verification failed:', error.response ? error.response.data : error.message);
        return res.status(error.response?.status || 500).json({
            success: false,
            message: 'Payment verification failed.',
            errorDetails: error.response?.data || { message: error.message }
        });
    }
});

module.exports = router;
