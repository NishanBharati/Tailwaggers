/**
 * Tail Waggers Pet Shop
 * Main client-side JavaScript for handling authentication, shopping cart, and UI interactions
 */

// Global state management
const AppState = {
  user: null,
  cart: [],
  wishlist: [],
  notifications: [],
  isAuthenticated: false,
  socket: null,
  
  // Initialize AppState
  init() {
    console.log('Initializing AppState...');
    
    // Load user data
    const userData = localStorage.getItem('user');
    if (userData) {
        try {
            this.user = JSON.parse(userData);
            this.isAuthenticated = true;
            console.log('User loaded from localStorage:', this.user);
            
            // Load user-specific cart data
            const userCart = localStorage.getItem(`cart_${this.user.id}`);
            if (userCart) {
                try {
                    this.cart = JSON.parse(userCart);
                    console.log('Loaded user-specific cart with', this.cart.length, 'items');
                } catch (error) {
                    console.error('Error parsing user cart:', error);
                    this.cart = [];
                }
            } else {
                this.cart = [];
                console.log('No user-specific cart found, initializing empty cart');
            }
            
            // Load user-specific wishlist
            const wishlistData = localStorage.getItem(`wishlist_${this.user.id}`);
            if (wishlistData) {
                this.wishlist = JSON.parse(wishlistData);
            } else {
                this.wishlist = [];
            }
        } catch (error) {
            console.error('Error parsing user data:', error);
            this.user = null;
            this.isAuthenticated = false;
            this.wishlist = [];
            this.cart = [];
            localStorage.removeItem('user');
        }
    } else {
        this.user = null;
        this.isAuthenticated = false;
        this.wishlist = [];
        this.cart = [];
    }
    
    // Initialize notifications
    this.initializeNotifications();
    
    // Update UI elements - Make sure this runs after user data is loaded
    this.updateAuthUI();
    this.updateWishlistDisplay();
    this.updateCartDisplay();
    
    // Setup event listeners and other initializations
    this.setupEventListeners();
    this.initializeSocket();
    this.setupStyles();
    
    console.log('AppState initialized:', {
        isAuthenticated: this.isAuthenticated,
        user: this.user ? this.user.name : 'none',
        cartItems: this.cart.length,
        wishlistItems: this.wishlist.length
    });
  },
  
  // Initialize Socket.IO connection if available
  initializeSocket() {
    if (typeof io !== 'undefined') {
      this.socket = io();
      
      // Listen for notifications from server
      this.socket.on('admin-notification', (notification) => {
        console.log('Received admin notification:', notification);
        // We could handle these specially for admin users if needed
      });
      
      // Handle connection status
      this.socket.on('connect', () => {
        console.log('Socket connected:', this.socket.id);
      });
      
      this.socket.on('disconnect', () => {
        console.log('Socket disconnected');
      });
    }
  },
  
  // Track user activity for admin dashboard
  trackActivity(activity, details = {}) {
    // Add to local activity log
    const activityData = {
      type: activity,
      details: details,
      timestamp: new Date()
    };
    
    // Send to server if socket is available
    if (this.socket && this.socket.connected) {
      this.socket.emit('user-activity', activityData);
    }
    
    // Alternative: Use fetch API for tracking if socket not available
    if (!this.socket || !this.socket.connected) {
      fetch('/api/activity/track', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(activityData)
      }).catch(err => console.error('Error tracking activity:', err));
    }
    
    return activityData;
  },
  
  // Check user authentication status
  async checkAuthStatus() {
    try {
      // First try to use local storage to get user info if already authenticated
      const storedUser = localStorage.getItem('user');
      if (storedUser) {
        this.isAuthenticated = true;
        this.user = JSON.parse(storedUser);
        
        this.updateAuthUI();
        console.log("Auth status loaded from localStorage:", this.user);
        return { isAuthenticated: true, user: this.user };
      }
      
      // If not in localStorage, try the API endpoint
      const response = await fetch('/api/auth/status');
      
      // Check if the response is ok
      if (!response.ok) {
        throw new Error(`API returned ${response.status}`);
      }
      
      const data = await response.json();
      
      if (data.isAuthenticated) {
        this.isAuthenticated = true;
        this.user = data.user;
        
        // Store user in localStorage for persistence
        localStorage.setItem('user', JSON.stringify(this.user));
        
        this.updateAuthUI();
        
        // Track user login for admin dashboard
        this.trackActivity('auth_check', { 
          userId: this.user.id,
          username: this.user.name
        });
      }
      
      return data;
    } catch (error) {
      console.error('Error checking authentication status:', error);
      
      // Fallback to localStorage in case API endpoint is unavailable
      const storedUser = localStorage.getItem('user');
      if (storedUser) {
        this.isAuthenticated = true;
        this.user = JSON.parse(storedUser);
        
        this.updateAuthUI();
        console.log("Falling back to localStorage user data:", this.user);
        return { isAuthenticated: true, user: this.user };
      }
      
      return { isAuthenticated: false };
    }
  },
  
  // Update UI based on authentication status
  updateAuthUI() {
    const authButtons = document.querySelectorAll('.auth-buttons');
    const userNav = document.querySelectorAll('.user-nav-item');
    
    if (authButtons.length > 0) {
        authButtons.forEach(authButton => {
            if (this.isAuthenticated && this.user) {
                authButton.innerHTML = `
                    <a href="cart.html" class="btn btn-outline-dark me-2 cart-btn" id="cartBtn">
                        <i class="bi bi-cart"></i> Cart <span class="badge bg-primary cart-count">0</span>
                    </a>
                    <a href="user.html" class="btn btn-outline-dark me-2" id="profileBtn">
            <i class="bi bi-person-circle"></i> ${this.user.name}
          </a>
          <a href="#" class="btn btn-danger" id="logoutBtn">
            <i class="bi bi-box-arrow-right"></i> Logout
          </a>
        `;
        
        // Add event listeners for logout
                const logoutBtn = authButton.querySelector('#logoutBtn');
                if (logoutBtn) {
                    logoutBtn.addEventListener('click', (e) => {
          e.preventDefault();
          this.logout();
        });
                }
      } else {
                authButton.innerHTML = `
          <a href="cart.html" class="btn btn-outline-dark me-2 cart-btn" id="cartBtn">
            <i class="bi bi-cart"></i> Cart <span class="badge bg-primary cart-count">0</span>
          </a>
          <a href="login.html" class="btn btn-outline-dark me-2" id="loginBtn">Login</a>
          <a href="signup.html" class="btn btn-primary" id="signupBtn">Sign-up</a>
        `;
            }
        });
    }
    
    // Update user navigation visibility
    if (userNav.length > 0) {
      userNav.forEach(item => {
        item.style.display = this.isAuthenticated ? 'block' : 'none';
      });
    }
    
    // Update cart count and make sure handlers are set up correctly
    this.updateCartDisplay();
  },
  
  // Handle user logout
  async logout() {
    try {
      console.log('Logging out...');
      // Track activity
      this.trackActivity('logout');
      // Clear local storage
      this.clearUserData();
      
      try {
        // Try to hit the logout endpoint
        await fetch('/auth/logout');
      } catch (error) {
        console.log('Error calling logout endpoint, but continuing logout');
      }
      
      // Update UI
      this.updateAuthUI();
      
      // Show notification and redirect
      this.showNotification('You have been logged out successfully', 'info');
      setTimeout(() => {
        window.location.href = 'index.html';
      }, 1500);
    } catch (error) {
      console.error('Error during logout:', error);
      // Still clear local state even if there was an error
      this.clearUserData();
      this.updateAuthUI();
      window.location.href = 'index.html';
    }
  },
  
  // Pet Points functionality
  addPetPoints: async function(points, reason) {
    try {
        console.log('Adding pet points:', points, 'Reason:', reason);
        
        if (!this.isAuthenticated || !this.user) {
            console.warn('Cannot add points - user not authenticated');
            return { success: false, message: 'User not authenticated' };
        }
        
        // Initialize pet points if not set
        if (!this.user.petPoints) {
            this.user.petPoints = 0;
        }
        
        // Add the points
        this.user.petPoints += points;
        
        // Save to localStorage
        localStorage.setItem(`petPoints_${this.user.id}`, this.user.petPoints.toString());
        localStorage.setItem('user', JSON.stringify(this.user));
        
        // Update UI
        this.updatePetPointsDisplay();
        
        // Show notification
        this.showNotification(`${points} Pet Points added: ${reason}`, 'success');
        
        console.log('Updated pet points to:', this.user.petPoints);
        
        return { 
            success: true, 
            message: `${points} points added successfully`,
            currentPoints: this.user.petPoints 
        };
    } catch (error) {
        console.error('Error in addPetPoints:', error);
        return { success: false, message: error.message };
    }
  },
  
  updatePetPointsDisplay: function() {
    console.log('Updating pet points display');
    
    // Update all elements with ID petPoints
    const petPointsElements = document.querySelectorAll('#petPoints');
    if (petPointsElements.length > 0) {
      const pointsValue = this.user && this.user.petPoints ? this.user.petPoints : '0';
      console.log('Setting pet points display to:', pointsValue);
      
      petPointsElements.forEach(element => {
        element.textContent = pointsValue;
        console.log('Updated pet points element:', element);
      });
    } else {
      console.log('No pet points elements found with ID #petPoints');
    }
    
    // Also update elements with class pet-points if they exist
    const petPointsClassElements = document.querySelectorAll('.pet-points');
    if (petPointsClassElements.length > 0) {
      const pointsValue = this.user && this.user.petPoints ? this.user.petPoints : '0';
      petPointsClassElements.forEach(element => {
        element.textContent = pointsValue;
        console.log('Updated pet points element with class:', element);
      });
    }
    
    // Force a UI refresh by triggering a small timeout
    setTimeout(() => {
      console.log('Forced UI refresh for pet points completed');
    }, 50);
  },

  addToCart: function(product, quantity = 1) {
    console.log(`Adding ${quantity} of ${product.name} to cart`, product);
    
    // Ensure product has an ID
    if (!product.id && !product.productId) {
      console.error('Product must have an id or productId property:', product);
      this.showNotification('Error adding to cart: Invalid product', 'danger');
      return this.cart;
    }
    
    // Standardize product ID
    const productId = product.id || product.productId;
    
    // Find existing item by standardized ID
    const existingItemIndex = this.cart.findIndex(
      item => {
        const itemId = item.id || item.productId;
        return itemId === productId;
      }
    );
    
    if (existingItemIndex > -1) {
      // Update quantity if item exists
      this.cart[existingItemIndex].quantity = (this.cart[existingItemIndex].quantity || 1) + quantity;
      console.log(`Updated quantity to ${this.cart[existingItemIndex].quantity}`);
    } else {
      // Standardize the product object
      const standardizedProduct = {
        id: productId,
        productId: productId, // keep both for compatibility
        name: product.name,
        price: parseFloat(product.price),
        image: product.image || 'images/placeholder.jpg',
        quantity: quantity
      };
      
      // Add new item
      this.cart.push(standardizedProduct);
      console.log('Added new item to cart:', standardizedProduct);
    }
    
    // Save to localStorage
    this.saveCart();
    
    // Update UI
    this.updateCartDisplay();
    
    return this.cart;
  },
  
  // Remove item from cart
  removeFromCart(productId) {
    const item = this.cart.find(item => item.productId === productId);
    
    if (item) {
      // Track activity before removing from cart
      this.trackActivity('remove_from_cart', {
        productId: productId,
        productName: item.name,
        quantity: item.quantity,
        price: item.price
      });
    }
    
    this.cart = this.cart.filter(item => item.productId !== productId);
    this.saveCart();
    this.updateCartDisplay();
  },
  
  // Update item quantity in cart
  updateCartItemQuantity(productId, quantity) {
    const item = this.cart.find(item => item.productId === productId);
    
    if (item) {
      if (quantity > 0) {
        // Track activity
        this.trackActivity('update_cart_quantity', {
          productId: productId,
          productName: item.name,
          oldQuantity: item.quantity,
          newQuantity: quantity,
          price: item.price
        });
        
        item.quantity = quantity;
      } else {
        return this.removeFromCart(productId);
      }
      
      this.saveCart();
      this.updateCartDisplay();
    }
  },
  
  // Save cart to localStorage
  saveCart() {
    if (this.isAuthenticated && this.user && this.user.id) {
        // Save cart to user-specific storage
        localStorage.setItem(`cart_${this.user.id}`, JSON.stringify(this.cart));
        console.log('Saved cart to user-specific storage, items:', this.cart.length);
    } else {
        // Guest cart
        localStorage.setItem('guest_cart', JSON.stringify(this.cart));
        console.log('Saved cart to guest storage, items:', this.cart.length);
    }
  },
  
  // Calculate cart totals
  getCartTotals() {
    console.log('Calculating cart totals from cart:', this.cart);
    
    // Calculate item count from quantities
    const itemCount = this.cart.reduce((total, item) => {
      const itemQuantity = parseInt(item.quantity) || 1;
      console.log(`Item ${item.name} has quantity ${itemQuantity}`);
      return total + itemQuantity;
    }, 0);
    
    // Calculate subtotal from prices and quantities
    const subtotal = this.cart.reduce((total, item) => {
      const itemPrice = parseFloat(item.price) || 0;
      const itemQuantity = parseInt(item.quantity) || 1;
      const itemTotal = itemPrice * itemQuantity;
      console.log(`Item ${item.name} total: ${itemTotal} (${itemPrice} × ${itemQuantity})`);
      return total + itemTotal;
    }, 0);
    
    console.log('Cart totals calculated:', { itemCount, subtotal });
    return { itemCount, subtotal };
  },
  
  // Update cart UI
  updateCartDisplay() {
    // Get cart totals
    const { itemCount, subtotal } = this.getCartTotals();
    
    // Update cart count in header
    console.log('Updating all cart count badges, item count:', itemCount);
    const cartCountBadges = document.querySelectorAll('.cart-count');
    cartCountBadges.forEach(badge => {
      badge.textContent = itemCount;
      console.log('Updated cart badge:', badge.id || 'unnamed badge');
    });
    
    // Update "Items in Cart" in the cart summary
    const cartCountElement = document.getElementById('cartCount');
    if (cartCountElement) {
      console.log('Updating cartCount element to:', this.cart.length);
      cartCountElement.textContent = this.cart.length;
    }
    
    // Update cart total if available
    const cartTotal = document.getElementById('cartTotal');
    if (cartTotal) {
      console.log('Updating cartTotal element to:', subtotal.toFixed(2));
      cartTotal.textContent = subtotal.toFixed(2);
    }
    
    // Update floating cart counter
    const floatingCartCount = document.querySelector('.floating-cart-count');
    if (floatingCartCount) {
      console.log('Updating floating cart count in AppState to:', itemCount);
      floatingCartCount.textContent = itemCount;
      floatingCartCount.style.display = itemCount > 0 ? 'flex' : 'none';
    }
    
    // Update cart dropdown if it exists
    this.updateCartDropdown();
    
    // Update cart button visibility
    this.updateCartButtonState();
  },
  
  // Update cart button state based on authentication
  updateCartButtonState() {
    const cartButtons = document.querySelectorAll('.cart-btn');
    
    cartButtons.forEach(btn => {
        // First remove any existing click event listeners to prevent duplicates
        const newBtn = btn.cloneNode(true);
        btn.parentNode.replaceChild(newBtn, btn);
        btn = newBtn;
        
        // Add click handler to cart button
        btn.addEventListener('click', (e) => {
            // Only prevent default if user is not authenticated
            if (!this.isAuthenticated) {
                e.preventDefault();
                this.showNotification('Please login to view your cart', 'warning');
                setTimeout(() => {
                    window.location.href = 'login.html';
                }, 1500);
            }
            // If authenticated, let the default href="cart.html" work naturally
        });
        
        // Update cart button appearance
        if (this.isAuthenticated) {
            // For logged-in users, show the actual cart count
            const cartCountBadge = btn.querySelector('.cart-count');
            if (cartCountBadge) {
                const { itemCount } = this.getCartTotals();
                cartCountBadge.textContent = itemCount;
            }
        } else {
            // For guests, don't show a number in the cart button
            const cartCountBadge = btn.querySelector('.cart-count');
            if (cartCountBadge) {
                cartCountBadge.textContent = '0';
            }
        }
    });
  },
  
  // Update cart dropdown menu
  updateCartDropdown() {
    const cartDropdown = document.getElementById('cartDropdownMenu');
    
    if (cartDropdown) {
      if (this.cart.length === 0) {
        cartDropdown.innerHTML = '<div class="p-3 text-center">Your cart is empty</div>';
        return;
      }
      
      cartDropdown.innerHTML = `
        ${this.cart.map(item => `
          <div class="dropdown-item d-flex align-items-center py-2">
            <div class="me-3" style="width: 60px; height: 60px;">
              <img src="${item.image || 'images/product-placeholder.jpg'}" class="img-fluid rounded" alt="${item.name}">
            </div>
            <div class="flex-grow-1">
              <h6 class="mb-0">${item.name}</h6>
              <div class="small text-muted">
                ${item.quantity} × $${item.price.toFixed(2)}
              </div>
            </div>
            <button class="btn btn-sm btn-outline-danger remove-cart-item" data-product-id="${item.productId}">
              <i class="bi bi-x"></i>
            </button>
          </div>
        `).join('')}
        <div class="dropdown-divider"></div>
        <div class="d-flex justify-content-between p-3">
          <span class="fw-bold">Total:</span>
          <span class="fw-bold">$${this.getCartTotals().subtotal.toFixed(2)}</span>
        </div>
        <div class="p-3">
          <a href="cart.html" class="btn btn-primary w-100">View Cart</a>
        </div>
      `;
      
      // Add event listeners to remove buttons
      document.querySelectorAll('.remove-cart-item').forEach(button => {
        button.addEventListener('click', (e) => {
          e.stopPropagation();
          const productId = button.dataset.productId;
          this.removeFromCart(productId);
        });
      });
    }
  },
  
  // Add item to wishlist
  addToWishlist(product) {
    // Check if user is logged in
    if (!this.isAuthenticated || !this.user) {
      this.showNotification('Please log in to add items to your wishlist', 'warning');
      return;
    }
    
    // Check if product is already in wishlist
    const existingProduct = this.wishlist.find(item => item.id === product.id);
    
    if (!existingProduct) {
      this.wishlist.push(product);
      // Save to user-specific wishlist
      localStorage.setItem(`wishlist_${this.user.id}`, JSON.stringify(this.wishlist));
      this.updateWishlistDisplay();
      this.showNotification(`${product.name} added to wishlist!`, 'success');
      
      // Track activity
      this.trackActivity('add_to_wishlist', {
        productId: product.id,
        productName: product.name,
        userId: this.user.id
      });
    } else {
      this.showNotification(`${product.name} is already in your wishlist!`, 'info');
    }
  },
  
  // Remove item from wishlist
  removeFromWishlist(productId) {
    // Check if user is logged in
    if (!this.isAuthenticated || !this.user) {
      this.showNotification('Please log in to manage your wishlist', 'warning');
      return;
    }
    
    console.log('Removing from wishlist. Product ID:', productId);
    
    // Store original wishlist length to verify removal
    const originalLength = this.wishlist.length;
    
    // Filter out the item with the given ID, handling multiple ID formats
    this.wishlist = this.wishlist.filter(item => {
      // Check all possible ID formats and normalize for comparison
      const itemId = item.id || item.productId;
      const itemProductId = item.productId || item.id;
      
      // Log the comparison for debugging
      console.log(`Comparing wishlist item: ${itemId} (or ${itemProductId}) with target: ${productId}`);
      
      // Try direct comparison with both properties
      if (itemId === productId || itemProductId === productId) {
        console.log('Found exact match, removing item');
        return false;
      }
      
      // Try string conversion for numeric IDs
      if (String(itemId) === String(productId) || String(itemProductId) === String(productId)) {
        console.log('Found match after string conversion, removing item');
        return false;
      }
      
      // Keep the item in the wishlist
      return true;
    });
    
    // Verify an item was actually removed
    if (originalLength === this.wishlist.length) {
      console.warn(`Warning: Failed to remove wishlist item with ID: ${productId}`);
      console.log('Current wishlist items:', this.wishlist);
    } else {
      console.log(`Successfully removed item. Wishlist reduced from ${originalLength} to ${this.wishlist.length} items`);
    }
    
    // Save updated wishlist to user-specific storage
    localStorage.setItem(`wishlist_${this.user.id}`, JSON.stringify(this.wishlist));
    
    // Update the UI
    this.updateWishlistDisplay();
  },
  
  // Update wishlist UI
  updateWishlistDisplay() {
    // Update wishlist count
    const wishlistCount = document.getElementById('wishlistCount');
    if (wishlistCount) {
      wishlistCount.textContent = this.isAuthenticated ? this.wishlist.length : '0';
    }
    
    // Update wishlist tab if it exists - use both possible IDs
    const wishlistTab = document.querySelector('#wishlistTab, #wishlist-tab');
    if (wishlistTab) {
      this.populateWishlistTab(wishlistTab);
    } else {
      console.log('Wishlist tab not found with ID #wishlistTab or #wishlist-tab');
    }
  },
  
  // Populate wishlist tab with items
  populateWishlistTab(wishlistTab) {
    console.log('Populating wishlist tab with', this.wishlist.length, 'items');
    
    // Find the wishlist container
    let wishlistContainer = wishlistTab.querySelector('.wishlist-items-container');
    if (!wishlistContainer) {
      console.error('Wishlist container not found');
      return;
    }
    
    // Get references to loading and empty state elements
    const loadingIndicator = wishlistTab.querySelector('#wishlist-loading');
    const emptyMessage = wishlistTab.querySelector('.empty-wishlist-message');
    
    // Hide loading indicator if it exists
    if (loadingIndicator) {
      loadingIndicator.style.display = 'none';
    }
    
    // Check if wishlist is empty
    if (!this.wishlist || this.wishlist.length === 0) {
      // Show empty state message
      if (emptyMessage) {
        emptyMessage.style.display = 'block';
      }
      
      // Clear any existing items
      const existingItems = wishlistContainer.querySelector('.row');
      if (existingItems) {
        existingItems.innerHTML = '';
      }
      
      return;
    }
    
    // Hide empty state if items exist
    if (emptyMessage) {
      emptyMessage.style.display = 'none';
    }
    
    // Find or create row for grid layout
    let row = wishlistContainer.querySelector('.row');
    if (!row) {
      row = document.createElement('div');
      row.className = 'row g-3';
      wishlistContainer.appendChild(row);
    } else {
      // Clear existing content
      row.innerHTML = '';
    }
    
    // Add each wishlist item
    this.wishlist.forEach(item => {
      const col = document.createElement('div');
      col.className = 'col-md-4 col-sm-6 mb-3';
      
      col.innerHTML = `
        <div class="card h-100 product-card">
          <div class="position-relative">
            <img src="${item.image || 'images/placeholder.jpg'}" class="card-img-top" alt="${item.name}" style="height: 180px; object-fit: cover;">
            <button class="btn btn-sm btn-danger position-absolute top-0 end-0 m-2 remove-wishlist-item" data-product-id="${item.id || item.productId}">
              <i class="bi bi-trash"></i>
            </button>
          </div>
          <div class="card-body d-flex flex-column">
            <h5 class="card-title">${item.name}</h5>
            <p class="card-text text-primary mb-2">Rs.${parseFloat(item.price).toFixed(2)}</p>
            <div class="mt-auto">
              <button class="btn btn-primary btn-sm add-to-cart-btn w-100" 
                data-id="${item.id || item.productId}" 
                data-name="${item.name}" 
                data-price="${item.price}" 
                data-image="${item.image || 'images/placeholder.jpg'}">
                <i class="bi bi-cart-plus"></i> Add to Cart
              </button>
            </div>
          </div>
        </div>
      `;
      
      row.appendChild(col);
    });
    
    // Add event listeners for the remove buttons
    wishlistContainer.querySelectorAll('.remove-wishlist-item').forEach(button => {
      button.addEventListener('click', (e) => {
        const productId = button.dataset.productId;
        console.log('Removing item from wishlist:', productId);
        this.removeFromWishlist(productId);
        this.showNotification('Item removed from wishlist', 'info');
      });
    });
    
    // Add event listeners for add to cart buttons
    wishlistContainer.querySelectorAll('.add-to-cart-btn').forEach(button => {
      button.addEventListener('click', (e) => {
        const productId = button.dataset.id;
        const productName = button.dataset.name;
        const productPrice = parseFloat(button.dataset.price);
        const productImage = button.dataset.image;
        
        if (productId && productName && productPrice) {
          const product = {
            id: productId,
            name: productName,
            price: productPrice,
            image: productImage || 'images/placeholder.jpg'
          };
          
          this.addToCart(product);
          this.showNotification(`Added ${productName} to cart!`, 'success');
        }
      });
    });
    
    // Also initialize the related products section buttons
    const relatedProducts = wishlistTab.querySelector('#related-products');
    if (relatedProducts) {
      // Add event listeners for "Save" buttons
      relatedProducts.querySelectorAll('.btn-outline-primary').forEach(button => {
        button.addEventListener('click', (e) => {
          const card = button.closest('.card');
          const name = card.querySelector('.card-title').textContent;
          const price = card.querySelector('.card-text').textContent.replace('$', '');
          const image = card.querySelector('img').src;
          
          const product = {
            id: 'related_' + Date.now(),
            name: name,
            price: parseFloat(price),
            image: image
          };
          
          this.addToWishlist(product);
        });
      });
      
      // Add event listeners for "Add" buttons
      relatedProducts.querySelectorAll('.btn-primary').forEach(button => {
        button.addEventListener('click', (e) => {
          const card = button.closest('.card');
          const name = card.querySelector('.card-title').textContent;
          const price = card.querySelector('.card-text').textContent.replace('$', '');
          const image = card.querySelector('img').src;
          
          const product = {
            id: 'related_' + Date.now(),
            name: name,
            price: parseFloat(price),
            image: image
          };
          
          this.addToCart(product);
          this.showNotification(`Added ${name} to cart!`, 'success');
        });
      });
    }
  },
  
  // Show notification to user
  showNotification(message, type = 'info') {
    console.log('Showing notification:', message, type);
    
    // Find or create notification area
    let notificationArea = document.getElementById('notificationArea');
    
    if (!notificationArea) {
      console.log('Creating notification area');
      notificationArea = document.createElement('div');
      notificationArea.id = 'notificationArea';
      notificationArea.className = 'position-fixed bottom-0 end-0 p-3';
      notificationArea.style.zIndex = '9999';
      document.body.appendChild(notificationArea);
    }
    
    // Create notification element
    const notificationId = 'notification-' + new Date().getTime();
    const notification = document.createElement('div');
    notification.id = notificationId;
    notification.className = `alert alert-${type} alert-dismissible fade show`;
    notification.role = 'alert';
    
    // Add notification content
    notification.innerHTML = `
      ${message}
      <button type="button" class="btn-close" data-bs-dismiss="alert" aria-label="Close"></button>
    `;
    
    // Add notification to DOM
    notificationArea.appendChild(notification);
    
    // Remove notification after 3 seconds
    setTimeout(() => {
      const notificationElement = document.getElementById(notificationId);
      if (notificationElement) {
        notificationElement.classList.remove('show');
        setTimeout(() => {
          if (notificationElement.parentNode) {
            notificationElement.parentNode.removeChild(notificationElement);
          }
        }, 300);
      }
    }, 3000);
    
    // Log notification displayed
    console.log('Notification displayed:', message);
  },
  
  // Setup global event listeners
  setupEventListeners() {
    console.log('Setting up event listeners');
    
    // Add event listeners for search input
    const searchInput = document.getElementById('searchInput');
    if (searchInput) {
      searchInput.addEventListener('input', (e) => this.handleSearch(e));
      console.log('Added event listener for search input');
    }
    
    // Add event listener for search form submission
    const searchForm = document.getElementById('searchForm');
    if (searchForm) {
      searchForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const query = document.getElementById('searchInput').value;
        this.performSearch(query);
      });
      console.log('Added event listener for search form');
    }
    
    // Add event listeners for contact form - THIS IS CRITICAL
    // Use querySelector to find all contact forms regardless of which page we're on
    const contactForms = document.querySelectorAll('#contactForm, .contact-form');
    if (contactForms.length > 0) {
      console.log(`Found ${contactForms.length} contact form(s), adding event listeners with proper binding`);
      // Ensure correct context by binding this
      contactForms.forEach(form => {
        form.addEventListener('submit', this.handleContactForm.bind(this));
      });
      console.log('Contact form listeners added with proper context binding');
    } else {
      console.log('No contact forms found in document');
    }
    
    // Add event listeners for login/signup forms
    const loginForm = document.getElementById('loginForm');
    if (loginForm) {
      loginForm.addEventListener('submit', handleLoginSubmit);
      console.log('Added event listener for login form');
    }
    
    const signupForm = document.getElementById('signupForm');
    if (signupForm) {
      signupForm.addEventListener('submit', handleSignupSubmit);
      console.log('Added event listener for signup form');
    }
    
    // Add event listeners for checkout form
    const checkoutForm = document.getElementById('checkoutForm');
    if (checkoutForm) {
      checkoutForm.addEventListener('submit', handleCheckout);
      console.log('Added event listener for checkout form');
    }
    
    // Add event listeners for cart buttons
    document.addEventListener('click', (e) => {
      // Add to cart buttons
      if (e.target.classList.contains('add-to-cart-btn') || e.target.closest('.add-to-cart-btn')) {
        const button = e.target.classList.contains('add-to-cart-btn') ? e.target : e.target.closest('.add-to-cart-btn');
        const productId = button.dataset.id;
        const productName = button.dataset.name;
        const productPrice = parseFloat(button.dataset.price);
        const productImage = button.dataset.image;
        
        if (productId && productName && productPrice) {
          const product = {
            id: productId,
            name: productName,
            price: productPrice,
            image: productImage || 'images/placeholder.jpg'
          };
          
          this.addToCart(product);
          this.showNotification(`Added ${productName} to cart!`, 'success');
        }
      }
      
      // Wishlist buttons
      if (e.target.classList.contains('add-to-wishlist-btn') || e.target.closest('.add-to-wishlist-btn')) {
        const button = e.target.classList.contains('add-to-wishlist-btn') ? e.target : e.target.closest('.add-to-wishlist-btn');
        const productId = button.dataset.id;
        const productName = button.dataset.name;
        const productPrice = parseFloat(button.dataset.price);
        const productImage = button.dataset.image;
        
        if (productId && productName && productPrice) {
          const product = {
            id: productId,
            name: productName,
            price: productPrice,
            image: productImage || 'images/placeholder.jpg'
          };
          
          this.addToWishlist(product);
          this.showNotification(`Added ${productName} to wishlist!`, 'success');
        }
      }
    });
  },
  
  // Handle search input
  handleSearch(e) {
    const query = e.target.value.trim().toLowerCase();
    const suggestionsDiv = document.getElementById('suggestions');
    
    if (!suggestionsDiv) return;
    
    if (query.length < 2) {
      suggestionsDiv.innerHTML = '';
      suggestionsDiv.style.display = 'none';
      return;
    }
    
    // Sample product list - in production this would come from an API
    const products = [
      'Comfort Pet Bed', 'Golden Retriever', 'Interactive Pet Toys', 'Labrador Retriever',
      'Lhasa Apso Female', 'Male Japanese Spitz', 'Premium Pet Food', 'Pug Female',
      'Rottweiler Female', 'Stylish Pet Collar', 'Pet Grooming Kit', 'PetEssence Shampoo', 
      'Premium Dog Food', 'Interactive Cat Toys', 'Comfort Dog Bed', 'PetEssence Dental Chews',
      'Premium Bird Food', 'Tropical Fish Food', 'Cozy Cat Bed', 'PetEssence Omega Oil'
    ];
    
    const filteredProducts = products.filter(product => 
      product.toLowerCase().includes(query)
    ).slice(0, 5);
    
    if (filteredProducts.length > 0) {
      suggestionsDiv.style.display = 'block';
      suggestionsDiv.innerHTML = filteredProducts.map((product, index) => `
        <div class="suggestion-item p-2" 
             data-index="${index}" 
             tabindex="0" 
             role="option"
             onclick="document.getElementById('searchInput').value = '${product}'; document.getElementById('searchForm').dispatchEvent(new Event('submit')); document.getElementById('suggestions').innerHTML = ''; document.getElementById('suggestions').style.display = 'none';">
          <i class="bi bi-search me-2 text-muted"></i> ${this.highlightMatch(product, query)}
        </div>
      `).join('');
      
      // Add keyboard navigation
      this.setupSuggestionKeyboardNavigation(suggestionsDiv);
    } else {
      suggestionsDiv.style.display = 'block';
      suggestionsDiv.innerHTML = '<div class="suggestion-item p-2"><i class="bi bi-exclamation-circle me-2 text-muted"></i> No matches found</div>';
    }
    
    // Close suggestions when clicking outside
    document.addEventListener('click', (e) => {
      if (e.target !== document.getElementById('searchInput') && !suggestionsDiv.contains(e.target)) {
        suggestionsDiv.innerHTML = '';
        suggestionsDiv.style.display = 'none';
      }
    });
  },
  
  // Setup keyboard navigation for search suggestions
  setupSuggestionKeyboardNavigation(suggestionsDiv) {
    const searchInput = document.getElementById('searchInput');
    if (!searchInput) return;
    
    // Handle keyboard events for the search input
    searchInput.addEventListener('keydown', (e) => {
      const items = suggestionsDiv.querySelectorAll('.suggestion-item');
      if (!items.length) return;
      
      // Get the currently focused item
      const focusedItem = document.activeElement;
      const isSuggestionFocused = focusedItem.classList && focusedItem.classList.contains('suggestion-item');
      const focusedIndex = isSuggestionFocused ? parseInt(focusedItem.dataset.index) : -1;
      
      // Handle arrow down: Focus first suggestion or next suggestion
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        if (!isSuggestionFocused) {
          items[0].focus();
        } else if (focusedIndex < items.length - 1) {
          items[focusedIndex + 1].focus();
        }
      }
      
      // Handle arrow up: Focus previous suggestion or back to search input
      else if (e.key === 'ArrowUp') {
        e.preventDefault();
        if (isSuggestionFocused) {
          if (focusedIndex > 0) {
            items[focusedIndex - 1].focus();
          } else {
            searchInput.focus();
          }
        }
      }
      
      // Handle Enter: Select current suggestion if one is focused
      else if (e.key === 'Enter' && isSuggestionFocused) {
        e.preventDefault();
        focusedItem.click();
      }
      
      // Handle Escape: Close suggestions
      else if (e.key === 'Escape') {
        suggestionsDiv.innerHTML = '';
        suggestionsDiv.style.display = 'none';
        searchInput.focus();
      }
    });
    
    // Add keyboard event listeners to each suggestion item
    const items = suggestionsDiv.querySelectorAll('.suggestion-item');
    items.forEach(item => {
      item.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          item.click();
        }
      });
    });
  },
  
  // Helper function to highlight matching text
  highlightMatch(text, query) {
    const lowerText = text.toLowerCase();
    const lowerQuery = query.toLowerCase();
    const index = lowerText.indexOf(lowerQuery);
    
    if (index === -1) return text;
    
    return text.substring(0, index) + 
           '<strong class="text-primary">' + 
           text.substring(index, index + query.length) + 
           '</strong>' + 
           text.substring(index + query.length);
  },
  
  // Perform search
  performSearch(query) {
    if (query.trim().length > 0) {
      // If we're already on the shop page, just filter the products
      if (window.location.pathname.includes('shop-by-pet.html')) {
        filterProducts(query);
        // Update URL without reloading
        const newUrl = new URL(window.location.href);
        newUrl.searchParams.set('search', query);
        window.history.pushState({}, '', newUrl);
      } 
      // If on pet-essence page or any other page, redirect to shop page
      else {
          // Redirect to shop page with search parameter
        window.location.href = `/shop-by-pet.html?search=${encodeURIComponent(query)}`;
      }
      
      // Track search activity
      this.trackActivity('search', { 
        query: query,
        page: window.location.pathname
      });
    }
  },
  
  // Handle contact form submission
  handleContactForm(e) {
    e.preventDefault();
    console.log('Contact form submission initiated');
    
    const form = e.target;
    let name, email, phone, subject, message;
    
    // Handle different form structures across the site
    if (form.querySelector('input[name="name"]')) {
      name = form.querySelector('input[name="name"]').value;
    } else if (form.querySelector('#nameInput')) {
      name = form.querySelector('#nameInput').value;
    } else if (form.querySelector('#floatingName')) {
      name = form.querySelector('#floatingName').value;
    } else if (form.querySelector('#name')) {
      name = form.querySelector('#name').value;
    }
    
    if (form.querySelector('input[name="email"]')) {
      email = form.querySelector('input[name="email"]').value;
    } else if (form.querySelector('#emailInput')) {
      email = form.querySelector('#emailInput').value;
    } else if (form.querySelector('#floatingEmail')) {
      email = form.querySelector('#floatingEmail').value;
    } else if (form.querySelector('#email')) {
      email = form.querySelector('#email').value;
    }
    
    if (form.querySelector('input[name="phone"]')) {
      phone = form.querySelector('input[name="phone"]').value;
    } else if (form.querySelector('#phoneInput')) {
      phone = form.querySelector('#phoneInput').value;
    } else if (form.querySelector('#floatingPhone')) {
      phone = form.querySelector('#floatingPhone').value;
    } else if (form.querySelector('#phone')) {
      phone = form.querySelector('#phone').value;
    }
    
    if (form.querySelector('select[name="subject"]')) {
      subject = form.querySelector('select[name="subject"]').value;
    } else if (form.querySelector('#subjectSelect')) {
      subject = form.querySelector('#subjectSelect').value;
    } else if (form.querySelector('#floatingPet')) {
      subject = form.querySelector('#floatingPet').value;
    } else if (form.querySelector('#subject')) {
      subject = form.querySelector('#subject').value;
    }
    
    if (form.querySelector('textarea[name="message"]')) {
      message = form.querySelector('textarea[name="message"]').value;
    } else if (form.querySelector('#messageInput')) {
      message = form.querySelector('#messageInput').value;
    } else if (form.querySelector('#floatingMessage')) {
      message = form.querySelector('#floatingMessage').value;
    } else if (form.querySelector('#message')) {
      message = form.querySelector('#message').value;
    }
    
    console.log('Form values extracted:', { name, email, phone, subject, message });
    
    // Validate required fields
    if (!name || !email || !message) {
      console.log('Validation failed - missing required fields');
      this.showNotification('Please fill in all required fields', 'danger');
      return;
    }
    
    // Show loading indicator
    const submitBtn = form.querySelector('button[type="submit"]');
    const originalBtnText = submitBtn ? submitBtn.innerHTML : 'Send Message';
    if (submitBtn) {
      submitBtn.innerHTML = '<i class="bi bi-hourglass-split"></i> Sending...';
      submitBtn.disabled = true;
    }
    
    // Create a status message element directly in the form if not exists
    let statusMessage = form.querySelector('.form-status-message');
    if (!statusMessage) {
      statusMessage = document.createElement('div');
      statusMessage.className = 'form-status-message alert mt-3';
      form.appendChild(statusMessage);
    }
    statusMessage.className = 'form-status-message alert alert-info mt-3';
    statusMessage.innerHTML = '<i class="bi bi-info-circle"></i> Sending your message...';
    statusMessage.style.display = 'block';
    
    const formData = {
      name,
      email,
      phone,
      subject,
      message
    };
    
    console.log('Sending data to server:', formData);
    
    // Send data to server
    fetch('/contact/submit', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(formData)
    })
    .then(response => {
      console.log('Server response status:', response.status);
      if (!response.ok) {
        throw new Error(`Server returned ${response.status}`);
      }
      return response.json();
    })
    .then(data => {
      // Restore button
      if (submitBtn) {
        submitBtn.innerHTML = originalBtnText;
        submitBtn.disabled = false;
      }
      
      console.log('Server response data:', data);
      
      if (data.success) {
        // Update status message in the form
        statusMessage.className = 'form-status-message alert alert-success mt-3';
        statusMessage.innerHTML = '<i class="bi bi-check-circle"></i> ' + data.message;
        
        // Show success notification
        this.showNotification(data.message, 'success');
        
        // Reset form after a delay
        setTimeout(() => {
          form.reset();
          
          // Don't hide the success message immediately to ensure user sees it
          setTimeout(() => {
            // Fade out the status message smoothly
            statusMessage.style.opacity = '1';
            statusMessage.style.transition = 'opacity 1s';
            statusMessage.style.opacity = '0';
            setTimeout(() => {
              statusMessage.style.display = 'none';
            }, 1000);
          }, 5000); // Keep message visible for 5 seconds
        }, 500);
        
        // Track successful contact submission
        this.trackActivity('contact_form_submission', { 
          page: window.location.pathname
        });
      } else {
        // Update status message for error
        statusMessage.className = 'form-status-message alert alert-danger mt-3';
        statusMessage.innerHTML = '<i class="bi bi-exclamation-triangle"></i> ' + (data.message || 'Error sending message. Please try again.');
        
        this.showNotification(data.message || 'Error sending message. Please try again.', 'danger');
      }
    })
    .catch(error => {
      console.error('Error submitting contact form:', error);
      if (submitBtn) {
        submitBtn.innerHTML = originalBtnText;
        submitBtn.disabled = false;
      }
      
      // Update status message for network error
      statusMessage.className = 'form-status-message alert alert-danger mt-3';
      statusMessage.innerHTML = '<i class="bi bi-wifi-off"></i> Network error. Please try again later.';
      
      this.showNotification('Network error. Please try again later.', 'danger');
    });
  },
  
  // Setup additional styles
  setupStyles() {
    // Add styles for suggestions
    const style = document.createElement('style');
    style.textContent = `
      .suggestions {
        position: absolute;
        z-index: 1000;
        background: white;
        border: 1px solid #ddd;
        border-top: none;
        border-radius: 0 0 4px 4px;
        width: calc(100% - 50px);
        max-height: 300px;
        overflow-y: auto;
        box-shadow: 0 4px 8px rgba(0,0,0,0.1);
        display: none;
      }
      .suggestion-item {
        padding: 8px 12px;
        cursor: pointer;
        transition: background-color 0.2s;
      }
      .suggestion-item:hover {
        background-color: #f8f9fa;
      }
    `;
    document.head.appendChild(style);
  },

  // Clear user data when logging out
  clearUserData() {
    // Get current user ID before clearing
    const userId = this.user?.id;
    
    // Preserve user-specific data if we have a user ID
    if (userId) {
      // Save cart data to user-specific storage
      if (this.cart.length > 0) {
        console.log('Preserving cart with', this.cart.length, 'items');
        localStorage.setItem(`cart_${userId}`, JSON.stringify(this.cart));
      }
      
      // Save wishlist data to user-specific storage
      if (this.wishlist.length > 0) {
        console.log('Preserving wishlist with', this.wishlist.length, 'items');
        localStorage.setItem(`wishlist_${userId}`, JSON.stringify(this.wishlist));
      }
      
      // Preserve user profile data (phone, address) to user-specific storage
      if (this.user) {
        // Only save profile data if it exists
        const profileData = {
          phone: this.user.phone,
          address: this.user.address
        };
        
        // Only save if at least one field has data
        if (profileData.phone || profileData.address) {
          console.log('Preserving user profile data:', profileData);
          localStorage.setItem(`profile_${userId}`, JSON.stringify(profileData));
        }
      }
    }
    
    // Clear in-memory state
    this.user = null;
    this.isAuthenticated = false;
    this.wishlist = [];
    this.cart = [];
    
    // Remove user from localStorage but keep user-specific data
    localStorage.removeItem('user');
    
    // Update UI
    this.updateWishlistDisplay();
    this.updateCartDisplay();
  },

  // Login user
  login(userData) {
    // Check if email verification is required and user is verified
    if (userData.hasOwnProperty('emailVerified') && !userData.emailVerified) {
      // User is not verified, show notification
      this.showNotification('Please verify your email address before logging in. Check your inbox for a verification link.', 'warning');
      
      // Generate verification link for demo mode
      if (userData.verificationToken) {
        const verificationLink = `${window.location.origin}/verify-email.html?token=${userData.verificationToken}&email=${encodeURIComponent(userData.email)}`;
        console.log('Demo verification link:', verificationLink);
        
        // Show demo notification with link
        setTimeout(() => {
          this.showNotification(
            `Demo mode: <a href="${verificationLink}" target="_blank">Click here</a> to simulate email verification.`,
            'info'
          );
        }, 2000);
      }
      
      // Track failed login due to unverified email
      this.trackActivity('login_failed', { 
        userId: userData.id,
        username: userData.name,
        reason: 'Email not verified'
      });
      
      return { success: false, message: 'Email not verified' };
    }
    
    this.user = userData;
    this.isAuthenticated = true;
    
    // Load saved avatar
    const savedAvatar = localStorage.getItem(`avatar_${userData.id}`);
    if (savedAvatar) {
        console.log('Restored avatar for user:', userData.id);
        this.user.avatar = savedAvatar;
    }
    
    // Load order count from orders storage
    try {
        const ordersData = localStorage.getItem(`orders_${userData.id}`);
        if (ordersData) {
            const orders = JSON.parse(ordersData);
            if (Array.isArray(orders)) {
                console.log('Loaded', orders.length, 'orders for user:', userData.id);
                // Store order count in user object for UI display
                this.user.ordersCount = orders.length;
            }
        } else {
            console.log('No saved orders found for user:', userData.id);
            this.user.ordersCount = 0;
        }
    } catch (err) {
        console.error('Error loading orders during login:', err);
        this.user.ordersCount = 0;
    }
    
    // Load user-specific cart
    const userCart = localStorage.getItem(`cart_${userData.id}`);
    if (userCart) {
        try {
            this.cart = JSON.parse(userCart);
            console.log('Loaded user cart on login with', this.cart.length, 'items');
        } catch (error) {
            console.error('Error parsing user cart during login:', error);
            this.cart = [];
        }
    } else {
        // Check if there's a guest cart to migrate
        const guestCart = localStorage.getItem('guest_cart');
        if (guestCart) {
            try {
                this.cart = JSON.parse(guestCart);
                console.log('Migrated guest cart to user cart with', this.cart.length, 'items');
                // Save to user cart and clear guest cart
                localStorage.setItem(`cart_${userData.id}`, JSON.stringify(this.cart));
                localStorage.removeItem('guest_cart');
            } catch (error) {
                console.error('Error migrating guest cart:', error);
                this.cart = [];
            }
        } else {
            this.cart = [];
        }
    }
    
    // Load user profile data (phone, address) if available
    const userProfile = localStorage.getItem(`profile_${userData.id}`);
    if (userProfile) {
        try {
            const profileData = JSON.parse(userProfile);
            console.log('Loaded user profile data:', profileData);
            
            // Merge profile data with user data
            if (profileData.phone) {
                this.user.phone = profileData.phone;
            }
            
            if (profileData.address) {
                this.user.address = profileData.address;
            }
            
            // Update the user in localStorage with the merged data
            localStorage.setItem('user', JSON.stringify(this.user));
        } catch (error) {
            console.error('Error loading user profile data:', error);
        }
    }
    
    // Load user-specific wishlist
    const wishlistData = localStorage.getItem(`wishlist_${this.user.id}`);
    if (wishlistData) {
        try {
            this.wishlist = JSON.parse(wishlistData);
            console.log('Loaded user wishlist on login with', this.wishlist.length, 'items');
        } catch (error) {
            console.error('Error parsing user wishlist during login:', error);
            this.wishlist = [];
        }
    } else {
        this.wishlist = [];
    }
    
    // Save updated user data
    localStorage.setItem('user', JSON.stringify(this.user));
    
    // Update UI
    this.updateWishlistDisplay();
    this.updateCartDisplay();
    this.showNotification('Successfully logged in!', 'success');
    
    return { success: true };
  },

  // Initialize notifications
  initializeNotifications() {
    // Implementation of initializeNotifications method
  },

  // Save order to user's order history
  saveOrder(order) {
    console.log("saveOrder called with order:", order);
    
    if (!this.isAuthenticated || !this.user || !this.user.id) {
      console.error('Cannot save order - user not authenticated or missing ID:', 
        this.isAuthenticated ? 'authenticated' : 'not authenticated',
        this.user ? (this.user.id ? 'has ID' : 'missing ID') : 'no user');
      return false;
    }
    
    // Ensure order has necessary fields
    const processedOrder = {
      id: order._id || order.id || `order_${Date.now()}`,
      date: order.date || new Date().toISOString(),
      status: order.status || 'confirmed',
      totalAmount: order.totalAmount || 0,
      products: order.products || [],
      paymentMethod: order.paymentMethod || 'unknown'
    };
    
    // Get existing orders for user history
    const ordersKey = `orders_${this.user.id}`;
    console.log("Using orders key:", ordersKey);
    
    let userOrders = [];
    
    try {
      const savedOrders = localStorage.getItem(ordersKey);
      console.log("Found saved orders:", savedOrders ? 'yes' : 'no');
      
      if (savedOrders) {
        try {
          userOrders = JSON.parse(savedOrders);
          if (!Array.isArray(userOrders)) {
            console.warn('Saved orders is not an array, resetting to empty array');
            userOrders = [];
          } else {
            console.log(`Successfully loaded ${userOrders.length} existing orders`);
          }
        } catch (parseError) {
          console.error('Error parsing existing orders, resetting:', parseError);
          userOrders = [];
        }
      } else {
        console.log("No existing orders found, starting with empty array");
      }
      
      // Add new order to user orders history
      userOrders.push(processedOrder);
      console.log(`Added new order. Now have ${userOrders.length} orders`);
      
      // Save back to localStorage with proper serialization
      const ordersJson = JSON.stringify(userOrders);
      localStorage.setItem(ordersKey, ordersJson);
      
      // Also format for recent orders display in user.html
      if (this.user && this.user.orders) {
        // Format the order for user.html recent orders display
        const orderForDisplay = {
          id: processedOrder.id,
          name: `Order #${processedOrder.id.slice(-6)}`,
          date: new Date(processedOrder.date).toLocaleDateString(),
          price: processedOrder.totalAmount.toFixed(2),
          status: processedOrder.status,
          image: processedOrder.products.length > 0 && processedOrder.products[0].image 
                 ? processedOrder.products[0].image 
                 : 'images/product-placeholder.jpg'
        };
        
        // Add to user's recent orders array
        if (!Array.isArray(this.user.orders)) {
          this.user.orders = [];
        }
        
        // Add at the beginning so most recent shows first
        this.user.orders.unshift(orderForDisplay);
        
        // Update user in localStorage
        localStorage.setItem('user', JSON.stringify(this.user));
      }
      
      // Also update admin data with this order
      this.updateAdminWithOrder(processedOrder);
      
      // CRITICAL: Verify the save worked
      const verification = localStorage.getItem(ordersKey);
      if (!verification) {
        console.error("CRITICAL ERROR: Order save verification failed - no data found after save!");
        return false;
      }
      
      try {
        const verifiedOrders = JSON.parse(verification);
        console.log(`Verified save successful: ${verifiedOrders.length} orders`);
        
        // Update order count in user object for UI display
        this.user.ordersCount = verifiedOrders.length;
        localStorage.setItem('user', JSON.stringify(this.user));
        
        return true;
      } catch (verifyError) {
        console.error("CRITICAL ERROR: Order verification failed - couldn't parse saved data:", verifyError);
        return false;
      }
    } catch (err) {
      console.error('Fatal error saving orders:', err);
      return false;
    }
  },
  
  // Update admin data with new order
  updateAdminWithOrder(order) {
    try {
      console.log('Updating admin data with new order:', order.id);
      // Get admin data from localStorage
      const adminData = localStorage.getItem('admin_data');
      let adminObj = adminData ? JSON.parse(adminData) : { orders: [] };
      
      // Ensure orders array exists
      if (!adminObj.orders) {
        adminObj.orders = [];
      }
      
      // Create a new order for admin display
      const adminOrder = {
        _id: order.id,
        id: order.id,
        orderNumber: order.id.slice(-6),
        customerName: this.user ? this.user.name : 'Guest User',
        customerEmail: this.user ? this.user.email : 'guest@example.com',
        orderDate: new Date(order.date),
        date: new Date(order.date).toLocaleDateString(),
        status: order.status,
        totalAmount: order.totalAmount,
        products: order.products.map(item => {
          return {
            product: {
              name: item.name,
              price: item.price
            },
            quantity: item.quantity || 1
          };
        })
      };
      
      // Add the order to admin data (at the beginning for most recent first)
      adminObj.orders.unshift(adminOrder);
      
      // Save back to localStorage
      localStorage.setItem('admin_data', JSON.stringify(adminObj));
      console.log('Admin data updated with new order');
      return true;
    } catch (error) {
      console.error('Error updating admin data with order:', error);
      return false;
    }
  }
};

