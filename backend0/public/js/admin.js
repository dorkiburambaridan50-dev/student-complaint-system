const API_BASE_URL = 'http://localhost:5000/api';
const ADMIN_STORAGE_KEY = 'sck_logged_in_admin';

// UI Helpers
function showAlert(message, type = 'success') {
  const alertBox = document.getElementById('alertBox');
  if (!alertBox) return;
  alertBox.className = `alert alert-${type}`;
  alertBox.textContent = message;
  alertBox.classList.remove('d-none');
}

function getSavedAdmin() {
  try {
    return JSON.parse(localStorage.getItem(ADMIN_STORAGE_KEY));
  } catch {
    return null;
  }
}

function syncAuthView() {
  const admin = getSavedAdmin();
  const authSection = document.getElementById('authSection');
  const dashboardSection = document.getElementById('dashboardSection');
  const sessionBar = document.getElementById('adminSessionBar');
  const badge = document.getElementById('adminBadge');

  if (admin) {
    authSection?.classList.add('d-none');
    dashboardSection?.classList.remove('d-none');
    sessionBar?.classList.remove('d-none');
    if (badge) badge.textContent = `${admin.full_name} (${admin.email})`;
    fetchComplaints();
  } else {
    authSection?.classList.remove('d-none');
    dashboardSection?.classList.add('d-none');
    sessionBar?.classList.add('d-none');
  }
}

