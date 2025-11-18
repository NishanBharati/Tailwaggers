// Order filtering functionality
document.addEventListener('DOMContentLoaded', function() {
  console.log('Order filters script loaded');
  
  // Set up the order filtering controls
  setupOrderFilterControls();
  
  // If orders are already loaded, filter them
  if (window.appOrders && Array.isArray(window.appOrders)) {
    console.log('Orders already loaded, applying filters');
    filterAndSortOrders();
  }
});

// Function to set up order filtering controls
function setupOrderFilterControls() {
  console.log('Setting up order filtering controls');
  
  const orderSearch = document.getElementById('order-search');
  const orderStatusFilter = document.getElementById('order-status-filter');
  const orderSort = document.getElementById('order-sort');
  
  if (orderSearch) {
    console.log('Adding event listener to order-search');
    // Remove any existing event listeners
    orderSearch.removeEventListener('input', filterAndSortOrders);
    // Add new event listener
    orderSearch.addEventListener('input', filterAndSortOrders);
  } else {
    console.error('order-search element not found');
  }
  
  if (orderStatusFilter) {
    console.log('Adding event listener to order-status-filter');
    // Remove any existing event listeners
    orderStatusFilter.removeEventListener('change', filterAndSortOrders);
    // Add new event listener
    orderStatusFilter.addEventListener('change', filterAndSortOrders);
  } else {
    console.error('order-status-filter element not found');
  }
  
  if (orderSort) {
    console.log('Adding event listener to order-sort');
    // Remove any existing event listeners
    orderSort.removeEventListener('change', filterAndSortOrders);
    // Add new event listener
    orderSort.addEventListener('change', filterAndSortOrders);
  } else {
    console.error('order-sort element not found');
  }
}

// Function to filter and sort orders
function filterAndSortOrders() {
  console.log('filterAndSortOrders function called');
  
  // Get filter values
  const searchInput = document.getElementById('order-search');
  const statusFilterSelect = document.getElementById('order-status-filter');
  const sortOptionSelect = document.getElementById('order-sort');
  
  if (!searchInput || !statusFilterSelect || !sortOptionSelect) {
    console.error('Filter elements not found:', { 
      searchInput: !!searchInput, 
      statusFilterSelect: !!statusFilterSelect, 
      sortOptionSelect: !!sortOptionSelect 
    });
    return;
  }
  
  const searchTerm = searchInput.value.toLowerCase();
  const statusFilter = statusFilterSelect.value;
  const sortOption = sortOptionSelect.value;
  
  console.log('Filter values:', { searchTerm, statusFilter, sortOption });
  
  // Make sure we have orders to filter
  if (!window.appOrders || !Array.isArray(window.appOrders)) {
    console.error('No orders available to filter');
    return;
  }
  
  console.log('Total orders before filtering:', window.appOrders.length);
  
  // Clone the orders array to avoid modifying the original
  let filteredOrders = [...window.appOrders];
  
  // Apply search filter
  if (searchTerm) {
    filteredOrders = filteredOrders.filter(order => {
      // Search in order number
      const orderNumber = order.orderNumber || 
                         (order._id ? order._id.toString().slice(-6) : '') || 
                         '';
      
      // Search in customer name and email (use userName and userEmail from our new model)
      const customerName = order.userName || order.customerName || '';
      const customerEmail = order.userEmail || order.customerEmail || '';
      
      return orderNumber.toLowerCase().includes(searchTerm) || 
             customerName.toLowerCase().includes(searchTerm) || 
             customerEmail.toLowerCase().includes(searchTerm);
    });
    
    console.log('Orders after search filter:', filteredOrders.length);
  }
  
  // Apply status filter
  if (statusFilter) {
    console.log('Applying status filter:', statusFilter);
    filteredOrders = filteredOrders.filter(order => {
      const orderStatus = (order.status || '').toLowerCase();
      const filterValue = statusFilter.toLowerCase();
      const matches = orderStatus === filterValue;
      console.log(`Order ${order._id || order.orderNumber} status: ${orderStatus}, matches ${filterValue}: ${matches}`);
      return matches;
    });
    
    console.log('Orders after status filter:', filteredOrders.length);
  }
  
  // Apply sorting
  console.log('Applying sort option:', sortOption);
  filteredOrders.sort((a, b) => {
    switch(sortOption) {
      case 'date-desc':
        // Use createdAt from our new model
        return new Date(b.createdAt || b.orderDate || b.date || 0) - 
               new Date(a.createdAt || a.orderDate || a.date || 0);
      case 'date-asc':
        return new Date(a.createdAt || a.orderDate || a.date || 0) - 
               new Date(b.createdAt || b.orderDate || b.date || 0);
      case 'amount-desc':
        return parseFloat(b.totalAmount || 0) - parseFloat(a.totalAmount || 0);
      case 'amount-asc':
        return parseFloat(a.totalAmount || 0) - parseFloat(b.totalAmount || 0);
      default:
        return 0;
    }
  });
  
  // Update the table with filtered and sorted orders
  console.log('Updating table with filtered orders:', filteredOrders.length);
  
  // Call the populateOrdersTable function from the main admin.html file
  if (typeof window.populateOrdersTable === 'function') {
    window.populateOrdersTable(filteredOrders);
  } else {
    console.error('populateOrdersTable function not found');
  }
}
