document.addEventListener('DOMContentLoaded', () => {
  const user = requireAuth('faculty');
  if (!user) return;

  // Set navbar info
  document.getElementById('user-display-name').textContent = user.name;
  document.getElementById('user-display-role').textContent = 'Faculty';

  loadLeaveHistory();
});

async function loadLeaveHistory() {
  const user = getSession();
  const tbody = document.getElementById('leave-history-body');

  try {
    const leaves = await apiRequest(`/api/leaves?faculty_id=${user.id}`);

    if (leaves.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="7">
            <div class="empty-state">
              <div class="empty-icon">📋</div>
              <p>No leave requests found. Go back to the dashboard to apply for leave.</p>
            </div>
          </td>
        </tr>
      `;
      return;
    }

    tbody.innerHTML = leaves.map((leave, index) => `
      <tr style="animation: fadeInUp ${0.1 + index * 0.05}s ease">
        <td>${index + 1}</td>
        <td>${typeBadge(leave.leave_type)}</td>
        <td>${formatDate(leave.start_date)}</td>
        <td>${formatDate(leave.end_date)}</td>
        <td>${leave.num_days} day${leave.num_days > 1 ? 's' : ''}</td>
        <td title="${leave.reason}">${leave.reason.length > 30 ? leave.reason.substring(0, 30) + '…' : leave.reason}</td>
        <td>${statusBadge(leave.status)}</td>
      </tr>
    `).join('');
  } catch (err) {
    showToast('Failed to load leave history', 'error');
  }
}
