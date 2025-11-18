const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');
const { initializeKhaltiPayment, lookupKhaltiPayment } = require('../khaltiUtils'); // Adjusted path

// Route to initiate Khalti Web Checkout
router.post('/initiate-khalti-web-payment', async (req, res) => {
    const { amount, purchase_order_id, purchase_order_name, customer_info, cart_items, product_details } = req.body;

    // Basic validation
    if (!amount || !purchase_order_id || !purchase_order_name) {
        return res.status(400).json({
            success: false,
            message: 'Amount, purchase_order_id, and purchase_order_name are required.'
        });
    }

    // Construct payment details for Khalti according to documentation
    // Ensure your frontend's domain and the callback route are correctly configured.
    const paymentDetails = {
        return_url: `${req.protocol}://${req.get('host')}/api/khalti-callback`, // Dynamically construct return_url
        website_url: `${req.protocol}://${req.get('host')}`, // Your website's base URL
        amount: parseInt(amount), // Amount in paisa
        purchase_order_id: purchase_order_id,
        purchase_order_name: purchase_order_name,
        customer_info: customer_info || { // Optional: fallback or get from user session
            name: 'Anonymous User',
            email: 'guest@example.com',
            phone: '9800000000'
        },
        amount_breakdown: [
            {
                label: 'Product Price',
                amount: parseInt(amount)
            }
        ],
        product_details: product_details || [
            {
                identity: purchase_order_id,
                name: purchase_order_name,
                total_price: parseInt(amount),
                quantity: 1,
                unit_price: parseInt(amount)
            }
        ],
        // Include cart items in the metadata for reference
        metadata: {
            cart_items: Array.isArray(cart_items) ? cart_items : [],
            customer_info: customer_info || {}
        },
        // Add merchant-specific metadata
        merchant_name: 'Tail Waggers Pet Supplies',
        merchant_extra: `order_id:${purchase_order_id}`
    };

    // Log the payment details being sent to Khalti for debugging
    console.log('Initiating Khalti payment with details:', {
        amount: paymentDetails.amount,
        purchase_order_id: paymentDetails.purchase_order_id,
        purchase_order_name: paymentDetails.purchase_order_name,
        customer_info: {
            name: paymentDetails.customer_info.name,
            email: paymentDetails.customer_info.email,
            phone: paymentDetails.customer_info.phone || 'Not provided',
            userId: paymentDetails.customer_info.userId || 'Not provided'
        },
        product_count: paymentDetails.product_details ? paymentDetails.product_details.length : 0,
        cart_item_count: Array.isArray(cart_items) ? cart_items.length : 0
    });

    try {
        const khaltiResponse = await initializeKhaltiPayment(paymentDetails);
        // Khalti responds with pidx, payment_url, etc.
        res.json({ success: true, payment_url: khaltiResponse.payment_url, pidx: khaltiResponse.pidx });
    } catch (error) {
        console.error('Error initiating Khalti web payment:', error);
        res.status(500).json({ success: false, message: 'Failed to initiate Khalti payment.', errorDetails: error });
    }
});

