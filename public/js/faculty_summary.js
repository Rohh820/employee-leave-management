document.addEventListener('DOMContentLoaded', () => {
  const user = requireAuth('hod');
  if (!user) return;

  // Set navbar info
  document.getElementById('user-display-name').textContent = user.name;
  document.getElementById('user-display-role').textContent = 'Head of Department';

  loadFacultySummary();
});

async function loadFacultySummary() {
  const tbody = document.getElementById('faculty-leave-body');

  try {
    const summary = await apiRequest('/api/faculty-summary');

    if (summary.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="4">
            <div class="empty-state">
              <div class="empty-icon">📋</div>
              <p>No faculty members found.</p>
            </div>
          </td>
        </tr>
      `;
      return;
    }

    let html = '';

    summary.forEach((faculty, index) => {
      html += `
        <tr style="animation: fadeInUp ${0.1 + index * 0.02}s ease">
          <td style="color: var(--text-primary); font-weight: 500;">${faculty.name}</td>
          <td>${faculty.email}</td>
          <td>
            <span class="badge badge-${faculty.total_used > 0 ? 'pending' : 'approved'}">${faculty.total_used}</span>
          </td>
          <td>
            <span class="badge badge-${faculty.total_remaining <= 3 ? 'rejected' : 'approved'}">${faculty.total_remaining}</span>
          </td>
        </tr>
      `;
    });

    tbody.innerHTML = html;
  } catch (err) {
    showToast('Failed to load faculty leave summary', 'error');
  }
}
