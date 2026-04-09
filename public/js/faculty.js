document.addEventListener('DOMContentLoaded', () => {
  const user = requireAuth('faculty');
  if (!user) return;

  // Set navbar info
  document.getElementById('user-display-name').textContent = user.name;
  document.getElementById('user-display-role').textContent = 'Faculty';

  loadSummary();

  // Apply leave form
  document.getElementById('apply-leave-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = e.target.querySelector('button[type="submit"]');
    const leaveType = document.getElementById('leave-type').value;
    const startDate = document.getElementById('start-date').value;
    const endDate = document.getElementById('end-date').value;
    const reason = document.getElementById('reason').value;

    if (!leaveType || !startDate || !endDate || !reason) {
      return showToast('Please fill in all fields', 'error');
    }

    // Reason validation
    if (!isValidReason(reason)) {
      return showToast('Please enter a valid and meaningful reason for leave', 'error');
    }

    if (new Date(endDate) < new Date(startDate)) {
      return showToast('End date must be after start date', 'error');
    }

    btn.disabled = true;
    btn.innerHTML = '<span class="spinner"></span> Submitting...';

    try {
      await apiRequest('/api/leaves', {
        method: 'POST',
        body: JSON.stringify({
          faculty_id: user.id,
          leave_type: leaveType,
          start_date: startDate,
          end_date: endDate,
          reason,
        }),
      });
      showToast('Leave request submitted successfully!', 'success');
      e.target.reset();
      loadSummary();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      btn.disabled = false;
      btn.textContent = 'Submit Leave Request';
    }
  });
});

async function loadSummary() {
  const user = getSession();
  try {
    const summary = await apiRequest(`/api/leave-summary/${user.id}`);

    document.getElementById('stat-total-remaining').textContent = summary.total_remaining;
    document.getElementById('stat-total-used').textContent = summary.total_used;
    document.getElementById('stat-sick-remaining').textContent = summary.sick_remaining;
    document.getElementById('stat-sick-used').textContent = `${summary.sick_leaves_used} / 5 used`;
    document.getElementById('stat-casual-remaining').textContent = summary.casual_remaining;
    document.getElementById('stat-casual-used').textContent = `${summary.casual_leaves_used} / 10 used`;
  } catch (err) {
    showToast('Failed to load leave summary', 'error');
  }
}

// Validate that the reason is meaningful text
function isValidReason(reason) {
  const trimmed = reason.trim();

  // Must be at least 10 characters
  if (trimmed.length < 10) return false;

  // Must not be only numbers
  if (/^\d+$/.test(trimmed)) return false;

  // Must contain at least 2 words of 3+ letters each (real words)
  const words = trimmed.match(/[a-zA-Z]{3,}/g);
  if (!words || words.length < 2) return false;

  // Must not be a single repeated character (e.g. "aaaaaaaaaa")
  if (/^(.)\1+$/.test(trimmed.replace(/\s/g, ''))) return false;

  return true;
}
