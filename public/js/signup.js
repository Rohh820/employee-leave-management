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
    const rawName = document.getElementById('signup-name').value.trim().replace(/\s+/g, ' ');
    const email = document.getElementById('signup-email').value.trim().toLowerCase();
    const password = document.getElementById('signup-password').value;
    const role = document.getElementById('signup-role').value;

    if (!rawName || !email || !password || !role) {
      return showToast('Please fill in all fields', 'error');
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
