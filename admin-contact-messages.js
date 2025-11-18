/**
 * Admin Contact Messages Module
 * This module handles loading and displaying contact messages in the admin panel
 */

// Load contact messages from the server
async function loadContactMessages() {
  try {
    console.log('Loading contact messages from server...');
    
    // Get admin session from localStorage
    const adminSession = JSON.parse(localStorage.getItem('adminSession') || 'null');
    
    if (!adminSession) {
      console.error('No admin session found');
      return;
    }
    
    // First, ensure server-side admin session is established
    try {
      const sessionResponse = await fetch('/admin/auth/establish-session', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ adminSession }),
        credentials: 'include' // Important: include cookies for session
      });
      
      const sessionData = await sessionResponse.json();
      console.log('Server-side admin session status:', sessionData.success ? 'Established' : 'Failed');
      
      if (!sessionData.success) {
        console.warn('Failed to establish server-side admin session:', sessionData.message);
      }
    } catch (sessionError) {
      console.error('Error establishing server-side admin session:', sessionError);
    }
    
    // Fetch contact messages from the server
    const response = await fetch('/contact/messages', {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer admin_access_token`,
        'X-Admin-Email': adminSession.email,
        'X-Admin-Role': adminSession.role || 'admin'
      },
      credentials: 'include' // Important: include cookies for session
    });
    
    if (!response.ok) {
      throw new Error(`Failed to fetch contact messages: ${response.status} ${response.statusText}`);
    }
    
    const data = await response.json();
    
    if (!data.success) {
      throw new Error(data.message || 'Failed to load contact messages');
    }
    
    console.log(`Loaded ${data.messages.length} contact messages`);
    
    // Display the messages
    displayContactMessages(data.messages);
    
    return data.messages;
  } catch (error) {
    console.error('Error loading contact messages:', error);
    document.getElementById('messages-table').querySelector('tbody').innerHTML = 
      `<tr><td colspan="6" class="text-center text-danger">Error loading messages: ${error.message}</td></tr>`;
    document.getElementById('messages-count').textContent = '0';
    return [];
  }
}

// Display contact messages in the table
function displayContactMessages(messages) {
  const messagesTable = document.getElementById('messages-table').querySelector('tbody');
  messagesTable.innerHTML = '';
  
  if (!messages || messages.length === 0) {
    messagesTable.innerHTML = '<tr><td colspan="6" class="text-center">No messages found</td></tr>';
    document.getElementById('messages-count').textContent = '0';
    return;
  }
  
  // Sort messages by date (newest first by default)
  const sortOption = document.getElementById('message-sort').value;
  
  messages.sort((a, b) => {
    const dateA = new Date(a.createdAt || 0);
    const dateB = new Date(b.createdAt || 0);
    
    switch(sortOption) {
      case 'date-asc':
        return dateA - dateB;
      case 'date-desc':
        return dateB - dateA;
      case 'name-asc':
        return a.name.localeCompare(b.name);
      case 'name-desc':
        return b.name.localeCompare(a.name);
      default:
        return dateB - dateA; // Default to newest first
    }
  });
  
  // Filter messages by status if filter is active
  const statusFilter = document.getElementById('message-status-filter').value;
  let filteredMessages = messages;
  
  if (statusFilter) {
    filteredMessages = messages.filter(message => message.status === statusFilter);
  }
  
  // Populate the messages table
  filteredMessages.forEach(message => {
    const tr = document.createElement('tr');
    
    // Format the date
    const messageDate = message.createdAt ? new Date(message.createdAt).toLocaleDateString() : 'N/A';
    
    // Determine status class
    let statusClass = '';
    switch(message.status) {
      case 'new':
        statusClass = 'bg-danger';
        break;
      case 'read':
        statusClass = 'bg-info';
        break;
      case 'replied':
        statusClass = 'bg-success';
        break;
      case 'archived':
        statusClass = 'bg-secondary';
        break;
      default:
        statusClass = 'bg-warning';
    }
    
    tr.innerHTML = `
      <td>${message.name}</td>
      <td>${message.email}</td>
      <td>${message.subject || 'No Subject'}</td>
      <td>${messageDate}</td>
      <td><span class="badge ${statusClass}">${message.status || 'new'}</span></td>
      <td>
        <button class="action-btn view" title="View" data-id="${message._id}"><i class="bi bi-eye"></i></button>
        <button class="action-btn edit" title="Update Status" data-id="${message._id}"><i class="bi bi-pencil"></i></button>
        <button class="action-btn delete" title="Delete" data-id="${message._id}"><i class="bi bi-trash"></i></button>
      </td>
    `;
    
    messagesTable.appendChild(tr);
  });
  
  document.getElementById('messages-count').textContent = filteredMessages.length;
  
  // Add event listeners to the new buttons
  addMessageActionListeners();
}

// Add event listeners to message action buttons
function addMessageActionListeners() {
  // View message buttons
  document.querySelectorAll('#messages-table .view').forEach(button => {
    button.addEventListener('click', function() {
      const messageId = this.getAttribute('data-id');
      viewMessageDetails(messageId);
    });
  });
  
  // Update status buttons
  document.querySelectorAll('#messages-table .edit').forEach(button => {
    button.addEventListener('click', function() {
      const messageId = this.getAttribute('data-id');
      updateMessageStatusModal(messageId);
    });
  });
  
  // Delete message buttons
  document.querySelectorAll('#messages-table .delete').forEach(button => {
    button.addEventListener('click', function() {
      const messageId = this.getAttribute('data-id');
      deleteMessage(messageId);
    });
  });
  
  // Status filter functionality
  document.getElementById('message-status-filter').addEventListener('change', function() {
    loadContactMessages();
  });
  
  // Sort functionality
  document.getElementById('message-sort').addEventListener('change', function() {
    loadContactMessages();
  });
  
  // Refresh button
  document.getElementById('refresh-messages').addEventListener('click', function() {
    loadContactMessages();
  });
}

// View message details
async function viewMessageDetails(messageId) {
  try {
    // Get admin session from localStorage
    const adminSession = JSON.parse(localStorage.getItem('adminSession') || 'null');
    
    if (!adminSession) {
      console.error('No admin session found');
      return;
    }
    
    // Fetch message details from the server
    const response = await fetch(`/contact/messages/${messageId}`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer admin_access_token`,
        'X-Admin-Email': adminSession.email,
        'X-Admin-Role': adminSession.role || 'admin'
      },
      credentials: 'include'
    });
    
    if (!response.ok) {
      throw new Error(`Failed to fetch message details: ${response.status} ${response.statusText}`);
    }
    
    const data = await response.json();
    
    if (!data.success) {
      throw new Error(data.message || 'Failed to load message details');
    }
    
    const message = data.message;
    
    // Create a modal to display message details
    const modalHtml = `
      <div class="modal fade" id="viewMessageModal" tabindex="-1" aria-hidden="true">
        <div class="modal-dialog modal-lg">
          <div class="modal-content">
            <div class="modal-header">
              <h5 class="modal-title">Message Details</h5>
              <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button>
            </div>
            <div class="modal-body">
              <div class="row mb-4">
                <div class="col-md-6">
                  <h6 class="fw-bold">Sender Information</h6>
                  <p><strong>Name:</strong> ${message.name}</p>
                  <p><strong>Email:</strong> ${message.email}</p>
                  <p><strong>Phone:</strong> ${message.phone || 'N/A'}</p>
                </div>
                <div class="col-md-6">
                  <h6 class="fw-bold">Message Information</h6>
                  <p><strong>Subject:</strong> ${message.subject || 'No Subject'}</p>
                  <p><strong>Date:</strong> ${new Date(message.createdAt).toLocaleString()}</p>
                  <p><strong>Status:</strong> <span class="badge ${message.status === 'new' ? 'bg-danger' : message.status === 'read' ? 'bg-info' : message.status === 'replied' ? 'bg-success' : 'bg-secondary'}">${message.status}</span></p>
                </div>
              </div>
              
              <h6 class="fw-bold mb-3">Message Content</h6>
              <div class="message-content p-3 bg-light rounded">
                ${message.message.replace(/\n/g, '<br>')}
              </div>
              
              ${message.adminNotes ? `
              <h6 class="fw-bold mt-4 mb-2">Admin Notes</h6>
              <div class="admin-notes p-3 bg-light rounded">
                ${message.adminNotes.replace(/\n/g, '<br>')}
              </div>
              ` : ''}
            </div>
            <div class="modal-footer">
              <button type="button" class="btn btn-secondary" data-bs-dismiss="modal">Close</button>
              <button type="button" class="btn btn-primary" onclick="updateMessageStatusModal('${message._id}')">Update Status</button>
            </div>
          </div>
        </div>
      </div>
    `;
    
    // Remove any existing modal
    const existingModal = document.getElementById('viewMessageModal');
    if (existingModal) {
      existingModal.remove();
    }
    
    // Add the modal to the document
    document.body.insertAdjacentHTML('beforeend', modalHtml);
    
    // Show the modal
    const modal = new bootstrap.Modal(document.getElementById('viewMessageModal'));
    modal.show();
    
    // Update message status to 'read' if it's currently 'new'
    if (message.status === 'new') {
      updateMessageStatus(messageId, 'read');
    }
  } catch (error) {
    console.error('Error viewing message details:', error);
    alert('Error loading message details. Please try again later.');
  }
}

