// Change to your deployed backend URL when hosting online
const API_BASE_URL = 'http://localhost:6543/api';

// Helper to show status messages in a <div id="messageBox"></div>
function showMessage(text, isError = false) {
  const box = document.getElementById('messageBox');
  if (!box) {
    alert(text);
    return;
  }
  box.textContent = text;
  box.style.color = isError ? '#b91c1c' : '#15803d';
}

// 1. STUDENT SIGN-UP (matric_no, name, email)
async function handleStudentSignup(event) {
  if (event) event.preventDefault();

  const matric_no = document.getElementById('signupMatric')?.value.trim();
  const name = document.getElementById('signupName')?.value.trim();
  const email = document.getElementById('signupEmail')?.value.trim();

  try {
    const res = await fetch(`${API_BASE_URL}/students/signup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ matric_no, name, email }),
    });
    const data = await res.json();

    if (!res.ok) {
      showMessage(data.message || 'Sign-up failed.', true);
      return;
    }

    // Auto-fill matric_no on complaint form if present
    const complaintMatricInput = document.getElementById('complaintMatric');
    if (complaintMatricInput) complaintMatricInput.value = data.student.matric_no;

    showMessage(`Signed up as ${data.student.full_name} (${data.student.matric_no}).`);
  } catch (err) {
    showMessage('Cannot reach backend server.', true);
  }
}

// 2. CREATE COMPLAINT (Returns generated ticket_id)
async function handleCreateComplaint(event) {
  if (event) event.preventDefault();

  const payload = {
    matric_no: document.getElementById('complaintMatric')?.value.trim(),
    title: document.getElementById('complaintTitle')?.value.trim(),
    description: document.getElementById('complaintDescription')?.value.trim(),
    location: document.getElementById('complaintLocation')?.value.trim(),
    department_id: document.getElementById('complaintDepartment')?.value || null,
  };

  try {
    const res = await fetch(`${API_BASE_URL}/complaints`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json();

    if (!res.ok) {
      showMessage(data.message || 'Could not submit complaint.', true);
      return;
    }

    const ticket = data.complaint.ticket_id;
    showMessage(`Submitted! Your Ticket ID is: ${ticket}`);
    loadAdminComplaints(); // Refresh admin table if on dashboard
  } catch (err) {
    showMessage('Cannot reach backend server.', true);
  }
}

// 3. TRACK SINGLE COMPLAINT BY TICKET ID
async function handleTrackComplaint(event) {
  if (event) event.preventDefault();

  const ticketInput = document.getElementById('trackTicketId')?.value.trim().toUpperCase();
  const resultBox = document.getElementById('trackResult');
  if (!ticketInput) return;

  try {
    const res = await fetch(`${API_BASE_URL}/complaints/${encodeURIComponent(ticketInput)}`);
    const data = await res.json();

    if (!res.ok) {
      if (resultBox) resultBox.innerHTML = `<p style="color:#b91c1c;">${data.message}</p>`;
      return;
    }

    const c = data.complaint;
    if (resultBox) {
      resultBox.innerHTML = `
        <div>
          <strong>Ticket:</strong> ${c.ticket_id} | <strong>Status:</strong> ${c.status}<br/>
          <strong>Title:</strong> ${c.title}<br/>
          <strong>Department:</strong> ${c.department_name || 'Unassigned'}<br/>
          <strong>Details:</strong> ${c.description}
        </div>
      `;
    }
  } catch (err) {
    showMessage('Error tracking ticket.', true);
  }
}

// 4. ADMIN READ ALL COMPLAINTS
async function loadAdminComplaints() {
  const tableBody = document.getElementById('adminComplaintsBody');
  if (!tableBody) return;

  const statusFilter = document.getElementById('filterStatus')?.value || 'all';
  const deptFilter = document.getElementById('filterDepartment')?.value || 'all';

  const query = new URLSearchParams({ status: statusFilter, department_id: deptFilter }).toString();

  try {
    const res = await fetch(`${API_BASE_URL}/complaints?${query}`);
    const data = await res.json();

    if (!res.ok) {
      tableBody.innerHTML = `<tr><td colspan="6">${data.message}</td></tr>`;
      return;
    }

    if (data.complaints.length === 0) {
      tableBody.innerHTML = `<tr><td colspan="6">No complaints found.</td></tr>`;
      return;
    }

    tableBody.innerHTML = data.complaints
      .map(
        (c) => `
        <tr>
          <td><strong>${c.ticket_id}</strong></td>
          <td>${c.matric_no}</td>
          <td>${c.title}</td>
          <td>${c.department_name || 'General'}</td>
          <td>
            <select id="status-${c.ticket_id}">
              <option value="pending" ${c.status === 'pending' ? 'selected' : ''}>pending</option>
              <option value="under_review" ${c.status === 'under_review' ? 'selected' : ''}>under_review</option>
              <option value="in_progress" ${c.status === 'in_progress' ? 'selected' : ''}>in_progress</option>
              <option value="resolved" ${c.status === 'resolved' ? 'selected' : ''}>resolved</option>
              <option value="rejected" ${c.status === 'rejected' ? 'selected' : ''}>rejected</option>
            </select>
            <input type="text" id="note-${c.ticket_id}" placeholder="Update note..." />
          </td>
          <td>
            <button onclick="updateComplaintStatus('${c.ticket_id}')">Save</button>
            <button onclick="deleteComplaintById('${c.ticket_id}')">Delete</button>
          </td>
        </tr>
      `
      )
      .join('');
  } catch (err) {
    tableBody.innerHTML = `<tr><td colspan="6">Failed to load complaints.</td></tr>`;
  }
}

// 5. ADMIN UPDATE COMPLAINT
async function updateComplaintStatus(ticketId) {
  const status = document.getElementById(`status-${ticketId}`)?.value;
  const note = document.getElementById(`note-${ticketId}`)?.value.trim();

  try {
    const res = await fetch(`${API_BASE_URL}/complaints/${encodeURIComponent(ticketId)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status, note }),
    });
    const data = await res.json();

    if (!res.ok) {
      showMessage(data.message || 'Update failed.', true);
      return;
    }

    showMessage(`Updated ${ticketId} to "${data.complaint.status}".`);
    loadAdminComplaints();
  } catch (err) {
    showMessage('Error updating complaint.', true);
  }
}

// 6. ADMIN DELETE COMPLAINT
async function deleteComplaintById(ticketId) {
  if (!confirm(`Delete complaint ${ticketId}?`)) return;

  try {
    const res = await fetch(`${API_BASE_URL}/complaints/${encodeURIComponent(ticketId)}`, {
      method: 'DELETE',
    });
    const data = await res.json();

    if (!res.ok) {
      showMessage(data.message || 'Delete failed.', true);
      return;
    }

    showMessage(data.message);
    loadAdminComplaints();
  } catch (err) {
    showMessage('Error deleting complaint.', true);
  }
}

// Attach listeners automatically if matching form IDs exist on the page
document.addEventListener('DOMContentLoaded', () => {
  document.getElementById('signupForm')?.addEventListener('submit', handleStudentSignup);
  document.getElementById('complaintForm')?.addEventListener('submit', handleCreateComplaint);
  document.getElementById('trackForm')?.addEventListener('submit', handleTrackComplaint);
  document.getElementById('filterStatus')?.addEventListener('change', loadAdminComplaints);
  document.getElementById('filterDepartment')?.addEventListener('change', loadAdminComplaints);
  loadAdminComplaints();
});