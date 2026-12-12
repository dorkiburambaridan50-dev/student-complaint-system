const API_BASE_URL = 'http://localhost:6543/api';
const STUDENT_SESSION_KEY = 'sck_student_session';

function showStudentAlert(message, type = 'success') {
  const box = document.getElementById('studentAlert');
  if (!box) return;
  box.className = `alert alert-${type}`;
  box.textContent = message;
  box.classList.remove('d-none');
}

function getStudentSession() {
  try {
    return JSON.parse(localStorage.getItem(STUDENT_SESSION_KEY));
  } catch {
    return null;
  }
}

function requireStudentSession() {
  const student = getStudentSession();
  if (!student) {
    window.location.replace('./auth.html?mode=login');
    return null;
  }
  return student;
}

function formatStatusBadge(status) {
  const normalized = (status || 'pending').toLowerCase();
  if (normalized === 'resolved') return 'success';
  if (normalized === 'rejected') return 'danger';
  if (normalized === 'in_progress' || normalized === 'under_review') return 'info';
  return 'warning';
}

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function renderStudentProfile(student) {
  document.getElementById('studentGreeting').textContent = `Welcome, ${student.full_name}`;
  document.getElementById('studentMatricDisplay').textContent = student.matric_no;
  document.getElementById('studentEmailDisplay').textContent = student.email;

  const badge = document.getElementById('studentStatusBadge');
  if (badge) {
    const accStatus = student.account_status || 'active';
    badge.textContent = accStatus;
    badge.className = `badge text-bg-${accStatus === 'active' ? 'success' : 'secondary'}`;
  }
}

async function loadStudentComplaintLog(studentId) {
  const tbody = document.getElementById('studentComplaintLogBody');
  if (!tbody) return;

  try {
    const res = await fetch(`${API_BASE_URL}/students/${encodeURIComponent(studentId)}/complaints`);
    const data = await res.json();

    if (!res.ok) {
      tbody.innerHTML = `<tr><td colspan="6" class="text-center text-danger py-3">${escapeHtml(data.message || 'Failed to load complaints.')}</td></tr>`;
      return;
    }

    const complaints = data.complaints || [];
    if (complaints.length === 0) {
      tbody.innerHTML = `<tr><td colspan="6" class="text-center text-muted py-4">You have not submitted any complaints yet.</td></tr>`;
      return;
    }

    tbody.innerHTML = complaints
      .map((c) => {
        const submittedDate = c.created_at ? new Date(c.created_at).toLocaleString() : 'N/A';
        const badgeClass = formatStatusBadge(c.status);
        return `
          <tr>
            <td><strong>${escapeHtml(c.ticket_id)}</strong></td>
            <td>
              <div class="fw-semibold">${escapeHtml(c.title)}</div>
              <small class="text-muted d-block">${escapeHtml(c.description)}</small>
              ${c.location ? `<small class="text-secondary">Location: ${escapeHtml(c.location)}</small>` : ''}
            </td>
            <td>${escapeHtml(c.department_name || 'General')}</td>
            <td><span class="badge text-bg-${badgeClass}">${escapeHtml(c.status)}</span></td>
            <td class="text-nowrap">${escapeHtml(submittedDate)}</td>
            <td>${escapeHtml(c.admin_note || 'Pending admin review')}</td>
          </tr>
        `;
      })
      .join('');
  } catch {
    tbody.innerHTML = `<tr><td colspan="6" class="text-center text-danger py-3">Unable to connect to backend server.</td></tr>`;
  }
}

async function handleLodgeComplaint(event) {
  event.preventDefault();
  const student = requireStudentSession();
  if (!student) return;

  const payload = {
    student_id: student.student_id,
    matric_no: student.matric_no,
    name: student.full_name,
    email: student.email,
    department_id: document.getElementById('complaintDepartment').value,
    location: document.getElementById('complaintLocation').value.trim(),
    title: document.getElementById('complaintTitle').value.trim(),
    description: document.getElementById('complaintDescription').value.trim(),
  };

  try {
    const res = await fetch(`${API_BASE_URL}/complaints`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json();

    if (!res.ok) {
      showStudentAlert(data.message || 'Could not submit complaint.', 'danger');
      return;
    }

    const ticketId = data.complaint?.ticket_id || data.ticket_id || 'Generated';
    document.getElementById('lodgeComplaintForm').reset();
    showStudentAlert(`Complaint submitted! Your Ticket ID is ${ticketId}.`, 'success');
    loadStudentComplaintLog(student.student_id);
  } catch {
    showStudentAlert('Unable to reach backend server while submitting complaint.', 'danger');
  }
}

async function handleTrackTicket(event) {
  event.preventDefault();
  const ticketId = document.getElementById('trackTicketInput').value.trim().toUpperCase();
  const resultBox = document.getElementById('trackedTicketResult');
  if (!ticketId || !resultBox) return;

  try {
    const res = await fetch(`${API_BASE_URL}/complaints/${encodeURIComponent(ticketId)}`);
    const data = await res.json();

    resultBox.classList.remove('d-none');

    if (!res.ok) {
      resultBox.innerHTML = `<div class="alert alert-warning mb-0">${escapeHtml(data.message || 'Ticket not found.')}</div>`;
      return;
    }

    const c = data.complaint || data;
    const badgeClass = formatStatusBadge(c.status);
    resultBox.innerHTML = `
      <div class="border rounded bg-light p-3">
        <div class="d-flex justify-content-between align-items-center mb-1">
          <strong>Ticket: ${escapeHtml(c.ticket_id)}</strong>
          <span class="badge text-bg-${badgeClass}">${escapeHtml(c.status)}</span>
        </div>
        <div class="fw-semibold">${escapeHtml(c.title)}</div>
        <div class="text-secondary small mt-1">${escapeHtml(c.description)}</div>
        <div class="small mt-2">
          <strong>Resolution Note:</strong> ${escapeHtml(c.admin_note || 'No update note yet.')}
        </div>
      </div>
    `;
  } catch {
    resultBox.classList.remove('d-none');
    resultBox.innerHTML = `<div class="alert alert-danger mb-0">Error looking up ticket.</div>`;
  }
}

function handleStudentSignOut() {
  localStorage.removeItem(STUDENT_SESSION_KEY);
  window.location.replace('./auth.html?mode=login');
}

document.addEventListener('DOMContentLoaded', () => {
  const student = requireStudentSession();
  if (!student) return;

  renderStudentProfile(student);
  loadStudentComplaintLog(student.student_id);

  document.getElementById('lodgeComplaintForm')?.addEventListener('submit', handleLodgeComplaint);
  document.getElementById('trackTicketForm')?.addEventListener('submit', handleTrackTicket);
  document.getElementById('refreshStudentLogBtn')?.addEventListener('click', () =>
    loadStudentComplaintLog(student.student_id)
  );
  document.getElementById('studentSignOutBtn')?.addEventListener('click', handleStudentSignOut);
});