// Update message status modal
function updateMessageStatusModal(messageId) {
  // Create a modal to update message status
  const modalHtml = `
    <div class="modal fade" id="updateMessageStatusModal" tabindex="-1" aria-hidden="true">
      <div class="modal-dialog">
        <div class="modal-content">
          <div class="modal-header">
            <h5 class="modal-title">Update Message Status</h5>
            <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button>
          </div>
          <div class="modal-body">
            <form id="update-message-status-form">
              <div class="form-group mb-3">
                <label for="message-status">Status</label>
                <select class="form-select" id="message-status" required>
                  <option value="new">New</option>
                  <option value="read">Read</option>
                  <option value="replied">Replied</option>
                  <option value="archived">Archived</option>
                </select>
              </div>
              <div class="form-group">
                <label for="admin-notes">Admin Notes</label>
                <textarea class="form-control" id="admin-notes" rows="3"></textarea>
              </div>
            </form>
          </div>
          <div class="modal-footer">
            <button type="button" class="btn btn-secondary" data-bs-dismiss="modal">Cancel</button>
            <button type="button" class="btn btn-primary" id="save-message-status-btn">Save Changes</button>
          </div>
        </div>
      </div>
    </div>
  `;
  
  // Remove any existing modal
  const existingModal = document.getElementById('updateMessageStatusModal');
  if (existingModal) {
    existingModal.remove();
  }
  
  // Add the modal to the document
  document.body.insertAdjacentHTML('beforeend', modalHtml);
  
  // Show the modal
  const modal = new bootstrap.Modal(document.getElementById('updateMessageStatusModal'));
  modal.show();
  
  // Add event listener to save button
  document.getElementById('save-message-status-btn').addEventListener('click', function() {
    const status = document.getElementById('message-status').value;
    const adminNotes = document.getElementById('admin-notes').value;
    
    updateMessageStatus(messageId, status, adminNotes);
    
    // Close the modal
    modal.hide();
  });
}

