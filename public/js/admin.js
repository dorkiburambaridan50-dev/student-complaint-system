const API_BASE_URL = 'http://localhost:6543/api';
const ADMIN_SESSION_KEY = 'sck_logged_in_admin';
const COMPLAINT_STATUSES = ['pending', 'under_review', 'in_progress', 'resolved', 'rejected'];

let adminLoadedComplaints = [];

function showAdminAlert(message, type = 'success') {
  const box = document.getElementById('adminAlert');
  if (!box) return;
  box.className = `alert alert-${type}`;
  box.textContent = message;
  box.classList.remove('d-none');
}

function getAdminSession() {
  try {
    return JSON.parse(localStorage.getItem(ADMIN_SESSION_KEY));
  } catch {
    return null;
  }
}

function requireAdminSession() {
  const admin = getAdminSession();
  if (!admin) {
    window.location.replace('./auth.html?role=admin&mode=login');
    return null;
  }
  return admin;
}

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function renderAdminBadge(admin) {
  const badge = document.getElementById('adminIdentityBadge');
  if (!badge) return;
  const roleLabel = admin.role ? ` • ${admin.role}` : '';
  badge.textContent = `${admin.full_name}${roleLabel}`;
}

function updateAdminStats(list) {
  const total = list.length;
  const resolved = list.filter((c) => c.status === 'resolved').length;
  const open = list.filter((c) =>
    ['pending', 'under_review', 'in_progress'].includes(c.status)
  ).length;

  document.getElementById('adminStatTotal').textContent = total;
  document.getElementById('adminStatOpen').textContent = open;
  document.getElementById('adminStatResolved').textContent = resolved;
}

function getSearchedComplaints() {
  const query = (document.getElementById('adminSearchInput')?.value || '')
    .trim()
    .toLowerCase();

  if (!query) return adminLoadedComplaints;

  return adminLoadedComplaints.filter((c) => {
    const ticket = (c.ticket_id || '').toLowerCase();
    const matric = (c.matric_no || '').toLowerCase();
    const title = (c.title || '').toLowerCase();
    return ticket.includes(query) || matric.includes(query) || title.includes(query);
  });
}

function renderAdminComplaintsTable(complaints) {
  const tbody = document.getElementById('adminComplaintsBody');
  const admin = getAdminSession();
  if (!tbody) return;

  if (!complaints || complaints.length === 0) {
    tbody.innerHTML = `<tr><td colspan="7" class="text-center text-muted py-4">No complaints match the current filter or search.</td></tr>`;
    return;
  }

  tbody.innerHTML = complaints
    .map((c) => {
      const optionsHtml = COMPLAINT_STATUSES.map(
        (st) =>
          `<option value="${st}" ${c.status === st ? 'selected' : ''}>${st}</option>`
      ).join('');

      const canDelete = admin?.role === 'super_admin';
      const safeTicket = escapeHtml(c.ticket_id);

      return `
        <tr>
          <td><strong>${safeTicket}</strong></td>
          <td>${escapeHtml(c.matric_no)}</td>
          <td>${escapeHtml(c.student_name || 'Student')}</td>
          <td>${escapeHtml(c.department_name || 'General')}</td>
          <td>
            <div class="fw-semibold">${escapeHtml(c.title)}</div>
            <small class="text-muted d-block">${escapeHtml(c.location || 'No location')} — ${escapeHtml(c.description)}</small>
            ${
              c.admin_note
                ? `<small class="text-primary d-block mt-1">Current Note: ${escapeHtml(c.admin_note)}</small>`
                : ''
            }
          </td>
          <td>
            <select id="status-${safeTicket}" class="form-select form-select-sm mb-1">
              ${optionsHtml}
            </select>
            <input
              type="text"
              id="note-${safeTicket}"
              class="form-control form-control-sm"
              placeholder="Resolution or progress note..."
              value="${escapeHtml(c.admin_note || '')}"
            />
          </td>
          <td class="text-nowrap">
            <button
              type="button"
              class="btn btn-sm btn-success me-1"
              onclick="saveComplaintRow('${safeTicket}')"
            >
              Save
            </button>
            ${
              canDelete
                ? `<button type="button" class="btn btn-sm btn-outline-danger" onclick="deleteComplaintRow('${safeTicket}')">Delete</button>`
                : ''
            }
          </td>
        </tr>
      `;
    })
    .join('');
}

function applyAdminSearchAndRender() {
  const filtered = getSearchedComplaints();
  updateAdminStats(filtered);
  renderAdminComplaintsTable(filtered);
}

async function fetchAdminComplaints() {
  if (!requireAdminSession()) return;

  const tbody = document.getElementById('adminComplaintsBody');
  const status = document.getElementById('adminFilterStatus')?.value || 'all';
  const department_id = document.getElementById('adminFilterDept')?.value || 'all';
  const params = new URLSearchParams({ status, department_id }).toString();

  try {
    const res = await fetch(`${API_BASE_URL}/complaints?${params}`);
    const data = await res.json();

    if (!res.ok) {
      tbody.innerHTML = `<tr><td colspan="7" class="text-center text-danger py-3">${escapeHtml(data.message || 'Failed to load complaints.')}</td></tr>`;
      return;
    }

    adminLoadedComplaints = data.complaints || [];
    applyAdminSearchAndRender();
  } catch {
    tbody.innerHTML = `<tr><td colspan="7" class="text-center text-danger py-3">Unable to reach backend server.</td></tr>`;
  }
}

