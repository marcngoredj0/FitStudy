async function loadPageContent(page) {
  const container = document.getElementById('page-content');
  const sidebar = document.getElementById('sidebar-placeholder');
  
  container.style.opacity = 0; // fade out

  // Show the appropriate page content based on page name
  const pageElement = document.getElementById(page + 'Page');
  if (pageElement) {
    // Hide all pages
    document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
    // Show the selected page
    pageElement.classList.add('active');

    // Hide sidebar for login page, show for others
    if (page === 'login') {
      sidebar.style.display = 'none';
      container.style.marginLeft = '0';
    } else {
      sidebar.style.display = 'block';
      container.style.marginLeft = '0';
    }
  }

  // Load page-specific data
  if (typeof loadPageData === 'function') {
    loadPageData(page);
  }

  // Fade in
  setTimeout(() => container.style.opacity = 1, 50);

  history.pushState(null, '', '#' + page);
}

// Handle browser back/forward buttons
window.addEventListener('popstate', () => {
  const hash = location.hash.slice(1);
  if (hash) {
    loadPageContent(hash);
  }
});

// Initialize with login page
document.addEventListener('DOMContentLoaded', () => {
  const loginPage = document.getElementById('loginPage');
  if (loginPage) {
    loadPageContent('login');
  }
});