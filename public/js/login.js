document.addEventListener('DOMContentLoaded', () => {
  // Check if already logged in
  const existingUser = getSession();
  if (existingUser) {
    window.location.href = existingUser.role === 'hod' ? '/hod.html' : '/faculty.html';
    return;
  }

  // Unified login form
  document.getElementById('login-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = e.target.querySelector('button[type="submit"]');
    const email = document.getElementById('login-email').value.trim().toLowerCase();
    const password = document.getElementById('login-password').value;

    if (!email || !password) {
      return showToast('Please enter email and password', 'error');
    }

    btn.disabled = true;
    btn.innerHTML = '<span class="spinner"></span> Signing in...';

    try {
      const data = await apiRequest('/api/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      saveSession(data.user);
      showToast('Login successful!', 'success');
      const redirect = data.user.role === 'hod' ? '/hod.html' : '/faculty.html';
      setTimeout(() => window.location.href = redirect, 500);
    } catch (err) {
      showToast(err.message, 'error');
      btn.disabled = false;
      btn.textContent = 'Sign In';
    }
  });
});
