// Prioritizing this with DOMContentLoaded to override any window.onload conflicts

// Global timeout to prevent page unresponsiveness
const SAFETY_TIMEOUT = 2000; // 2 seconds max for any operation
let safetyTimer = null;

// Set up safety mechanism against page freezing
function setupSafetyTimeout() {
    // Clear any existing timeout
    if (safetyTimer) clearTimeout(safetyTimer);
    
    // Set new timeout
    safetyTimer = setTimeout(() => {
        console.warn('Safety timeout triggered - operation taking too long');
        // Force UI to be responsive
        const profileContent = document.getElementById('profile-content');
        const notLoggedIn = document.getElementById('not-logged-in');
        
        if (notLoggedIn) notLoggedIn.style.display = 'block';
        if (profileContent) profileContent.style.display = 'none';
    }, SAFETY_TIMEOUT);
}

// Clear the safety timeout
function clearSafetyTimeout() {
    if (safetyTimer) {
        clearTimeout(safetyTimer);
        safetyTimer = null;
    }
}

// Function to initialize profile from localStorage - optimized for performance
function initializeProfileFromLocalStorage() {
    try {
        // Set safety timeout
        setupSafetyTimeout();
        
        const storedUser = localStorage.getItem('user');
        
        // First handle the case when no user is found
        if (!storedUser) {
            console.log('No user found in localStorage. Showing login screen immediately.');
            const profileContent = document.getElementById('profile-content');
            const notLoggedIn = document.getElementById('not-logged-in');
            
            if (profileContent) profileContent.style.display = 'none';
            if (notLoggedIn) notLoggedIn.style.display = 'block';
            
            // Clear safety timeout
            clearSafetyTimeout();
            return false;
        }
        
        // User is found, continue with normal flow
        const userData = JSON.parse(storedUser);
        console.log('User detected in localStorage:', userData.name);
        
        // Make sure AppState has the user data - but don't block UI
        setTimeout(() => {
            if (typeof AppState !== 'undefined') {
                AppState.isAuthenticated = true;
                AppState.user = userData;
            }
        }, 0);
        
        // Immediately update UI without delay
        const profileContent = document.getElementById('profile-content');
        const notLoggedIn = document.getElementById('not-logged-in');
        
        if (notLoggedIn) notLoggedIn.style.display = 'none';
        if (profileContent) {
            profileContent.style.display = 'block';
            
            // Basic display update - minimal operation to prevent freezing
            const userName = document.getElementById('user-name');
            const userEmail = document.getElementById('user-email');
            
            if (userName) userName.textContent = userData.name || 'User';
            if (userEmail) userEmail.textContent = userData.email || '';
            
            // Schedule the full UI update for later to prevent page freezing
            setTimeout(() => {
                clearSafetyTimeout(); // Clear safety timeout before complex operation
                
                if (typeof updateProfileUI === 'function') {
                    try {
                        updateProfileUI(userData);
                    } catch (e) {
                        console.error('Error in updateProfileUI:', e);
                    }
                }
            }, 100);
        }
        
        // Clear safety timeout
        clearSafetyTimeout();
        return true;
    } catch (error) {
        console.error('Error in initializeProfileFromLocalStorage:', error);
        // Show login screen if there's an error with the stored user data
        const profileContent = document.getElementById('profile-content');
        const notLoggedIn = document.getElementById('not-logged-in');
        
        if (profileContent) profileContent.style.display = 'none';
        if (notLoggedIn) notLoggedIn.style.display = 'block';
        
        // Clear safety timeout
        clearSafetyTimeout();
        return false;
    }
}

// Debug helper function - simplified
function debugDisplayUserData() {
    try {
        const storedUser = localStorage.getItem('user');
        if (storedUser) {
            const parsed = JSON.parse(storedUser);
            console.log('User data found:', parsed.name, parsed.email);
        } else {
            console.log('No user data in localStorage');
        }
    } catch (e) {
        console.error('Error in debugDisplayUserData:', e.message);
    }
}

// This function will force the page to load correctly, even if window.onload has conflicts
document.addEventListener('DOMContentLoaded', function() {
    try {
        console.log('DOMContentLoaded: Initializing user profile');
        
        // Set safety timeout
        setupSafetyTimeout();
        
        // First check if user is logged in and initialize from localStorage
        const isLoggedIn = initializeProfileFromLocalStorage();
        
        // Only run the rest of the initialization if we have a logged-in user
        if (isLoggedIn && typeof updateAllUserUI === 'function') {
            // Schedule full UI update with a slight delay to prevent blocking
            setTimeout(() => {
                try {
                    updateAllUserUI();
                } catch (e) {
                    console.error('Error in updateAllUserUI:', e);
                }
            }, 200);
            
            // Set up event listeners with minimal overhead
            setTimeout(() => {
                try {
                    const settingsBtn = document.getElementById('settings-btn');
                    const settingsNavItem = document.querySelector('.profile-nav-item[href="#settings-tab"]');
                    
                    if (settingsBtn) {
                        settingsBtn.addEventListener('click', function() {
                            if (typeof showSettingsTab === 'function') showSettingsTab();
                            // Use setTimeout for UI updates to prevent freezing
                            setTimeout(() => {
                                if (typeof updateAllUserUI === 'function') updateAllUserUI();
                            }, 10);
                        });
                    }
                    
                    if (settingsNavItem) {
                        settingsNavItem.addEventListener('click', function() {
                            // Use setTimeout for UI updates to prevent freezing
                            setTimeout(() => {
                                if (typeof updateAllUserUI === 'function') updateAllUserUI();
                            }, 10);
                        });
                    }
                } catch (e) {
                    console.error('Error setting up event listeners:', e);
                }
            }, 300);
        }
        
        // Clear safety timeout at the end of initialization
        clearSafetyTimeout();
    } catch (error) {
        console.error('Error during initialization:', error.message);
        
        // Ensure login screen is shown even in case of error
        const profileContent = document.getElementById('profile-content');
        const notLoggedIn = document.getElementById('not-logged-in');
        
        if (profileContent) profileContent.style.display = 'none';
        if (notLoggedIn) notLoggedIn.style.display = 'block';
        
        // Clear safety timeout
        clearSafetyTimeout();
    }
}); 