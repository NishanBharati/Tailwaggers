# Tail Waggers - Pet Shop Website

A complete e-commerce platform for a pet shop, featuring user authentication, product browsing, shopping cart, checkout, and payment processing.

## Features

- User authentication (signup, login, logout)
- Product browsing by category
- Search functionality
- Shopping cart management
- Order placement and management
- Payment processing with Stripe
- Admin dashboard for managing products, orders, users, and payments
- Real-time notifications

## Technologies Used

- **Frontend**: HTML, CSS, JavaScript, Bootstrap 5
- **Backend**: Node.js, Express.js
- **Database**: MongoDB, Mongoose
- **Authentication**: Express-session, bcrypt
- **Payment Processing**: Stripe
- **Real-time Features**: Socket.io, Server-Sent Events

## Payment Integration

The application integrates with Stripe for payment processing with the following features:

- Secure credit card payments
- Payment intent creation
- Webhook handling for payment events
- Payment status tracking
- Admin tools for payment management
- Support for multiple payment methods including credit card and cash on delivery

### Payment Flow

1. User adds items to cart
2. User proceeds to checkout and enters shipping information
3. User selects payment method (credit card or cash on delivery)
4. If using credit card, user is redirected to payment page
5. Payment is processed using Stripe's secure checkout
6. On successful payment, order status is updated
7. User receives confirmation of order and payment

## Setup Instructions

### Prerequisites

- Node.js (v14 or higher)
- MongoDB (local or Atlas)

### Installation

1. Clone the repository:
   ```
   git clone <repository-url>
   cd tail-waggers
   ```

2. Install dependencies:
   ```
   npm install
   ```

3. Create a `.env` file in the root directory and add the following:
   ```
   PORT=3000
   MONGODB_URI=your_mongodb_connection_string
   SESSION_SECRET=your_session_secret
   STRIPE_SECRET_KEY=your_stripe_secret_key
   STRIPE_PUBLISHABLE_KEY=your_stripe_public_key
   STRIPE_WEBHOOK_SECRET=your_stripe_webhook_secret
   ```

4. Create necessary directories:
   ```
   mkdir -p images/profile
   ```

### Running the Application

1. Seed the database (first time only):
   ```
   node seed.js
   ```

2. Start the server:
   ```
   npm start
   ```

   For development with auto-reload:
   ```
   npm run dev
   ```

3. Access the website at: `http://localhost:3000`

### Admin Access

The seeding process creates an admin user with the following credentials:
- Email: admin@tailwaggers.com
- Password: admin123

## Project Structure

- `/models` - MongoDB models
- `/controllers` - Request handlers
- `/routes` - API routes
- `/middlewares` - Express middlewares
- `/views` - EJS templates (for admin panel)
- `/public` - Static assets (CSS, JS, images)

## API Endpoints

### Authentication
- `POST /auth/login` - User login
- `POST /auth/signup` - User registration
- `GET /auth/logout` - User logout

### User
- `GET /user/profile` - Get user profile
- `PUT /user/profile` - Update user profile
- `PUT /user/password` - Change password
- `POST /user/profile/image` - Update profile image

### Shop
- `GET /shop/products` - Get all products
- `GET /shop/products/:id` - Get single product
- `GET /shop/products/category/:category` - Get products by category
- `GET /shop/search` - Search products
- `GET /shop/cart` - Get user's cart
- `POST /shop/cart` - Add to cart
- `PUT /shop/cart/:productId` - Update cart item
- `DELETE /shop/cart/:productId` - Remove from cart
- `POST /shop/orders` - Create order
- `GET /shop/orders` - Get user's orders

## Stripe Integration Setup

1. Create a Stripe account at [stripe.com](https://stripe.com)
2. Obtain your API keys from the Stripe Dashboard
3. Update the `.env` file with your Stripe API keys
4. For webhooks, use Stripe CLI for local development:
   ```
   stripe listen --forward-to localhost:3000/payments/webhook
   ```
5. For production, set up a webhook endpoint in the Stripe Dashboard pointing to your `/payments/webhook` URL

## License

MIT 