// Update message status
async function updateMessageStatus(messageId, status, adminNotes = '') {
  try {
    // Get admin session from localStorage
    const adminSession = JSON.parse(localStorage.getItem('adminSession') || 'null');
    
    if (!adminSession) {
      console.error('No admin session found');
      return;
    }
    
    // Prepare the request body
    const requestBody = {
      status: status
    };
    
    if (adminNotes) {
      requestBody.adminNotes = adminNotes;
    }
    
    // Update message status on the server
    const response = await fetch(`/contact/messages/${messageId}/status`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer admin_access_token`,
        'X-Admin-Email': adminSession.email,
        'X-Admin-Role': adminSession.role || 'admin'
      },
      body: JSON.stringify(requestBody),
      credentials: 'include'
    });
    
    if (!response.ok) {
      throw new Error(`Failed to update message status: ${response.status} ${response.statusText}`);
    }
    
    const data = await response.json();
    
    if (!data.success) {
      throw new Error(data.message || 'Failed to update message status');
    }
    
    console.log('Message status updated successfully');
    
    // Reload contact messages
    loadContactMessages();
  } catch (error) {
    console.error('Error updating message status:', error);
    alert('Error updating message status. Please try again later.');
  }
}

// Delete message
async function deleteMessage(messageId) {
  if (!confirm('Are you sure you want to delete this message? This action cannot be undone.')) {
    return;
  }
  
  try {
    // Get admin session from localStorage
    const adminSession = JSON.parse(localStorage.getItem('adminSession') || 'null');
    
    if (!adminSession) {
      console.error('No admin session found');
      return;
    }
    
    // Delete message from the server
    const response = await fetch(`/contact/messages/${messageId}`, {
      method: 'DELETE',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer admin_access_token`,
        'X-Admin-Email': adminSession.email,
        'X-Admin-Role': adminSession.role || 'admin'
      },
      credentials: 'include'
    });
    
    if (!response.ok) {
      throw new Error(`Failed to delete message: ${response.status} ${response.statusText}`);
    }
    
    const data = await response.json();
    
    if (!data.success) {
      throw new Error(data.message || 'Failed to delete message');
    }
    
    console.log('Message deleted successfully');
    
    // Reload contact messages
    loadContactMessages();
  } catch (error) {
    console.error('Error deleting message:', error);
    alert('Error deleting message. Please try again later.');
  }
}

// Initialize the contact messages module
function initContactMessages() {
  // Load contact messages when the messages tab is clicked
  document.querySelector('a[data-tab="messages"]').addEventListener('click', function() {
    loadContactMessages();
  });
  
  // If the messages tab is already active, load messages immediately
  if (document.querySelector('a[data-tab="messages"]').classList.contains('active')) {
    loadContactMessages();
  }
}

// Export functions for use in admin.html
window.loadContactMessages = loadContactMessages;
window.displayContactMessages = displayContactMessages;
window.addMessageActionListeners = addMessageActionListeners;
window.viewMessageDetails = viewMessageDetails;
window.updateMessageStatusModal = updateMessageStatusModal;
window.updateMessageStatus = updateMessageStatus;
window.deleteMessage = deleteMessage;
window.initContactMessages = initContactMessages;