// Initialize the app when the DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
  console.log('Document loaded, initializing AppState from client.js');
  if (typeof AppState === 'object' && typeof AppState.init === 'function') {
        // Initialize AppState
    AppState.init();
        
        // Make sure auth UI is updated
        if (AppState.user && AppState.isAuthenticated) {
            console.log('User is authenticated, updating UI');
            AppState.updateAuthUI();
        }
    
    // Make sure cart count is up to date
    AppState.updateCartDisplay();
    
    // Handle URL parameters (for search results page)
    const urlParams = new URLSearchParams(window.location.search);
    const searchQuery = urlParams.get('search');
    
    if (searchQuery && document.getElementById('searchInput')) {
      document.getElementById('searchInput').value = searchQuery;
      // Trigger search results if on shop page
      if (window.location.pathname.includes('shop-by-pet.html')) {
        // Function to filter displayed products based on search query
        filterProducts(searchQuery);
        
        // Track search activity
        AppState.trackActivity('search', { 
          query: searchQuery,
          page: 'shop-by-pet.html'
        });
      }
    }
  }
});

// Function to filter products on the shop page
function filterProducts(searchTerm = '') {
  if (!searchTerm) {
    searchTerm = document.getElementById('searchInput').value.toLowerCase();
  } else {
    searchTerm = searchTerm.toLowerCase();
  }
  
  const productCards = document.querySelectorAll('.product-card');
  let foundItems = 0;
  
  productCards.forEach(card => {
    const cardText = card.textContent.toLowerCase();
    const isMatch = cardText.includes(searchTerm);
    
    card.style.display = isMatch ? 'block' : 'none';
    if (isMatch) foundItems++;
  });
  
  // Update search results count
  const resultsCount = document.getElementById('searchResultsCount');
  if (resultsCount) {
    resultsCount.textContent = foundItems;
  }
  
  // Show/hide no results message
  const noResults = document.getElementById('noSearchResults');
  if (noResults) {
    noResults.style.display = foundItems === 0 ? 'block' : 'none';
  }
}

