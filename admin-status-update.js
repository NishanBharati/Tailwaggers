// Order Status Update Functions
document.addEventListener('DOMContentLoaded', function() {
  console.log('admin-status-update.js loaded');
  
  // Add event listeners to all Status buttons after the page loads
  setupStatusButtons();
  
  // Add event listener to the Save Changes button in the status update modal
  const saveStatusBtn = document.getElementById('saveStatusBtn');
  if (saveStatusBtn) {
    console.log('Adding event listener to saveStatusBtn');
    saveStatusBtn.addEventListener('click', updateOrderStatus);
  } else {
    console.error('saveStatusBtn not found');
  }
  
  // Also set up a MutationObserver to handle dynamically added buttons
  setupMutationObserver();
});

// Set up a MutationObserver to watch for dynamically added buttons
function setupMutationObserver() {
  console.log('Setting up MutationObserver for dynamic content');
  const observer = new MutationObserver(function(mutations) {
    mutations.forEach(function(mutation) {
      if (mutation.addedNodes && mutation.addedNodes.length > 0) {
        // Check if any new update-status-btn buttons were added
        let hasNewButtons = false;
        mutation.addedNodes.forEach(function(node) {
          if (node.nodeType === 1) { // Element node
            const buttons = node.querySelectorAll('.update-status-btn');
            if (buttons.length > 0) {
              hasNewButtons = true;
            }
          }
        });
        
        if (hasNewButtons) {
          console.log('New buttons detected, setting up event listeners');
          setupStatusButtons();
        }
      }
    });
  });
  
  // Start observing the document body for changes
  observer.observe(document.body, { childList: true, subtree: true });
}

// Function to set up event listeners for Status buttons
function setupStatusButtons() {
  console.log('Setting up status button event listeners');
  document.querySelectorAll('.update-status-btn').forEach(button => {
    button.addEventListener('click', function() {
      const orderId = this.getAttribute('data-order-id');
      const orderNumber = this.getAttribute('data-order-number');
      console.log('Status button clicked:', { orderId, orderNumber });
      showUpdateStatusModal(orderId, orderNumber);
    });
  });
}

// Function to show the update status modal - making it globally accessible
window.showUpdateStatusModal = function(orderId, orderNumber) {
  console.log('Opening status modal for order:', { orderId, orderNumber });
  
  // Directly set the order ID in the hidden input
  // We're using the MongoDB ID passed from the button's data-order-id attribute
  const statusOrderIdInput = document.getElementById('statusOrderId');
  if (statusOrderIdInput) {
    statusOrderIdInput.value = orderId;
    console.log('Set statusOrderId to:', statusOrderIdInput.value);
  } else {
    console.error('statusOrderId input not found');
    alert('Error: Could not find order ID input field');
    return;
  }
  
  // Make sure we have the orders array for getting the current status
  if (!window.appOrders || !Array.isArray(window.appOrders)) {
    console.error('Orders array not found or not an array');
    console.log('window.appOrders:', window.appOrders);
    // We can still continue since we have the order ID
  }
  
  // Try to find the order to get its current status
  let currentStatus = 'Processing'; // Default status
  
  if (window.appOrders && Array.isArray(window.appOrders)) {
    const order = window.appOrders.find(o => {
      return o._id === orderId || 
             (o._id && o._id.toString() === orderId) ||
             o.orderNumber === orderNumber;
    });
    
    if (order) {
      console.log('Found order for status:', order);
      currentStatus = order.status || 'Processing';
    } else {
      console.warn('Order not found in appOrders array, using default status');
    }
  }
  
  // Set the current status in the dropdown
  const orderStatusSelect = document.getElementById('orderStatus');
  if (orderStatusSelect) {
    // Find the option with the matching value
    const options = Array.from(orderStatusSelect.options);
    const matchingOption = options.find(option => 
      option.value.toLowerCase() === currentStatus.toLowerCase()
    );
    
    if (matchingOption) {
      orderStatusSelect.value = matchingOption.value;
      console.log('Set status dropdown to:', orderStatusSelect.value);
    } else {
      // If no matching option, default to the first option
      orderStatusSelect.selectedIndex = 0;
      console.log('No matching status found, defaulting to:', orderStatusSelect.value);
    }
  } else {
    console.error('orderStatus select not found');
    alert('Error: Could not find status dropdown');
    return;
  }
  
  // Show the modal
  try {
    // First check if there's an existing modal instance
    let modal = bootstrap.Modal.getInstance(document.getElementById('updateStatusModal'));
    
    // If not, create a new one
    if (!modal) {
      const modalElement = document.getElementById('updateStatusModal');
      if (modalElement) {
        modal = new bootstrap.Modal(modalElement);
      } else {
        console.error('Modal element not found');
        return;
      }
    }
    
    // Show the modal
    modal.show();
  } catch (error) {
    console.error('Error showing modal:', error);
    alert('Error showing the status update modal. Please try again.');
  }
}

