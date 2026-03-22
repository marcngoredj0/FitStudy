document.addEventListener("DOMContentLoaded", async () => {
    const placeholder = document.getElementById("sidebar-placeholder");
    const res = await fetch("sidebar.html");
    if (!res.ok) throw new Error("Cannot load sidebar.html");
    placeholder.innerHTML = await res.text();

    // Update sidebar user info if user is logged in
    if (typeof updateSidebarUserInfo === 'function') {
        updateSidebarUserInfo();
    }

    // Add sign out button event listener
    const signOutBtn = document.getElementById('signOutBtn');
    if (signOutBtn && typeof signOut === 'function') {
        signOutBtn.addEventListener('click', signOut);
        console.log('Sign out button event listener attached');
    }

    // Make sure nav-items work
    const links = placeholder.querySelectorAll(".nav-item");
    links.forEach(link => {
        link.addEventListener('click', async e => {
            e.preventDefault();
            const page = link.getAttribute('data-page');
            if (page) {
                // Check if user is logged in for protected pages
                if (page !== 'login' && !currentUser) {
                    showNotification('Please login first', 'error');
                    loadPageContent('login');
                    return;
                }
                
                await loadPageContent(page);  // your SPA loader
                links.forEach(l => l.classList.remove('active'));
                link.classList.add('active');
            }
        });
    });
});

// Helper function to show notifications (if not already defined)
if (typeof showNotification === 'undefined') {
    function showNotification(message, type = 'info') {
        console.log(`${type}: ${message}`);
    }
}