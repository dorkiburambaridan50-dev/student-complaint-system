const API_BASE = 'http://localhost:6543/api';
const STUDENT_SESSION_KEY = 'sck_student_session';

function notifyStudent(msg, type = 'success') {
  const box = document.getElementById('studentAlert');
  if (!box) return;
  box.className = `alert alert-${type}`;
  box.textContent = msg;
  box.classList.remove('d-none');
}

function getStudentSession() {
  try {
    return JSON.parse(localStorage.getItem(STUDENT_SESSION_KEY));
  } catch {
    return null;
  }
}

function renderStudentView() {
  const student = getStudentSession();
  const authSec = document.getElementById('studentAuthSection');
  const dashSec = document.getElementById('studentDashboardSection');
  const logoutBtn = document.getElementById('studentLogoutBtn');

  if (student) {
    authSec?.classList.add('d-none');
    dashSec?.classList.remove('d-none');
    logoutBtn?.classList.remove('d-none');

    document.getElementById('studentWelcomeTitle').textContent = `Welcome, ${student.full_name}`;
    document.getElementById('displayMatricNo').textContent = student.matric_no;
    document.getElementById('displayStudentEmail').textContent = student.email;
    document.getElementById('displayAccountStatus').textContent = student.account_status || 'active';

    loadStudentComplaintLog(student.student_id);
  } else {
    authSec?.classList.remove('d-none');
    dashSec?.classList.add('d-none');
    logoutBtn?.classList.add('d-none');
  }
}

// Sign Up -> redirects to Sign In tab after registration
async function handleStudentSignup(e) {
  e.preventDefault();
  const payload = {
    matric_no: document.getElementById('signupMatricNo').value.trim(),
    name: document.getElementById('signupFullName').value.trim(),
    email: document.getElementById('signupEmailAddr').value.trim(),
    password: document.getElementById('signupPassword').value,
  };

  const res = await fetch(`${API_BASE}/students/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json();

  if (!res.ok) return notifyStudent(data.message || 'Sign-up failed.', 'danger');

  document.getElementById('studentSignupForm').reset();
  document.getElementById('loginStudentEmail').value = payload.email;
  document.querySelector('[data-bs-target="#tabLogin"]')?.click();
  notifyStudent('Registration complete! Please sign in with your email and password.', 'success');
}

// Sign In -> redirects to Student Dashboard
async function handleStudentLogin(e) {
  e.preventDefault();
  const email = document.getElementById('loginStudentEmail').value.trim();
  const password = document.getElementById('loginStudentPassword').value;

  const res = await fetch(`${API_BASE}/students/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  const data = await res.json();

  if (!res.ok) return notifyStudent(data.message || 'Invalid credentials.', 'danger');

  localStorage.setItem(STUDENT_SESSION_KEY, JSON.stringify(data.student));
  notifyStudent(`Signed in as ${data.student.full_name} (${data.student.matric_no}).`, 'success');
  renderStudentView();
}

// Request Reset Code
async function handleRequestResetCode() {
  const email = document.getElementById('forgotEmail').value.trim();
  if (!email) return notifyStudent('Enter your registered email first.', 'warning');

  const res = await fetch(`${API_BASE}/students/forgot-password`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email }),
  });
  const data = await res.json();

  if (!res.ok) return notifyStudent(data.message || 'Could not send reset code.', 'danger');

  if (data.reset_code) {
    document.getElementById('forgotCode').value = data.reset_code;
  }
  notifyStudent(`${data.message} Code: ${data.reset_code || 'check email'}`, 'info');
}

// Submit New Password
async function handleResetPassword(e) {
  e.preventDefault();
  const payload = {
    email: document.getElementById('forgotEmail').value.trim(),
    reset_code: document.getElementById('forgotCode').value.trim(),
    new_password: document.getElementById('forgotNewPassword').value,
  };

  const res = await fetch(`${API_BASE}/students/forgot-password`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json();

  if (!res.ok) return notifyStudent(data.message || 'Password reset failed.', 'danger');

  document.getElementById('forgotPasswordForm').reset();
  document.getElementById('loginStudentEmail').value = payload.email;
  document.querySelector('[data-bs-target="#tabLogin"]')?.click();
  notifyStudent(data.message, 'success');
}

// Submit Complaint from Student Dashboard
async function handleStudentComplaintSubmit(e) {
  e.preventDefault();
  const student = getStudentSession();
  if (!student) return;

  const payload = {
    student_id: student.student_id,
    matric_no: student.matric_no,
    name: student.full_name,
    email: student.email,
    department_id: document.getElementById('compDepartment').value,
    location: document.getElementById('compLocation').value.trim(),
    title: document.getElementById('compTitle').value.trim(),
    description: document.getElementById('compDescription').value.trim(),
  };

  const res = await fetch(`${API_BASE}/complaints`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json();

  if (!res.ok) return notifyStudent(data.message || 'Failed to submit complaint.', 'danger');

  document.getElementById('newComplaintForm').reset();
  notifyStudent(`Complaint submitted! Ticket ID: ${data.complaint.ticket_id}`, 'success');
  loadStudentComplaintLog(student.student_id);
}

// Load All Recent & Previous Complaints for Student
async function loadStudentComplaintLog(studentId) {
  const tbody = document.getElementById('studentComplaintsBody');
  if (!tbody) return;

  const res = await fetch(`${API_BASE}/students/${studentId}/complaints`);
  const data = await res.json();

  if (!res.ok || !data.complaints?.length) {
    tbody.innerHTML = `<tr><td colspan="6" class="text-center py-4 text-muted">No complaints submitted yet.</td></tr>`;
    return;
  }

  tbody.innerHTML = data.complaints
    .map((c) => {
      const dateStr = new Date(c.created_at).toLocaleString();
      return `
        <tr>
          <td><strong>${c.ticket_id}</strong></td>
          <td>
            <div class="fw-semibold">${c.title}</div>
            <small class="text-muted">${c.description}</small>
          </td>
          <td>${c.department_name || 'General'}</td>
          <td><span class="badge text-bg-${c.status === 'resolved' ? 'success' : 'warning'}">${c.status}</span></td>
          <td>${dateStr}</td>
          <td>${c.admin_note || 'Awaiting admin review'}</td>
        </tr>
      `;
    })
    .join('');
}

document.addEventListener('DOMContentLoaded', () => {
  document.getElementById('studentSignupForm')?.addEventListener('submit', handleStudentSignup);
  document.getElementById('studentLoginForm')?.addEventListener('submit', handleStudentLogin);
  document.getElementById('sendResetCodeBtn')?.addEventListener('click', handleRequestResetCode);
  document.getElementById('forgotPasswordForm')?.addEventListener('submit', handleResetPassword);
  document.getElementById('newComplaintForm')?.addEventListener('submit', handleStudentComplaintSubmit);
  document.getElementById('studentLogoutBtn')?.addEventListener('click', () => {
    localStorage.removeItem(STUDENT_SESSION_KEY);
    renderStudentView();
  });

  renderStudentView();
});