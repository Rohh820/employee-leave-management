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
    const rawName = document.getElementById('login-name').value.trim().replace(/\s+/g, ' ');
    const password = document.getElementById('login-password').value;

    if (!rawName || !password) {
      return showToast('Please enter full name and password', 'error');
    }

    // Validate FirstName LastName format (exactly two alphabetic words)
    const nameParts = rawName.split(' ');
    if (nameParts.length !== 2) {
      return showToast('Name must be in "FirstName LastName" format (exactly two words)', 'error');
    }
    if (!/^[A-Za-z]+ [A-Za-z]+$/.test(rawName)) {
      return showToast('Name must contain only alphabets (no numbers or special characters)', 'error');
    }

    const name = rawName;

    btn.disabled = true;
    btn.innerHTML = '<span class="spinner"></span> Signing in...';

    try {
      const data = await apiRequest('/api/login', {
        method: 'POST',
        body: JSON.stringify({ name, password }),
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
