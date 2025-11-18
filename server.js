const express = require('express');
const path = require('path');
const mongoose = require('mongoose');
const session = require('express-session');
const MongoStore = require('connect-mongo');
const bodyParser = require('body-parser');
const dotenv = require('dotenv');
const http = require('http');
const socketIO = require('socket.io');

// Load environment variables
dotenv.config();

// Initialize Stripe with the API key
const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);

// Create Express app
const app = express();
const server = http.createServer(app);
const io = socketIO(server);

// Global event bus for Server-Sent Events
const EventEmitter = require('events');
const eventBus = new EventEmitter();

const PORT = process.env.PORT || 3000;

// Middleware
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));

// Serve static files
app.use(express.static(path.join(__dirname, '/')));

// Configure session middleware
const sessionMiddleware = session({
  secret: process.env.SESSION_SECRET || 'tail-waggers-default-secret',
  resave: false,
  saveUninitialized: false,
  store: MongoStore.create({
    mongoUrl: process.env.MONGODB_URI || 'mongodb://localhost:27017/tailwaggers',
    collectionName: 'sessions'
  }),
  cookie: {
    maxAge: 1000 * 60 * 60 * 24 // 1 day
  }
});

app.use(sessionMiddleware);

// Share session with Socket.IO
io.use((socket, next) => {
  sessionMiddleware(socket.request, {}, next);
});

// Configure view engine (EJS)
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// Socket.IO connection handling
io.on('connection', (socket) => {
  console.log('New client connected', socket.id);
  
  // Check if user is admin and join admin room
  if (socket.request.session && 
      socket.request.session.user && 
      socket.request.session.user.role === 'admin') {
    socket.join('admin-dashboard');
    console.log('Admin joined dashboard channel');
  }
  
  socket.on('disconnect', () => {
    console.log('Client disconnected', socket.id);
  });
});

// Server-Sent Events endpoint for admin notifications
app.get('/api/admin/events', (req, res) => {
  // Check if user is admin
  if (!req.session.user || req.session.user.role !== 'admin') {
    return res.status(403).send('Forbidden');
  }
  
  // Set headers for SSE
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  
  // Send initial connection established message
  res.write(`data: ${JSON.stringify({ type: 'connection', message: 'Connection established' })}\n\n`);
  
  // Handle events from event bus
  const sendEvent = (event) => {
    res.write(`data: ${JSON.stringify(event)}\n\n`);
  };
  
  eventBus.on('admin-notification', sendEvent);
  
  // Clean up when client disconnects
  req.on('close', () => {
    eventBus.removeListener('admin-notification', sendEvent);
  });
});

// Admin polling endpoint
app.get('/api/admin/notifications', (req, res) => {
  // Check if user is admin
  if (!req.session.user || req.session.user.role !== 'admin') {
    return res.status(403).json({ error: 'Forbidden' });
  }
  
  // Get notifications from cache or database
  // For demo purposes, we'll return mock data
  const recentNotifications = global.recentNotifications || [];
  res.json({ notifications: recentNotifications });
});

// Create a global cache for recent notifications (for polling method)
global.recentNotifications = [];
const MAX_NOTIFICATIONS = 50;

// Create notification helper function that will be exported
function createNotification(type, message, data = {}) {
  const notification = {
    id: Date.now(),
    type,
    message,
    data,
    timestamp: new Date()
  };
  
  // Add to global cache for polling
  global.recentNotifications.unshift(notification);
  
  // Limit the number of notifications in memory
  if (global.recentNotifications.length > MAX_NOTIFICATIONS) {
    global.recentNotifications = global.recentNotifications.slice(0, MAX_NOTIFICATIONS);
  }
  
  // Emit via Socket.IO to all admins
  io.to('admin-dashboard').emit('admin-notification', notification);
  
  // Emit via event bus for SSE
  eventBus.emit('admin-notification', notification);
  
  return notification;
}

// Add notification helper to app object for use in routes
app.locals.notify = createNotification;

// Create the exports object before requiring route files to avoid circular dependencies
const appExports = {
  notify: createNotification,
  io: io,
  eventBus: eventBus,
  stripe: stripe
};

// Expose the exports object
module.exports = appExports;

// Import routes
const authRoutes = require('./routes/auth');
const userRoutes = require('./routes/user');
const shopRoutes = require('./routes/shop');
const apiRoutes = require('./routes/api');
const adminRoutes = require('./routes/admin');
const paymentRoutes = require('./routes/payment');
const contactRoutes = require('./routes/contact');
const orderRoutes = require('./routes/orders'); // Import the new order routes

// Import direct user API for admin panel
let directUserApi;
try {
  directUserApi = require('./direct-user-api');
  console.log('Direct user API loaded successfully');
} catch (error) {
  console.error('Error loading direct user API:', error);
  // Create a simple fallback if the file doesn't exist
  const router = express.Router();
  router.get('/check-all-users', (req, res) => {
    res.json({ success: false, message: 'Direct user API not available', users: [] });
  });
  directUserApi = router;
}

// Import email verification routes
// If routes directory doesn't exist yet, use the standalone file
try {
  const emailVerificationRoutes = require('./routes/email-verification');
  app.use('/', emailVerificationRoutes);
} catch (error) {
  console.log('Using standalone email verification file');
  const emailVerificationRoutes = require('./email-verification-server');
  app.use('/', emailVerificationRoutes);
}

// Import password reset routes
try {
  const passwordResetRoutes = require('./routes/password-reset');
  app.use('/', passwordResetRoutes);
  console.log('Password reset routes loaded successfully');
} catch (error) {
  console.error('Error loading password reset routes:', error);
}

// Import Khalti payment verification route
const paymentVerificationRoutes = require(path.join(__dirname, 'routes', 'paymentVerificationRoute.js'));
const khaltiWebRoutes = require(path.join(__dirname, 'routes', 'khaltiWebRoutes.js'));

// Import admin authentication routes
const adminAuthRoutes = require(path.join(__dirname, 'routes', 'adminAuth.js'));

// Middleware to parse JSON bodies (if not already comprehensively handled)
// Ensure one of these is present and correctly placed before your routes
if (!app._router.stack.some(layer => layer.handle.name === 'jsonParser')) {
  app.use(express.json()); // or app.use(bodyParser.json()); if you prefer bodyParser explicitly
}
if (!app._router.stack.some(layer => layer.handle.name === 'urlencodedParser')) {
  app.use(express.urlencoded({ extended: true }));
}

// Use routes
app.use('/auth', authRoutes);
app.use('/user', userRoutes);
app.use('/api', paymentVerificationRoutes); // Khalti payment verification routes (for client-side widget token verification)
app.use('/api', khaltiWebRoutes); // Khalti web checkout routes (server-side initiation)
app.use('/shop', shopRoutes);
app.use('/api', apiRoutes);
app.use('/admin', adminRoutes);
app.use('/admin/auth', adminAuthRoutes); // New admin authentication routes
app.use('/payments', paymentRoutes);
app.use('/contact', contactRoutes);
app.use('/orders', orderRoutes); // Register order routes at /orders base path

// Register the direct user API routes
app.use('/', directUserApi);

// Route to serve HTML files
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

// Removed test route '/contact-test' (was serving contact-test.html)

// Handle 404
app.use((req, res) => {
  res.status(404).sendFile(path.join(__dirname, '404.html'));
});

// Connect to MongoDB and start server
mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/tailwaggers', {
  useNewUrlParser: true,
  useUnifiedTopology: true,
})
.then(() => {
  console.log('Connected to MongoDB');
  server.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
  });
})
.catch(err => {
  console.error('Failed to connect to MongoDB', err);
}); 