async function saveComplaintRow(ticketId) {
  if (!requireAdminSession()) return;

  const statusEl = document.getElementById(`status-${ticketId}`);
  const noteEl = document.getElementById(`note-${ticketId}`);

  const payload = {
    status: statusEl ? statusEl.value : undefined,
    note: noteEl ? noteEl.value.trim() : '',
  };

  try {
    const res = await fetch(`${API_BASE_URL}/complaints/${encodeURIComponent(ticketId)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json();

    if (!res.ok) {
      showAdminAlert(data.message || 'Failed to update complaint.', 'danger');
      return;
    }

    showAdminAlert(`Updated ${ticketId} to "${data.complaint?.status || payload.status}".`, 'success');
    fetchAdminComplaints();
  } catch {
    showAdminAlert('Error saving complaint update.', 'danger');
  }
}

async function deleteComplaintRow(ticketId) {
  const admin = requireAdminSession();
  if (!admin) return;

  if (!confirm(`Delete complaint ${ticketId} permanently?`)) return;

  try {
    const res = await fetch(`${API_BASE_URL}/complaints/${encodeURIComponent(ticketId)}`, {
      method: 'DELETE',
      headers: {
        'x-admin-role': admin.role || '',
      },
    });
    const data = await res.json();

    if (!res.ok) {
      showAdminAlert(data.message || 'Delete failed.', 'danger');
      return;
    }

    showAdminAlert(data.message || `Deleted ${ticketId}.`, 'success');
    fetchAdminComplaints();
  } catch {
    showAdminAlert('Error deleting complaint.', 'danger');
  }
}

async function fetchRegisteredUsers() {
  if (!requireAdminSession()) return;

  const tbody = document.getElementById('adminUsersBody');
  const status = document.getElementById('adminUserStatusFilter')?.value || 'all';
  if (!tbody) return;

  try {
    const res = await fetch(`${API_BASE_URL}/admin/students?status=${encodeURIComponent(status)}`);
    const data = await res.json();

    if (!res.ok) {
      tbody.innerHTML = `<tr><td colspan="6" class="text-center text-danger py-3">${escapeHtml(data.message || 'Failed to load users.')}</td></tr>`;
      return;
    }

    const students = data.students || [];
    if (students.length === 0) {
      tbody.innerHTML = `<tr><td colspan="6" class="text-center text-muted py-4">No registered users found.</td></tr>`;
      return;
    }

    tbody.innerHTML = students
      .map((u) => {
        const isActive = (u.account_status || 'active') === 'active';
        const nextStatus = isActive ? 'inactive' : 'active';
        const btnText = isActive ? 'Set Inactive' : 'Set Active';

        return `
          <tr>
            <td><strong>${escapeHtml(u.matric_no)}</strong></td>
            <td>${escapeHtml(u.full_name)}</td>
            <td>${escapeHtml(u.email)}</td>
            <td>${escapeHtml(u.complaint_count ?? 0)}</td>
            <td>
              <span class="badge text-bg-${isActive ? 'success' : 'secondary'}">
                ${escapeHtml(u.account_status || 'active')}
              </span>
            </td>
            <td>
              <button
                type="button"
                class="btn btn-sm btn-outline-dark"
                onclick="toggleUserStatus(${Number(u.student_id)}, '${nextStatus}')"
              >
                ${btnText}
              </button>
            </td>
          </tr>
        `;
      })
      .join('');
  } catch {
    tbody.innerHTML = `<tr><td colspan="6" class="text-center text-danger py-3">Unable to load registered users.</td></tr>`;
  }
}

async function toggleUserStatus(studentId, account_status) {
  if (!requireAdminSession()) return;

  try {
    const res = await fetch(`${API_BASE_URL}/admin/students/${encodeURIComponent(studentId)}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ account_status }),
    });
    const data = await res.json();

    if (!res.ok) {
      showAdminAlert(data.message || 'Failed to update user status.', 'danger');
      return;
    }

    showAdminAlert(data.message || `User account set to ${account_status}.`, 'success');
    fetchRegisteredUsers();
  } catch {
    showAdminAlert('Error updating user account status.', 'danger');
  }
}

function handleAdminLogout() {
  localStorage.removeItem(ADMIN_SESSION_KEY);
  window.location.replace('./auth.html?role=admin&mode=login');
}

document.addEventListener('DOMContentLoaded', () => {
  const admin = requireAdminSession();
  if (!admin) return;

  renderAdminBadge(admin);
  fetchAdminComplaints();
  fetchRegisteredUsers();

  document.getElementById('adminSearchInput')?.addEventListener('input', applyAdminSearchAndRender);
  document.getElementById('adminClearSearchBtn')?.addEventListener('click', () => {
    const input = document.getElementById('adminSearchInput');
    if (input) input.value = '';
    applyAdminSearchAndRender();
  });
  document.getElementById('adminFilterStatus')?.addEventListener('change', fetchAdminComplaints);
  document.getElementById('adminFilterDept')?.addEventListener('change', fetchAdminComplaints);
  document.getElementById('adminRefreshBtn')?.addEventListener('click', fetchAdminComplaints);
  document.getElementById('adminUserStatusFilter')?.addEventListener('change', fetchRegisteredUsers);
  document.getElementById('adminLogoutBtn')?.addEventListener('click', handleAdminLogout);
});