// Login form validation
function validateLoginForm() {
  const form = document.getElementById('loginForm');
  if (!form) return true;
  
  const email = form.querySelector('input[type="email"]').value;
  const password = form.querySelector('input[type="password"]').value;
  
  if (!email || !password) {
    AppState.showNotification('Please fill in all fields', 'danger');
    return false;
  }
  
  return true;
}

// Signup form validation
function validateSignupForm() {
  const form = document.getElementById('signupForm');
  if (!form) return true;
  
  const name = form.querySelector('input[name="name"]').value;
  const email = form.querySelector('input[name="email"]').value;
  const password = form.querySelector('input[name="password"]').value;
  const confirmPassword = form.querySelector('input[name="confirmPassword"]').value;
  
  if (!name || !email || !password || !confirmPassword) {
    AppState.showNotification('Please fill in all fields', 'danger');
    return false;
  }
  
  if (password !== confirmPassword) {
    AppState.showNotification('Passwords do not match', 'danger');
    return false;
  }
  
  if (password.length < 6) {
    AppState.showNotification('Password must be at least 6 characters', 'danger');
    return false;
  }
  
  return true;
}

// Form submission for login
async function handleLoginSubmit(e) {
  e.preventDefault();
  
  if (!validateLoginForm()) return;
  
  const form = e.target;
  const email = form.querySelector('input[type="email"]').value;
  const password = form.querySelector('input[type="password"]').value;
  
  // First check if this is a password reset user
  let isResetPasswordUser = false;
  try {
    const credentialsKey = 'user_credentials';
    const storedCredentials = localStorage.getItem(credentialsKey);
    
    if (storedCredentials) {
      const credentials = JSON.parse(storedCredentials);
      
      // Check if we have credentials for this email and if the password matches
      if (credentials[email] && credentials[email] === password) {
        console.log('Login with reset password successful');
        isResetPasswordUser = true;
        
        // Create user object with a consistent ID based on email
        const userId = btoa(email).replace(/[^a-zA-Z0-9]/g, '');
        const user = {
          id: userId,
          name: email.split('@')[0],
          email: email,
          password: password, // Store password for future reference
          role: 'user',
          createdAt: new Date().toISOString()
        };
        
        // Store user in localStorage
        localStorage.setItem('user', JSON.stringify(user));
        
        // Set user in AppState
        AppState.isAuthenticated = true;
        AppState.user = user;
        
        // Update UI
        AppState.updateAuthUI();
        
        // Track successful login
        AppState.trackActivity('login_success', { 
          email: email,
          method: 'reset_password'
        });
        
        // Show success notification
        AppState.showNotification('Login successful! Redirecting...', 'success');
        
        // Redirect after a short delay
        setTimeout(() => {
          window.location.href = '/index.html';
        }, 1500);
        
        return; // Exit early since login was successful
      }
    }
  } catch (credError) {
    console.error('Error checking reset password credentials:', credError);
    // Continue with normal login flow
  }
  
  // If not a reset password user, proceed with normal login flow
  if (!isResetPasswordUser) {
    try {
      const response = await fetch('/auth/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ email, password })
      });
      
      const data = await response.json();
      
      if (data.success) {
        // Create user object with a consistent ID based on email
        const userId = btoa(email).replace(/[^a-zA-Z0-9]/g, ''); // Create consistent ID from email
        const user = {
          id: userId,
          name: data.user?.name || email.split('@')[0],
          email: email,
          password: password, // Store password for future reference
          role: data.user?.role || 'user',
          emailVerified: data.user?.emailVerified !== undefined ? data.user.emailVerified : true, // Set verification status from API or default to true
          createdAt: data.user?.createdAt || new Date().toISOString()
        };
        
        // Check if email verification is required
        const loginResult = AppState.login(user);
        
        if (!loginResult.success) {
          // Login failed due to verification issues, already handled in AppState.login
          return;
        }
        
        // Track successful login
        AppState.trackActivity('login_success', { 
          email: email
        });
        
        // Show success notification
        AppState.showNotification('Login successful! Redirecting...', 'success');
        
        // Redirect after a short delay
        setTimeout(() => {
          window.location.href = '/index.html';
        }, 1500);
      } else {
        // Track failed login
        AppState.trackActivity('login_failed', { 
          email: email,
          reason: data.message || 'Unknown error'
        });
        
        AppState.showNotification(data.message || 'Login failed', 'danger');
      }
    } catch (error) {
      console.error('Login error:', error);
      
      // For demo purposes, implement a mock login when backend is not available
      if (error.message === 'Failed to fetch' || error.message.includes('NetworkError')) {
        // Create mock user with consistent ID
        const userId = btoa(email).replace(/[^a-zA-Z0-9]/g, '');
        
        // Check if this user was previously created with verification status
        let emailVerified = true; // Default to true for existing users
        let verificationToken = null;
        
        // Check if the user exists in localStorage
        const existingUserData = localStorage.getItem('user');
        if (existingUserData) {
          try {
            const existingUser = JSON.parse(existingUserData);
            if (existingUser.email === email) {
              // Use the existing verification status
              emailVerified = existingUser.emailVerified !== undefined ? existingUser.emailVerified : true;
              verificationToken = existingUser.verificationToken;
            }
          } catch (err) {
            console.error('Error parsing existing user data:', err);
          }
        }
        
        // For demo purposes, if the email contains 'unverified', set emailVerified to false
        if (email.includes('unverified')) {
          emailVerified = false;
          // Generate a verification token if one doesn't exist
          if (!verificationToken) {
            verificationToken = Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
          }
        }
        
        const user = {
          id: userId,
          name: email.split('@')[0],
          email: email,
          password: password, // Store password for future reference
          role: 'user',
          emailVerified: emailVerified,
          verificationToken: verificationToken,
          createdAt: new Date().toISOString()
        };
        
        // Check if email verification is required
        const loginResult = AppState.login(user);
        
        if (!loginResult.success) {
          // Login failed due to verification issues, already handled in AppState.login
          return;
        }
        
        // Show success notification
        AppState.showNotification('Demo login successful! Redirecting...', 'success');
        
        // Redirect after a short delay
        setTimeout(() => {
          window.location.href = '/index.html';
        }, 1500);
      } else {
        AppState.showNotification('An error occurred during login', 'danger');
      }
    }
  }
}

