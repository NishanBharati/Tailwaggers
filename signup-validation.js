// Enhanced validation functions for signup form

// Function to validate full name format
function validateFullName(name) {
  // Check if name is empty
  if (name.trim() === '') {
    return { isValid: false, message: 'Full name is required' };
  }
  
  // Check if name has at least 2 words
  const words = name.trim().split(/\s+/);
  if (words.length < 2) {
    return { isValid: false, message: 'Full name should have at least first and last name' };
  }
  
  // Check if each word starts with a capital letter and contains only alphabets
  const nameRegex = /^[A-Z][a-z]*$/;
  for (const word of words) {
    if (!nameRegex.test(word)) {
      return { isValid: false, message: 'Each word should start with a capital letter and contain only alphabets' };
    }
  }
  
  return { isValid: true };
}

// Function to validate email format and check for common domain typos
function validateEmail(email) {
  // Basic email format validation
  const re = /^(([^<>()[\]\\.,;:\s@"]+(\.[^<>()[\]\\.,;:\s@"]+)*)|(".+"))@(([a-zA-Z\-0-9]+\.)+[a-zA-Z]{2,})$/;
  if (!re.test(email.toLowerCase())) {
    return { isValid: false, message: 'Please enter a valid email address' };
  }
  
  // Check for common domain typos
  const commonTypos = {
    'gmial.com': 'gmail.com',
    'gamil.com': 'gmail.com',
    'gmal.com': 'gmail.com',
    'gmail.co': 'gmail.com',
    'gmail.cm': 'gmail.com',
    'yaho.com': 'yahoo.com',
    'yahooo.com': 'yahoo.com',
    'yhaoo.com': 'yahoo.com',
    'hotmial.com': 'hotmail.com',
    'hotmal.com': 'hotmail.com',
    'hotmai.com': 'hotmail.com',
    'outlok.com': 'outlook.com',
    'outloo.com': 'outlook.com',
    'outlook.co': 'outlook.com'
  };
  
  const parts = email.split('@');
  if (parts.length === 2) {
    const domain = parts[1].toLowerCase();
    if (commonTypos[domain]) {
      return { isValid: false, message: `Did you mean ${parts[0]}@${commonTypos[domain]}?` };
    }
  }
  
  return { isValid: true };
}