// 1. ADMIN SIGNUP
async function handleAdminSignup(event) {
  event.preventDefault();

  const payload = {
    full_name: document.getElementById('signupAdminName').value.trim(),
    email: document.getElementById('signupAdminEmail').value.trim(),
    password: document.getElementById('signupAdminPassword').value,
    department_id: document.getElementById('signupAdminDept').value || null,
  };

  try {
    const res = await fetch(`${API_BASE_URL}/admin/signup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json();

    if (!res.ok) {
      showAlert(data.message || 'Admin signup failed.', 'danger');
      return;
    }

    localStorage.setItem(ADMIN_STORAGE_KEY, JSON.stringify(data.admin));
    showAlert(`Welcome, ${data.admin.full_name}! Admin account created.`, 'success');
    syncAuthView();
  } catch {
    showAlert('Unable to connect to backend server.', 'danger');
  }
}

// 2. ADMIN LOGIN
async function handleAdminLogin(event) {
  event.preventDefault();

  const payload = {
    email: document.getElementById('loginEmail').value.trim(),
    password: document.getElementById('loginPassword').value,
  };

  try {
    const res = await fetch(`${API_BASE_URL}/admin/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json();

    if (!res.ok) {
      showAlert(data.message || 'Invalid credentials.', 'danger');
      return;
    }

    localStorage.setItem(ADMIN_STORAGE_KEY, JSON.stringify(data.admin));
    showAlert(`Logged in as ${data.admin.full_name}.`, 'success');
    syncAuthView();
  } catch {
    showAlert('Unable to connect to backend server.', 'danger');
  }
}

// 3. ADMIN LOGOUT
function handleAdminLogout() {
  localStorage.removeItem(ADMIN_STORAGE_KEY);
  showAlert('You have been logged out.', 'info');
  syncAuthView();
}

// 4. READ & FILTER COMPLAINTS
async function fetchComplaints() {
  if (!getSavedAdmin()) return;

  const tbody = document.getElementById('complaintsTableBody');
  const status = document.getElementById('filterStatus')?.value || 'all';
  const department_id = document.getElementById('filterDepartment')?.value || 'all';

  const params = new URLSearchParams({ status, department_id }).toString();

  try {
    const res = await fetch(`${API_BASE_URL}/complaints?${params}`);
    const data = await res.json();

    if (!res.ok) {
      tbody.innerHTML = `<tr><td colspan="7" class="text-center text-danger">${data.message}</td></tr>`;
      return;
    }

    updateStats(data.complaints);
    renderComplaintsTable(data.complaints);
  } catch {
    tbody.innerHTML = `<tr><td colspan="7" class="text-center text-danger">Failed to load complaints.</td></tr>`;
  }
}

function updateStats(complaints) {
  const totalEl = document.getElementById('statTotal');
  const activeEl = document.getElementById('statActive');
  const resolvedEl = document.getElementById('statResolved');

  const total = complaints.length;
  const resolved = complaints.filter((c) => c.status === 'resolved').length;
  const active = complaints.filter((c) =>
    ['pending', 'under_review', 'in_progress'].includes(c.status)
  ).length;

  if (totalEl) totalEl.textContent = total;
  if (activeEl) activeEl.textContent = active;
  if (resolvedEl) resolvedEl.textContent = resolved;
}

function renderComplaintsTable(complaints) {
  const tbody = document.getElementById('complaintsTableBody');
  if (!tbody) return;

  if (complaints.length === 0) {
    tbody.innerHTML = `<tr><td colspan="7" class="text-center py-4 text-muted">No complaints match this filter.</td></tr>`;
    return;
  }

  tbody.innerHTML = complaints
    .map(
      (c) => `
      <tr>
        <td><strong>${c.ticket_id}</strong></td>
        <td>${c.matric_no}</td>
        <td>${c.student_name || 'N/A'}</td>
        <td>${c.department_name || 'Unassigned'}</td>
        <td>
          <div class="fw-semibold">${c.title}</div>
          <small class="text-muted">${c.location || 'No location'} — ${c.description}</small>
        </td>
        <td><span class="badge text-bg-secondary">${c.status}</span></td>
        <td class="text-nowrap">
          <button
            type="button"
            class="btn btn-sm btn-outline-primary me-1"
            onclick="prefillUpdateForm('${c.ticket_id}', '${c.status}', '${c.department_id || ''}')"
          >
            Edit
          </button>
          <button
            type="button"
            class="btn btn-sm btn-outline-danger"
            onclick="deleteComplaint('${c.ticket_id}')"
          >
            Delete
          </button>
        </td>
      </tr>
    `
    )
    .join('');
}


// Helper to load a row's values into Section 2's Update Form
function prefillUpdateForm(ticketId, status, departmentId) {
  document.getElementById('updateTicketId').value = ticketId;
  document.getElementById('updateStatus').value = status;
  document.getElementById('updateDepartment').value = departmentId;
  document.getElementById('updateNote').focus();
}

// 5. UPDATE COMPLAINT (Status, Department, Note)
async function handleUpdateComplaint(event) {
  event.preventDefault();
  if (!getSavedAdmin()) {
    showAlert('Please log in as admin first.', 'warning');
    return;
  }

  const ticketId = document.getElementById('updateTicketId').value.trim().toUpperCase();
  const payload = {
    status: document.getElementById('updateStatus').value,
    department_id: document.getElementById('updateDepartment').value || undefined,
    note: document.getElementById('updateNote').value.trim(),
  };

  try {
    const res = await fetch(`${API_BASE_URL}/complaints/${encodeURIComponent(ticketId)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json();

    if (!res.ok) {
      showAlert(data.message || 'Update failed.', 'danger');
      return;
    }

    document.getElementById('updateNote').value = '';
    showAlert(`Ticket ${ticketId} updated to "${data.complaint.status}".`, 'success');
    fetchComplaints();
  } catch {
    showAlert('Error updating complaint.', 'danger');
  }
}

// 6. DELETE COMPLAINT
async function deleteComplaint(ticketId) {
  if (!getSavedAdmin()) {
    showAlert('Please log in as admin first.', 'warning');
    return;
  }

  if (!confirm(`Are you sure you want to delete complaint ${ticketId}?`)) return;

  try {
    const res = await fetch(`${API_BASE_URL}/complaints/${encodeURIComponent(ticketId)}`, {
      method: 'DELETE',
    });
    const data = await res.json();

    if (!res.ok) {
      showAlert(data.message || 'Delete failed.', 'danger');
      return;
    }

    showAlert(data.message || `Deleted ${ticketId}.`, 'success');
    fetchComplaints();
  } catch {
    showAlert('Error deleting complaint.', 'danger');
  }
}

// Event Listeners
document.addEventListener('DOMContentLoaded', () => {
  document.getElementById('adminSignupForm')?.addEventListener('submit', handleAdminSignup);
  document.getElementById('adminLoginForm')?.addEventListener('submit', handleAdminLogin);
  document.getElementById('logoutBtn')?.addEventListener('click', handleAdminLogout);
  document.getElementById('updateComplaintForm')?.addEventListener('submit', handleUpdateComplaint);
  document.getElementById('filterStatus')?.addEventListener('change', fetchComplaints);
  document.getElementById('filterDepartment')?.addEventListener('change', fetchComplaints);
  document.getElementById('refreshBtn')?.addEventListener('click', fetchComplaints);

  syncAuthView();
});