// Form submission for signup
async function handleSignupSubmit(e) {
  e.preventDefault();
  
  if (!validateSignupForm()) return;
  
  const form = e.target;
  const name = form.querySelector('input[name="name"]').value;
  const email = form.querySelector('input[name="email"]').value;
  const password = form.querySelector('input[name="password"]').value;
  const confirmPassword = form.querySelector('input[name="confirmPassword"]').value;
  
  // Get selected pets if available
  const selectedPets = [];
  const petOptions = document.querySelectorAll('.pet-option.active');
  if (petOptions && petOptions.length > 0) {
    petOptions.forEach(pet => {
      selectedPets.push(pet.getAttribute('data-pet'));
    });
  }
  
  try {
    // Show loading notification
    AppState.showNotification('Creating your account...', 'info');
    
    const response = await fetch('/auth/signup', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ name, email, password, confirmPassword, pets: selectedPets })
    });
    
    const data = await response.json();
    
    if (data.success) {
      // Create user object
      const user = {
        id: data.user?.id || Date.now(),
        name: name,
        email: email,
        role: 'user',
        emailVerified: false, // Set initial verification status to false
        createdAt: new Date().toISOString(),
        pets: selectedPets
      };
      
      // Store user in localStorage
      localStorage.setItem('user', JSON.stringify(user));
      
      // Also add the user to admin_users array for admin panel visibility
      try {
        // Get existing admin_users array
        const adminUsersStr = localStorage.getItem('admin_users');
        let adminUsers = [];
        
        if (adminUsersStr) {
          adminUsers = JSON.parse(adminUsersStr);
        }
        
        // Format user for admin panel (matching the expected format)
        const adminUser = {
          _id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          createdAt: user.createdAt
        };
        
        // Add to admin users array
        adminUsers.push(adminUser);
        
        // Save back to localStorage
        localStorage.setItem('admin_users', JSON.stringify(adminUsers));
        console.log('Added new user to admin_users array');
      } catch (e) {
        console.error('Error adding user to admin_users:', e);
      }
      
      // Set user in AppState
      AppState.isAuthenticated = true;
      AppState.user = user;
      AppState.updateAuthUI();
      
      // Track successful signup
      AppState.trackActivity('signup_success', { 
        name: name,
        email: email
      });
      
      // Check if verification is required
      if (data.requiresVerification) {
        // Store email for verification pending page
        localStorage.setItem('pendingVerificationEmail', email);
        
        // Show verification notification
        AppState.showNotification('Account created! Please check your email to verify your account.', 'success');
        
        // Don't set user as authenticated yet
        AppState.isAuthenticated = false;
        
        // Redirect to verification pending page
        setTimeout(() => {
          window.location.href = data.redirect || '/verification-pending.html?email=' + encodeURIComponent(email);
        }, 2000);
      } else {
        // No verification required, proceed with login
        AppState.showNotification('Account created successfully! Redirecting...', 'success');
        
        // Redirect to home page
        setTimeout(() => {
          window.location.href = '/index.html';
        }, 2000);
      }
    } else {
      // Track failed signup
      AppState.trackActivity('signup_failed', { 
        name: name,
        email: email,
        reason: data.message || 'Unknown error'
      });
      
      AppState.showNotification(data.message || 'Signup failed', 'danger');
    }
  } catch (error) {
    console.error('Signup error:', error);
    
    // For demo purposes, implement a mock signup with email verification when backend is not available
    if (error.message === 'Failed to fetch' || error.message.includes('NetworkError')) {
      // Create a verification token (in a real app this would be done server-side)
      const mockToken = Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
      
      // Create mock user for testing
      const user = {
        id: Date.now(),
        name: name,
        email: email,
        role: 'user',
        emailVerified: false, // Set initial verification status to false
        verificationToken: mockToken, // Store token for demo purposes
        createdAt: new Date().toISOString(),
        pets: selectedPets
      };
      
      // Store user in localStorage but don't authenticate yet
      localStorage.setItem('user', JSON.stringify(user));
      localStorage.setItem('pendingVerificationEmail', email);
      
      // Also add the user to admin_users array for admin panel visibility
      try {
        // Get existing admin_users array
        const adminUsersStr = localStorage.getItem('admin_users');
        let adminUsers = [];
        
        if (adminUsersStr) {
          adminUsers = JSON.parse(adminUsersStr);
        }
        
        // Format user for admin panel (matching the expected format)
        const adminUser = {
          _id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          createdAt: user.createdAt
        };
        
        // Add to admin users array
        adminUsers.push(adminUser);
        
        // Save back to localStorage
        localStorage.setItem('admin_users', JSON.stringify(adminUsers));
        console.log('Added new user to admin_users array');
      } catch (e) {
        console.error('Error adding user to admin_users:', e);
      }
      
      // Generate verification link for demo
      const verificationLink = `${window.location.origin}/verify-email.html?token=${mockToken}&email=${encodeURIComponent(email)}`;
      
      // Show verification notification with demo link
      AppState.showNotification(
        `Demo mode: Account created! In a real app, a verification email would be sent. <a href="${verificationLink}" target="_blank">Click here</a> to simulate verification.`, 
        'success'
      );
      
      // Log verification link to console for demo purposes
      console.log('Demo verification link:', verificationLink);
      
      // Redirect to verification pending page
      setTimeout(() => {
        window.location.href = '/verification-pending.html?email=' + encodeURIComponent(email);
      }, 3000);
    } else {
      AppState.showNotification('An error occurred during signup', 'danger');
    }
  }
}