// Function to update the order status - making it globally accessible
window.updateOrderStatus = async function() {
  try {
    // Show loading state
    const saveButton = document.getElementById('saveStatusBtn');
    saveButton.innerHTML = '<span class="spinner-border spinner-border-sm" role="status" aria-hidden="true"></span> Updating...';
    saveButton.disabled = true;
    
    // Get the order ID and new status
    const statusOrderIdInput = document.getElementById('statusOrderId');
    const orderStatusSelect = document.getElementById('orderStatus');
    
    if (!statusOrderIdInput) {
      console.error('statusOrderId input element not found');
      throw new Error('Order ID input not found');
    }
    
    if (!orderStatusSelect) {
      console.error('orderStatus select element not found');
      throw new Error('Status select not found');
    }
    
    const orderId = statusOrderIdInput.value;
    const newStatus = orderStatusSelect.value;
    
    console.log('Form values:', { orderId, newStatus });
    
    if (!orderId) {
      console.error('Order ID is empty');
      throw new Error('Order ID is missing');
    }
    
    if (!newStatus) {
      console.error('Status is empty');
      throw new Error('Status is missing');
    }
    
    console.log(`Updating order ${orderId} status to ${newStatus}`);
    
    // We'll use the ID directly from the hidden input
    // This was set in showUpdateStatusModal function
    console.log(`Using ID ${orderId} for API call`);
    
    // Send the update request to the server
    const response = await fetch(`/orders/${orderId}/status`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 'no-cache'
      },
      body: JSON.stringify({ status: newStatus }),
      credentials: 'include'
    });
    
    const result = await response.json();
    console.log('Status update response:', result);
    
    if (!response.ok) {
      throw new Error(result.message || 'Failed to update order status');
    }
    
    // Update the order in the global array
    const orderIndex = window.appOrders.findIndex(o => 
      o.orderNumber === orderId || 
      o._id === orderId || 
      (o._id && o._id.toString() === orderId)
    );
    
    if (orderIndex !== -1) {
      console.log(`Updating order at index ${orderIndex} with new status: ${newStatus}`);
      window.appOrders[orderIndex].status = newStatus;
      
      // Re-apply filters if the filter function exists
      if (typeof filterAndSortOrders === 'function') {
        console.log('Re-applying filters after status update');
        setTimeout(() => {
          filterAndSortOrders();
        }, 100); // Small delay to ensure UI updates properly
      } else {
        console.log('filterAndSortOrders function not found, refreshing all orders');
        // Fallback to refreshing the entire table
        if (typeof window.populateOrdersTable === 'function') {
          window.populateOrdersTable(window.appOrders);
        }
      }
    } else {
      console.warn(`Order with ID ${orderId} not found in appOrders array`);
    }
    
    // Close the modal
    try {
      const modalElement = document.getElementById('updateStatusModal');
      if (modalElement) {
        const modal = bootstrap.Modal.getInstance(modalElement);
        if (modal) {
          modal.hide();
        }
      }
    } catch (error) {
      console.error('Error closing modal:', error);
      // Try to close it directly as a fallback
      try {
        const modalElement = document.getElementById('updateStatusModal');
        if (modalElement) {
          modalElement.classList.remove('show');
          document.body.classList.remove('modal-open');
          const backdrop = document.querySelector('.modal-backdrop');
          if (backdrop) {
            backdrop.remove();
          }
        }
      } catch (fallbackError) {
        console.error('Error in fallback modal closing:', fallbackError);
      }
    }
    
    // Update the UI to reflect the status change
    const statusBadgeClasses = {
      'processing': 'bg-primary',
      'pending': 'bg-warning',
      'shipped': 'bg-info',
      'delivered': 'bg-success',
      'cancelled': 'bg-danger',
      'completed': 'bg-success'
    };
    
    // Find all rows with this order ID and update the status badge
    const orderRows = document.querySelectorAll(`[data-order-id="${orderId}"]`);
    orderRows.forEach(button => {
      const row = button.closest('tr');
      if (row) {
        const statusCell = row.querySelector('td:nth-child(5)');
        if (statusCell) {
          const statusLower = newStatus.toLowerCase();
          const badgeClass = statusBadgeClasses[statusLower] || 'bg-secondary';
          const statusBadge = `<span class="badge ${badgeClass}">${newStatus}</span>`;
          
          // Replace just the badge part, keeping the button
          const buttonElement = statusCell.querySelector('button');
          if (buttonElement) {
            const buttonHtml = buttonElement.outerHTML;
            statusCell.innerHTML = statusBadge + ' ' + buttonHtml;
          } else {
            // If button doesn't exist, just set the badge
            statusCell.innerHTML = statusBadge;
          }
        }
      }
    });
    
    // Also refresh the orders data in the background
    if (typeof loadOrders === 'function') {
      setTimeout(() => {
        loadOrders();
      }, 1000);
    }
    
    // Show success message
    alert('Order status updated successfully');
    
  } catch (error) {
    console.error('Error updating order status:', error);
    alert(`Error updating order status: ${error.message || 'Unknown error'}`);
  } finally {
    // Reset the save button
    const saveButton = document.getElementById('saveStatusBtn');
    saveButton.innerHTML = 'Save Changes';
    saveButton.disabled = false;
  }
}