// Khalti Callback Route (Return URL)
router.get('/khalti-callback', async (req, res) => {
    // Extract parameters according to Khalti documentation
    const { 
        pidx,            // Payment ID exchange
        txnId,           // Transaction ID (same as transaction_id)
        amount,          // Amount in paisa
        mobile,          // Payer's Khalti ID
        purchase_order_id, // Original purchase_order_id provided during initiation
        purchase_order_name, // Original purchase_order_name provided during initiation
        transaction_id,  // The transaction identifier at Khalti (same as txnId)
        tidx,           // Same as transaction_id
        total_amount,    // Same as amount
        status,          // Status of transaction (Completed, Pending, User canceled)
        message         // Any message from Khalti
    } = req.query;

    console.log('Khalti callback received query:', req.query);

    if (!pidx) {
        console.error('Khalti callback error: pidx is missing.');
        return res.redirect('/payment-failure.html?message=InvalidCallbackParams');
    }

    // According to docs, only treat 'Completed' as success
    // But we'll still do a lookup to verify the transaction status server-side
    if (status && status !== 'Completed') {
        console.warn(`Khalti callback status not completed: ${status}, message: ${message}`);
        // We'll still do the lookup to confirm the status
    }

    try {
        // Call Khalti's lookup API to verify the transaction status
        const lookupResponse = await lookupKhaltiPayment(pidx);
        console.log('Khalti lookup response in callback:', lookupResponse);

        // According to Khalti docs, these are the possible status values:
        // - Completed: Provide service to user
        // - Pending: Hold, do not provide service. Contact Khalti team.
        // - Refunded: Transaction refunded to user. Do not provide service.
        // - Expired: User did not make payment. Do not provide service.
        // - User canceled: User canceled payment. Do not provide service.

        if (lookupResponse.status === 'Completed') {
            // Payment is complete - now store order in database
            console.log(`Payment for pidx ${pidx} and order ${purchase_order_id} is Completed.`);
            console.log(`Transaction ID: ${lookupResponse.transaction_id}, Amount: ${lookupResponse.total_amount}`);
            
            try {
                // Get cart data from session or localStorage
                // In a real implementation, you'd retrieve this from your database
                // based on the purchase_order_id
                
                // Initialize user information variables
                let userEmail = '';
                let userName = '';
                let userId = null;
                
                // 1. First try to get from session (for logged-in users)
                if (req.session && req.session.user) {
                    console.log('Getting user info from session:', req.session.user);
                    const sessionUser = req.session.user;
                    userEmail = sessionUser.email || '';
                    userName = sessionUser.name || sessionUser.username || '';
                    userId = sessionUser.id || sessionUser._id || null;
                }
                
                // 2. If we don't have a valid user ID yet, try to extract from purchase_order_id
                if (!userId && purchase_order_id) {
                    const extractedId = purchase_order_id.split('_')[0];
                    if (extractedId && extractedId !== 'order') {
                        userId = extractedId;
                        console.log('Extracted user ID from purchase_order_id:', userId);
                    }
                }
                
                // 3. Try to get from cookies or localStorage if still no user ID
                if ((!userId || userId === 'order') && req.cookies && req.cookies.user) {
                    try {
                        const userData = JSON.parse(req.cookies.user);
                        userId = userData._id || userData.id;
                        userEmail = userData.email || userEmail;
                        userName = userData.name || userData.username || userName;
                        console.log('Using user info from cookie:', { userId, userEmail, userName });
                    } catch (cookieError) {
                        console.error('Error parsing user cookie:', cookieError);
                    }
                }
                
                // 4. If still invalid, use a timestamp-based ID
                if (!userId || userId === 'order') {
                    userId = 'user_' + Date.now();
                    console.log('Generated fallback user ID:', userId);
                }
                
                // Try to get cart items from cookies first
                let cartItems = [];
                try {
                    let cartCookie = req.cookies && req.cookies.cart ? req.cookies.cart : null;
                    
                    if (cartCookie) {
                        cartItems = JSON.parse(cartCookie);
                        console.log('Using cart items from cookies:', cartItems);
                    }
                } catch (cookieError) {
                    console.error('Error parsing cart cookie:', cookieError);
                }
                
                // If no cart items in cookies, try query params
                if (!cartItems.length) {
                    try {
                        if (req.query.cartItems) {
                            cartItems = JSON.parse(req.query.cartItems);
                            console.log('Using cart items from query params:', cartItems);
                        }
                    } catch (parseError) {
                        console.error('Error parsing cart items from query:', parseError);
                    }
                }
                
                // If no cart items in query params, try to get from session
                if ((!cartItems || !cartItems.length) && req.session && req.session.cart) {
                    cartItems = req.session.cart;
                    console.log('Using cart items from session:', cartItems);
                }
                
                // If still no cart items, try to get from body
                if ((!cartItems || !cartItems.length) && req.body && req.body.cartItems) {
                    try {
                        cartItems = typeof req.body.cartItems === 'string' ? 
                            JSON.parse(req.body.cartItems) : req.body.cartItems;
                        console.log('Using cart items from request body:', cartItems);
                    } catch (bodyError) {
                        console.error('Error parsing cart items from body:', bodyError);
                    }
                }
                
                // If still no cart items, use a default sample item for testing
                if (!cartItems || !cartItems.length) {
                    console.log('No cart items found, using default test item');
                    cartItems = [{
                        productId: 'default_product',
                        quantity: 1,
                        price: lookupResponse.total_amount / 100 // Convert from paisa to rupees
                    }];
                }
                
                // 5. Check if we have customer_info in the payment response
                if (lookupResponse.customer_info) {
                    console.log('Customer info from payment:', lookupResponse.customer_info);
                    userEmail = lookupResponse.customer_info.email || userEmail;
                    userName = lookupResponse.customer_info.name || userName;
                    if (lookupResponse.customer_info.userId) {
                        userId = lookupResponse.customer_info.userId;
                    }
                }
                
                // 2. Check the original payment request body for customer_info
                if ((!userEmail || !userName) && req.body && req.body.customer_info) {
                    console.log('Customer info from request body:', req.body.customer_info);
                    userEmail = req.body.customer_info.email || userEmail;
                    userName = req.body.customer_info.name || userName;
                    if (req.body.customer_info.userId) {
                        userId = req.body.customer_info.userId;
                    }
                }
                
                // 3. Try to get from session
                if ((!userEmail || !userName) && req.session && req.session.user) {
                    console.log('User info from session:', req.session.user);
                    userEmail = req.session.user.email || userEmail;
                    userName = req.session.user.name || req.session.user.username || userName;
                    if (req.session.user.id || req.session.user._id) {
                        userId = req.session.user.id || req.session.user._id;
                    }
                }
                
                // 4. Try to get from cookies
                if ((!userEmail || !userName) && req.cookies && req.cookies.user) {
                    try {
                        const userData = typeof req.cookies.user === 'string' ? 
                                      JSON.parse(req.cookies.user) : req.cookies.user;
                        console.log('User info from cookies:', userData);
                        userEmail = userData.email || userEmail;
                        userName = userData.name || userData.username || userName;
                        if (userData.id || userData._id) {
                            userId = userData.id || userData._id;
                        }
                    } catch (cookieError) {
                        console.error('Error parsing user cookie:', cookieError);
                    }
                }
                
                // 2. If we have a user ID but no email/name, try to look up the user
                if (userId && (!userEmail || !userName)) {
                    try {
                        const User = require('../models/User');
                        // Only try to find user if userId is a valid MongoDB ObjectId
                        if (mongoose.Types.ObjectId.isValid(userId)) {
                            const user = await User.findById(userId);
                            if (user) {
                                console.log('Found user by ID:', user);
                                userEmail = user.email || userEmail;
                                userName = user.name || user.username || userName;
                                // Update userId to ensure it's a valid ObjectId string
                                userId = user._id ? user._id.toString() : userId;
                            }
                        } else {
                            console.log('Skipping user lookup - invalid userId format:', userId);
                        }
                    } catch (userLookupError) {
                        console.error('Error looking up user by ID:', userLookupError);
                    }
                }
                
                // 3. If still no user info, try to get from the purchase_order_id (which might be a user ID)
                if ((!userEmail || !userName) && purchase_order_id) {
                    try {
                        const User = require('../models/User');
                        // Only try to find user if purchase_order_id is a valid MongoDB ObjectId
                        if (mongoose.Types.ObjectId.isValid(purchase_order_id)) {
                            const user = await User.findById(purchase_order_id);
                            if (user) {
                                console.log('Found user by purchase_order_id:', user);
                                userEmail = user.email || userEmail;
                                userName = user.name || user.username || userName;
                                if (user._id) {
                                    userId = user._id.toString();
                                }
                            }
                        } else {
                            console.log('Skipping user lookup - invalid purchase_order_id format:', purchase_order_id);
                        }
                    } catch (userLookupError) {
                        console.error('Error looking up user by purchase_order_id:', userLookupError);
                    }
                }
                
                // Log final user info for debugging
                console.log('Final user info for order:', { userId, userEmail, userName });
                
                // 4. Fallbacks for user information
                if (!userEmail) {
                    if (lookupResponse.customer_info && lookupResponse.customer_info.email) {
                        userEmail = lookupResponse.customer_info.email;
                    } else if (purchase_order_id && purchase_order_id.includes('@')) {
                        userEmail = purchase_order_id;
                    } else if (lookupResponse.metadata && lookupResponse.metadata.customer_info && lookupResponse.metadata.customer_info.email) {
                        userEmail = lookupResponse.metadata.customer_info.email;
                    } else {
                        userEmail = `guest_${Date.now()}@example.com`;
                    }
                }
                
                if (!userName) {
                    if (lookupResponse.customer_info && lookupResponse.customer_info.name) {
                        userName = lookupResponse.customer_info.name;
                    } else if (lookupResponse.metadata && lookupResponse.metadata.customer_info && lookupResponse.metadata.customer_info.name) {
                        userName = lookupResponse.metadata.customer_info.name;
                    } else {
                        userName = 'Guest User';
                    }
                }
                
                // Log the user info we're using
                console.log('Using user info for order:', { userEmail, userName, userId });
                
                // Process cart items with validation
                let processedItems = [];
                
                // First try to get cart items from metadata
                if (lookupResponse.metadata && lookupResponse.metadata.cart_items && Array.isArray(lookupResponse.metadata.cart_items)) {
                    console.log('Using cart items from payment metadata');
                    processedItems = lookupResponse.metadata.cart_items.map(item => ({
                        productId: item.id || item.productId || 'unknown',
                        name: item.name || 'Product',
                        quantity: parseInt(item.quantity) || 1,
                        price: parseFloat(item.price) || 0,
                        image: item.image || '/images/product-placeholder.jpg'
                    }));
                } 
                // Then try to get from the cartItems variable (from session)
                else if (cartItems && Array.isArray(cartItems) && cartItems.length > 0) {
                    console.log('Using cart items from session');
                    processedItems = cartItems.map(item => ({
                        productId: item.id || item.productId || 'unknown',
                        name: item.name || 'Product',
                        quantity: parseInt(item.quantity) || 1,
                        price: parseFloat(item.price) || 0,
                        image: item.image || '/images/product-placeholder.jpg'
                    }));
                } 
                // If no items found, create a default item
                if (processedItems.length === 0) {
                    console.log('No cart items found, using default item with total amount');
                    processedItems.push({
                        productId: 'default_product',
                        name: 'Order Total',
                        quantity: 1,
                        price: lookupResponse.total_amount / 100, // Convert from paisa to rupees
                        image: '/images/product-placeholder.jpg'
                    });
                }
                
                // Create order data with our new model format
                // For guest users, we'll use the generated user ID
                const orderUserId = mongoose.Types.ObjectId.isValid(userId) ? 
                    userId : 
                    userId || `guest_${Date.now()}`;
                    
                const orderData = {
                    userId: orderUserId,
                    userEmail: userEmail || `guest_${Date.now()}@example.com`,
                    userName: userName || 'Guest User',
                    cartItems: processedItems,
                    totalAmount: lookupResponse.total_amount / 100, // Convert from paisa to rupees
                    paymentMethod: 'khalti',
                    paymentId: lookupResponse.transaction_id || `khalti_${Date.now()}`,
                    shippingAddress: req.session?.shippingAddress || {}
                };
                
                console.log('Order data being sent to controller:', orderData);
                
                // Import the order controller
                const orderController = require('../controllers/orderController');
                
                // Create order in database
                const orderResult = await orderController.createOrderFromPayment(orderData);
                
                if (orderResult.success) {
                    console.log('Order created successfully:', orderResult.orderId);
                    
                    // Clear cart from session if it exists
                    if (req.session && req.session.cart) {
                        req.session.cart = [];
                        console.log('Cleared cart from session');
                    }
                    
                    // Clear cart from cookies if it exists
                    if (req.cookies && req.cookies.cart) {
                        res.clearCookie('cart');
                        console.log('Cleared cart cookie');
                    }
                    
                    // Add a flag to the redirect URL to indicate the cart should be cleared
                    // This will be used by the payment-success.html page
                    return res.redirect(`/payment-success.html?txnId=${lookupResponse.transaction_id}&orderId=${orderResult.orderId}&amount=${lookupResponse.total_amount}&clearCart=true`);
                } else {
                    console.error('Failed to create order:', orderResult.message);
                    // Redirect to success page with transaction details even if order creation failed
                    // The payment was still successful
                    return res.redirect(`/payment-success.html?txnId=${lookupResponse.transaction_id}&orderId=${purchase_order_id}&amount=${lookupResponse.total_amount}`);
                }
            } catch (orderError) {
                console.error('Error creating order after payment:', orderError);
                // Still redirect to success page since payment was successful
                // But log the error for investigation
                return res.redirect(`/payment-success.html?txnId=${lookupResponse.transaction_id}&orderId=${purchase_order_id}&amount=${lookupResponse.total_amount}&orderError=true`);
            }
        } 
        else if (lookupResponse.status === 'Pending') {
            // Payment is pending - do not fulfill order yet
            console.warn(`Payment for pidx ${pidx} is Pending. Contact Khalti team.`);
            res.redirect(`/payment-failure.html?orderId=${purchase_order_id}&status=Pending&message=PaymentPendingContactSupport`);
        }
        else if (lookupResponse.status === 'Refunded') {
            // Payment was refunded
            console.warn(`Payment for pidx ${pidx} was Refunded.`);
            res.redirect(`/payment-failure.html?orderId=${purchase_order_id}&status=Refunded&message=PaymentWasRefunded`);
        }
        else if (lookupResponse.status === 'Expired') {
            // Payment link expired
            console.warn(`Payment link for pidx ${pidx} has Expired.`);
            res.redirect(`/payment-failure.html?orderId=${purchase_order_id}&status=Expired&message=PaymentLinkExpired`);
        }
        else if (lookupResponse.status === 'User canceled') {
            // User canceled the payment
            console.warn(`Payment for pidx ${pidx} was canceled by the user.`);
            res.redirect(`/payment-failure.html?orderId=${purchase_order_id}&status=Canceled&message=PaymentCanceledByUser`);
        }
        else {
            // Unknown or other status
            console.warn(`Payment for pidx ${pidx} has unknown status: ${lookupResponse.status}`);
            res.redirect(`/payment-failure.html?orderId=${purchase_order_id}&status=${lookupResponse.status}&message=UnknownPaymentStatus`);
        }

    } catch (error) {
        console.error('Error in Khalti callback during lookup:', error);
        // Redirect to a generic failure page
        return res.redirect(`/payment-failure.html?orderId=${purchase_order_id}&message=LookupFailed`);
    }
});

module.exports = router;
