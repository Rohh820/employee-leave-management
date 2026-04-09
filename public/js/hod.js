// Store all leaves globally for client-side filtering
let allLeaves = [];
let activeFilter = 'all';

document.addEventListener('DOMContentLoaded', () => {
  const user = requireAuth('hod');
  if (!user) return;

  // Set navbar info
  document.getElementById('user-display-name').textContent = user.name;
  document.getElementById('user-display-role').textContent = 'Head of Department';

  loadAllLeaves();
  loadFacultyFilter();

  // Stat card click filtering
  document.querySelectorAll('.stat-card.clickable').forEach(card => {
    card.addEventListener('click', () => {
      // Update active state
      document.querySelectorAll('.stat-card.clickable').forEach(c => c.classList.remove('active'));
      card.classList.add('active');

      activeFilter = card.dataset.filter;
      renderFilteredLeaves();
    });
  });

  // Faculty dropdown filter
  document.getElementById('filter-faculty').addEventListener('change', renderFilteredLeaves);
});

async function loadFacultyFilter() {
  try {
    const facultyList = await apiRequest('/api/faculty-list');
    const select = document.getElementById('filter-faculty');
    facultyList.forEach(f => {
      const option = document.createElement('option');
      option.value = f.id;
      option.textContent = f.name;
      select.appendChild(option);
    });
  } catch (err) {
    console.error('Failed to load faculty filter', err);
  }
}

async function loadAllLeaves() {
  try {
    allLeaves = await apiRequest('/api/leaves');
    updateStats();
    renderFilteredLeaves();
  } catch (err) {
    showToast('Failed to load leave requests', 'error');
  }
}

function updateStats() {
  const pending = allLeaves.filter(l => l.status === 'pending').length;
  const approved = allLeaves.filter(l => l.status === 'approved').length;
  const rejected = allLeaves.filter(l => l.status === 'rejected').length;

  document.getElementById('stat-total-requests').textContent = allLeaves.length;
  document.getElementById('stat-pending').textContent = pending;
  document.getElementById('stat-approved').textContent = approved;
  document.getElementById('stat-rejected').textContent = rejected;
}

function renderFilteredLeaves() {
  const tbody = document.getElementById('leave-requests-body');
  const facultyFilter = document.getElementById('filter-faculty').value;

  let filtered = [...allLeaves];

  // Apply status filter from stat card click
  if (activeFilter !== 'all') {
    filtered = filtered.filter(l => l.status === activeFilter);
  }

  // Apply faculty dropdown filter
  if (facultyFilter) {
    filtered = filtered.filter(l => l.faculty_id == facultyFilter);
  }

  if (filtered.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="8">
          <div class="empty-state">
            <div class="empty-icon">📭</div>
            <p>No leave requests found.</p>
          </div>
        </td>
      </tr>
    `;
    return;
  }

  tbody.innerHTML = filtered.map((leave, index) => `
    <tr style="animation: fadeInUp ${0.1 + index * 0.03}s ease">
      <td style="color: var(--text-primary); font-weight: 500;">${leave.faculty_name}</td>
      <td>${typeBadge(leave.leave_type)}</td>
      <td>${formatDate(leave.start_date)}</td>
      <td>${formatDate(leave.end_date)}</td>
      <td>${leave.num_days} day${leave.num_days > 1 ? 's' : ''}</td>
      <td title="${leave.reason}">${leave.reason.length > 25 ? leave.reason.substring(0, 25) + '…' : leave.reason}</td>
      <td>${statusBadge(leave.status)}</td>
      <td>
        ${leave.status === 'pending' ? `
          <div class="action-btns">
            <button class="btn btn-success" onclick="updateLeave(${leave.id}, 'approved')">✓ Approve</button>
            <button class="btn btn-danger" onclick="updateLeave(${leave.id}, 'rejected')">✗ Reject</button>
          </div>
        ` : '<span style="color: var(--text-muted); font-size: 0.78rem;">—</span>'}
      </td>
    </tr>
  `).join('');
}

async function updateLeave(id, status) {
  try {
    await apiRequest(`/api/leaves/${id}`, {
      method: 'PUT',
      body: JSON.stringify({ status }),
    });
    const action = status === 'approved' ? '✅ Leave approved' : '❌ Leave rejected';
    showToast(action, 'success');
    await loadAllLeaves();
  } catch (err) {
    showToast(err.message, 'error');
  }
}
