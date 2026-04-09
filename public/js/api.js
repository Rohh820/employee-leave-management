const API_BASE = '';

async function apiRequest(url, options = {}) {
  try {
    const response = await fetch(API_BASE + url, {
      headers: { 'Content-Type': 'application/json' },
      ...options,
    });
    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.error || 'Something went wrong');
    }
    return data;
  } catch (err) {
    throw err;
  }
}

// Session helpers
function saveSession(user) {
  sessionStorage.setItem('user', JSON.stringify(user));
}

function getSession() {
  const user = sessionStorage.getItem('user');
  return user ? JSON.parse(user) : null;
}

function clearSession() {
  sessionStorage.removeItem('user');
}

function requireAuth(role) {
  const user = getSession();
  if (!user) {
    window.location.href = '/';
    return null;
  }
  if (role && user.role !== role) {
    window.location.href = '/';
    return null;
  }
  return user;
}

function logout() {
  clearSession();
  window.location.href = '/';
}

// Toast notifications
function showToast(message, type = 'info') {
  let container = document.querySelector('.toast-container');
  if (!container) {
    container = document.createElement('div');
    container.className = 'toast-container';
    document.body.appendChild(container);
  }

  const icons = { success: '✅', error: '❌', info: 'ℹ️' };

  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.innerHTML = `
    <span class="toast-icon">${icons[type] || icons.info}</span>
    <span class="toast-message">${message}</span>
  `;

  container.appendChild(toast);

  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateX(60px)';
    toast.style.transition = 'all 0.3s ease';
    setTimeout(() => toast.remove(), 300);
  }, 4000);
}

// Date formatter
function formatDate(dateStr) {
  const d = new Date(dateStr + 'T00:00:00');
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

// Status badge
function statusBadge(status) {
  const labels = { pending: '⏳ Pending', approved: '✅ Approved', rejected: '❌ Rejected' };
  return `<span class="badge badge-${status}">${labels[status] || status}</span>`;
}

// Leave type badge
function typeBadge(type) {
  const labels = { sick: '🏥 Sick', casual: '🌴 Casual' };
  return `<span class="badge badge-${type}">${labels[type] || type}</span>`;
}