// Handle checkout process
async function handleCheckout(e) {
  e.preventDefault();
  console.log('Checkout process initiated');
  
  try {
    // Validate address form
    const shippingAddress = {
      street: document.getElementById('street').value,
      city: document.getElementById('city').value,
      state: document.getElementById('state').value, 
      zipCode: document.getElementById('zipCode').value,
      country: document.getElementById('country').value
    };
    
    console.log('Shipping address:', shippingAddress);
    
    // Check if any field is empty
    const emptyFields = Object.entries(shippingAddress)
      .filter(([_, value]) => !value)
      .map(([key, _]) => key);
    
    if (emptyFields.length > 0) {
      AppState.showNotification(`Please complete the following fields: ${emptyFields.join(', ')}`, 'warning');
      return;
    }
    
    // Get selected payment method
    const paymentMethodRadios = document.getElementsByName('paymentMethod');
    let paymentMethod;
    
    for (const radio of paymentMethodRadios) {
      if (radio.checked) {
        paymentMethod = radio.value;
        break;
      }
    }
    
    if (!paymentMethod) {
      AppState.showNotification('Please select a payment method', 'warning');
      return;
    }
    
    console.log('Selected payment method:', paymentMethod);
    
    // Map client payment method to server expected format
    const paymentMethodMap = {
      'credit_card': 'credit_card',
      'stripe': 'stripe',
      'paypal': 'paypal',
      'cod': 'cash_on_delivery'
    };
    
    // Show loading state
    const submitButton = document.getElementById('checkout-btn');
    const originalButtonText = submitButton ? submitButton.innerHTML : 'Complete Order';
    if (submitButton) {
      submitButton.disabled = true;
      submitButton.innerHTML = '<span class="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true"></span> Processing...';
    }
    
    // Local testing mode - no server needed
    if (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') {
      console.log('Running checkout in local mode - simulating successful order');
      
      // Calculate cart totals
      const cartTotals = AppState.getCartTotals();
      const subtotal = cartTotals.subtotal || 0;
      
      // Create mock order
      const mockOrder = {
        _id: `order_${Date.now()}`,
        totalAmount: subtotal,
        products: AppState.cart,
        status: 'confirmed',
        paymentMethod: paymentMethodMap[paymentMethod] || paymentMethod,
        shippingAddress: shippingAddress
      };
      
      // Track order created event
      AppState.trackActivity('order_created', {
        orderId: mockOrder._id,
        totalAmount: mockOrder.totalAmount,
        productCount: mockOrder.products.length,
        paymentMethod
      });
      
      if (AppState.isAuthenticated && AppState.user) {
        // Save order to user's order history
        const orderSaved = AppState.saveOrder(mockOrder);
        console.log('Order saved to user history:', orderSaved ? 'Success' : 'Failed', 'User ID:', AppState.user ? AppState.user.id : 'Unknown');
      } else {
        console.log('User not authenticated, skipping points for purchase');
      }
      
      // Clear the cart after successful purchase
      AppState.cart = [];
      AppState.saveCart();
      AppState.updateCartDisplay();
      
      // Show success message and redirect to order confirmation
      AppState.showNotification('Order placed successfully! Thank you for your purchase.', 'success');
      
      // Redirect with a delay to allow notification to be seen
      setTimeout(() => {
        window.location.href = `/user.html#orders?t=${Date.now()}`;
      }, 1500);
      
      return;
    }
    
    // Normal flow - with backend server
    console.log('Submitting order to server');
    // Get user information
    const user = AppState.user || {};
    const cartItems = AppState.cart || [];
    const { subtotal } = AppState.getCartTotals();
    
    const response = await fetch('/shop/orders', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        items: cartItems,
        totalAmount: subtotal,
        shippingAddress,
        paymentMethod: paymentMethodMap[paymentMethod],
        userId: user.id || 'guest',
        userEmail: user.email || 'guest@example.com',
        userName: user.name || 'Guest User'
      })
    });
    
    console.log('Order API response status:', response.status);
    
    if (!response.ok) {
      throw new Error(`Server returned ${response.status}: ${response.statusText}`);
    }
    
    const data = await response.json();
    console.log('Order API response data:', data);
    
    if (!data.success) {
      throw new Error(data.message || 'Failed to create order');
    }
    
    // Track order created event
    AppState.trackActivity('order_created', {
      orderId: data.order._id,
      totalAmount: data.order.totalAmount,
      productCount: data.order.products.length,
      paymentMethod
    });
    
    // Award pet points for purchase - 1 point per dollar spent, rounded up
    if (AppState.isAuthenticated && AppState.user) {
      console.log('Adding purchase reward points:', Math.ceil(data.order.totalAmount));
      try {
        // Use async/await properly with proper error handling
        const pointsResult = await AppState.addPetPoints(Math.ceil(data.order.totalAmount), "Purchase reward");
        console.log('Points added for purchase:', pointsResult);
      } catch (pointsErr) {
        console.error('Error adding points for purchase:', pointsErr);
      }
      
      // Save order to user's order history
      const orderSaved = AppState.saveOrder(data.order);
      console.log('Order saved to user history (server):', orderSaved ? 'Success' : 'Failed', 'User ID:', AppState.user ? AppState.user.id : 'Unknown');
    } else {
      console.log('User not authenticated, skipping points for purchase');
    }
    
    // Clear the cart after successful purchase
    AppState.cart = [];
    AppState.saveCart();
    AppState.updateCartDisplay();
    
    // If order requires payment, redirect to checkout
    if (data.requiresPayment) {
      window.location.href = `/checkout.html?orderId=${data.order._id}`;
    } else {
      // Order was placed with Cash on Delivery
      // Show success message and redirect to order confirmation
      AppState.showNotification('Order placed successfully! Thank you for your purchase.', 'success');
      
      // Redirect with a delay to allow notification to be seen
      setTimeout(() => {
      window.location.href = `/user.html#orders?t=${Date.now()}`;
      }, 1500);
    }
  } catch (error) {
    console.error('Checkout error:', error);
    
    // Handle network errors - simulate successful checkout for demo purposes
    if (error.message === 'Failed to fetch' || error.message.includes('NetworkError')) {
      console.log('Network error during checkout, using fallback');
      
      // Calculate order total from cart
      const { subtotal } = AppState.getCartTotals();
      
      // Create a fallback mock order
      const fallbackOrder = {
        _id: `order_${Date.now()}`,
        totalAmount: subtotal,
        products: AppState.cart,
        status: 'confirmed',
        paymentMethod: paymentMethod || 'credit_card',
        date: new Date().toISOString()
      };
      
      // Award pet points for purchase - 1 point per dollar spent, rounded up
      if (AppState.isAuthenticated && AppState.user) {
        console.log('Adding purchase reward points (fallback):', Math.ceil(subtotal));
        try {
          const pointsResult = await AppState.addPetPoints(Math.ceil(subtotal), "Purchase reward");
          console.log('Fallback points added for purchase:', pointsResult);
          
          // Save order to user's order history
          const saveResult = AppState.saveOrder(fallbackOrder);
          console.log('Order saved to user history (fallback):', saveResult ? 'Success' : 'Failed', 'User ID:', AppState.user ? AppState.user.id : 'Unknown');
          
          // If the save failed, try direct localStorage method
          if (!saveResult && AppState.user && AppState.user.id) {
            console.log("Attempting direct save method as backup");
            
            try {
              // Get the key for user's orders
              const ordersKey = `orders_${AppState.user.id}`;
              
              // Get any existing orders
              let existingOrders = [];
              const savedOrders = localStorage.getItem(ordersKey);
              
              if (savedOrders) {
                try {
                  const parsedOrders = JSON.parse(savedOrders);
                  if (Array.isArray(parsedOrders)) {
                    existingOrders = parsedOrders;
                  }
                } catch(e) {
                  console.warn("Failed to parse existing orders, starting fresh");
                }
              }
              
              // Add new order and save
              existingOrders.push(fallbackOrder);
              localStorage.setItem(ordersKey, JSON.stringify(existingOrders));
              console.log("Direct save method completed. Total orders:", existingOrders.length);
              
              // Update UI count
              AppState.user.ordersCount = existingOrders.length;
              localStorage.setItem('user', JSON.stringify(AppState.user));
            } catch (directSaveError) {
              console.error("Direct save method also failed:", directSaveError);
            }
          }
        } catch (pointsErr) {
          console.error('Error adding fallback points for purchase:', pointsErr);
          
          // Still try to save the order even if points failed
          if (AppState.isAuthenticated && AppState.user) {
            const orderSaved = AppState.saveOrder(fallbackOrder);
            console.log('Order saved to user history (fallback recovery):', orderSaved ? 'Success' : 'Failed', 'User ID:', AppState.user ? AppState.user.id : 'Unknown');
          }
        }
      } else {
        console.log('User not authenticated, skipping fallback points for purchase');
      }
      
      // Clear the cart
      AppState.cart = [];
      AppState.saveCart();
      AppState.updateCartDisplay();
      
      // Show success notification
      AppState.showNotification('Order placed successfully! Thank you for your purchase.', 'success');
      
      // Redirect to order history
      setTimeout(() => {
        window.location.href = `/user.html#orders?t=${Date.now()}`;
      }, 1500);
      
      return;
    }
  }
} 