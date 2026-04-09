document.addEventListener('DOMContentLoaded', () => {
  // If already logged in, redirect
  const existingUser = getSession();
  if (existingUser) {
    window.location.href = existingUser.role === 'hod' ? '/hod.html' : '/faculty.html';
    return;
  }

  document.getElementById('signup-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = e.target.querySelector('button[type="submit"]');
    const name = document.getElementById('signup-name').value.trim();
    const email = document.getElementById('signup-email').value.trim().toLowerCase();
    const password = document.getElementById('signup-password').value;
    const role = document.getElementById('signup-role').value;

    if (!name || !email || !password || !role) {
      return showToast('Please fill in all fields', 'error');
    }

    if (password.length < 6) {
      return showToast('Password must be at least 6 characters', 'error');
    }

    btn.disabled = true;
    btn.innerHTML = '<span class="spinner"></span> Creating account...';

    try {
      await apiRequest('/api/signup', {
        method: 'POST',
        body: JSON.stringify({ name, email, password, role }),
      });
      showToast('Account created successfully! Please sign in.', 'success');
      setTimeout(() => window.location.href = '/', 1500);
    } catch (err) {
      showToast(err.message, 'error');
      btn.disabled = false;
      btn.textContent = 'Create Account';
    }
  });
});