// Apply enhanced validation to the signup form
document.addEventListener('DOMContentLoaded', function() {
  const signupForm = document.getElementById('signupForm');
  const nameInput = document.getElementById('name');
  const emailInput = document.getElementById('email');
  const passwordInput = document.getElementById('password');
  const confirmPasswordInput = document.getElementById('confirmPassword');
  const errorMessage = document.getElementById('error-message');
  
  // Function to show error
  function showError(input, message) {
    const formGroup = input.parentElement;
    formGroup.className = 'form-group error';
    const errorSpan = document.getElementById(`${input.id}-error`);
    if (errorSpan) {
      errorSpan.textContent = message;
    }
  }
  
  // Function to show success
  function showSuccess(input) {
    const formGroup = input.parentElement;
    formGroup.className = 'form-group success';
  }
  
  // Real-time validation for name field
  nameInput.addEventListener('input', function() {
    const result = validateFullName(nameInput.value);
    if (!result.isValid) {
      showError(nameInput, result.message);
    } else {
      showSuccess(nameInput);
    }
  });
  
  // Real-time validation for email field
  emailInput.addEventListener('input', function() {
    const result = validateEmail(emailInput.value.trim());
    if (!result.isValid) {
      showError(emailInput, result.message);
    } else {
      showSuccess(emailInput);
    }
  });
  
  // Form submission handling
  signupForm.addEventListener('submit', function(e) {
    e.preventDefault();
    
    // Reset any previous error messages
    errorMessage.style.display = 'none';
    
    // Validate all fields
    let isValid = true;
    
    // Validate name
    const nameResult = validateFullName(nameInput.value);
    if (!nameResult.isValid) {
      showError(nameInput, nameResult.message);
      isValid = false;
    } else {
      showSuccess(nameInput);
    }
    
    // Validate email
    const emailResult = validateEmail(emailInput.value.trim());
    if (!emailResult.isValid) {
      showError(emailInput, emailResult.message);
      isValid = false;
    } else {
      showSuccess(emailInput);
    }
    
    // Password strength check function
    function checkPasswordStrength(password) {
      // Initialize score
      let score = 0;
      
      // Check if empty
      if (!password) return 'Very Weak';
      
      // Award points for length
      if (password.length >= 8) score += 1;
      if (password.length >= 12) score += 1;
      
      // Award points for complexity
      if (/[A-Z]/.test(password)) score += 1; // Uppercase letters
      if (/[a-z]/.test(password)) score += 1; // Lowercase letters
      if (/[0-9]/.test(password)) score += 1; // Numbers
      if (/[^A-Za-z0-9]/.test(password)) score += 1; // Special characters
      
      // Return strength based on score
      if (score < 3) return 'Very Weak';
      if (score < 4) return 'Weak';
      if (score < 5) return 'Medium';
      if (score < 6) return 'Strong';
      return 'Very Strong';
    }
    
    // Validate password
    const strength = checkPasswordStrength(passwordInput.value);
    if (passwordInput.value.trim() === '') {
      showError(passwordInput, 'Password is required');
      isValid = false;
    } else if (passwordInput.value.length < 8) {
      showError(passwordInput, 'Password must be at least 8 characters');
      isValid = false;
    } else if (strength === 'Very Weak' || strength === 'Weak') {
      showError(passwordInput, 'Password is too weak. Add uppercase, numbers, or special characters.');
      isValid = false;
    } else {
      showSuccess(passwordInput);
    }
    
    // Validate confirm password
    if (confirmPasswordInput.value.trim() === '') {
      showError(confirmPasswordInput, 'Please confirm your password');
      isValid = false;
    } else if (confirmPasswordInput.value !== passwordInput.value) {
      showError(confirmPasswordInput, 'Passwords do not match');
      isValid = false;
    } else {
      showSuccess(confirmPasswordInput);
    }
    
    // Pet selection section has been removed
    
    // If all validations pass, submit the form
    if (isValid) {
      // Create user object
      const userData = {
        name: nameInput.value.trim(),
        email: emailInput.value.trim(),
        password: passwordInput.value
      };
      
      // Call function from client.js if it exists, otherwise create mock user
      if (typeof handleSignupSubmit === 'function') {
        // Let client.js handle the form submission
        handleSignupSubmit(userData);
      } else {
        // Create mock pending user for testing
        console.log('Creating mock pending user:', userData);
        
        // Store temporary credentials for auto-login after verification
        // In a real application, this would be handled more securely
        const tempCredentials = {
          email: userData.email,
          password: userData.password
        };
        localStorage.setItem('tempCredentials', JSON.stringify(tempCredentials));
        
        // Show verification required notification
        const notificationArea = document.getElementById('notificationArea');
        if (notificationArea) {
          notificationArea.innerHTML = `
            <div class="alert alert-info alert-dismissible fade show" role="alert">
              <strong>Verification Required!</strong> We've sent a verification link to ${userData.email}. Please check your email and verify your account to activate it.
              <button type="button" class="btn-close" data-bs-dismiss="alert" aria-label="Close"></button>
            </div>
          `;
        } else {
          alert(`Verification Required! We've sent a verification link to ${userData.email}. Please check your email and verify your account to activate it.`);
        }
        
        // Clear the form
        document.getElementById('signupForm').reset();
        
        // Disable the submit button for a few seconds to prevent multiple submissions
        const submitButton = document.querySelector('.signup-btn');
        if (submitButton) {
          submitButton.disabled = true;
          submitButton.textContent = 'Verification Email Sent';
          setTimeout(() => {
            submitButton.disabled = false;
            submitButton.textContent = 'Create Account';
          }, 5000);
        }
      }
    }
  });
});
