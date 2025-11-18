const axios = require('axios');

// IMPORTANT: Store your secret key in environment variables in a real application
const KHALTI_LIVE_SECRET_KEY = process.env.KHALTI_LIVE_SECRET_KEY || 'e6e14c9c07e54e899aeef386f27e0f6f';
const KHALTI_API_BASE_URL = 'https://dev.khalti.com'; // Use 'https://khalti.com' for production environment

/**
 * Initializes a Khalti payment by calling the /epayment/initiate/ API.
 * @param {object} paymentDetails - Details for the payment.
 * @param {string} paymentDetails.return_url - URL to redirect after payment attempt.
 * @param {string} paymentDetails.website_url - Your website URL.
 * @param {number} paymentDetails.amount - Amount in paisa.
 * @param {string} paymentDetails.purchase_order_id - Unique order ID.
 * @param {string} paymentDetails.purchase_order_name - Name of the order/product.
 * @param {object} [paymentDetails.customer_info] - Optional customer details.
 * @param {array} [paymentDetails.amount_breakdown] - Optional amount breakdown.
 * @param {array} [paymentDetails.product_details] - Optional product details.
 * @returns {Promise<object>} The response data from Khalti (includes pidx, payment_url).
 */
async function initializeKhaltiPayment(paymentDetails) {
    const headers = {
        'Authorization': `Key ${KHALTI_LIVE_SECRET_KEY}`,
        'Content-Type': 'application/json',
    };

    const body = JSON.stringify(paymentDetails);
    const url = `${KHALTI_API_BASE_URL}/api/v2/epayment/initiate/`;

    try {
        console.log(`Initializing Khalti payment to ${url} with order ID: ${paymentDetails.purchase_order_id}`);
        const response = await axios.post(url, body, { headers });
        console.log('Khalti initiation successful:', response.data);
        return response.data;
    } catch (error) {
        console.error('Khalti payment initialization failed. Status:', error.response?.status);
        console.error('Error details:', error.response?.data || error.message);
        throw error.response?.data || new Error('Khalti payment initialization failed');
    }
}

/**
 * Looks up a Khalti transaction status using the pidx.
 * @param {string} pidx - The payment ID eXchange from Khalti.
 * @returns {Promise<object>} The transaction details from Khalti.
 */
async function lookupKhaltiPayment(pidx) {
    const headers = {
        'Authorization': `Key ${KHALTI_LIVE_SECRET_KEY}`,
        'Content-Type': 'application/json',
    };
    const body = JSON.stringify({ pidx });
    const url = `${KHALTI_API_BASE_URL}/api/v2/epayment/lookup/`;

    try {
        console.log(`Looking up Khalti transaction with pidx: ${pidx}`);
        const response = await axios.post(url, body, { headers });
        console.log('Khalti lookup successful:', response.data);
        return response.data;
    } catch (error) {
        console.error('Khalti payment lookup failed. Status:', error.response?.status);
        console.error('Error details:', error.response?.data || error.message);
        throw error.response?.data || new Error('Khalti payment lookup failed');
    }
}

module.exports = { initializeKhaltiPayment, lookupKhaltiPayment };
