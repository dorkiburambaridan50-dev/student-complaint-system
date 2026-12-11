const API_BASE_URL = 'http://localhost:5000/api';
const STUDENT_SESSION_KEY = 'sck_student_session';
const ADMIN_SESSION_KEY = 'sck_logged_in_admin';

function showAuthAlert(message, type = 'success') {
  const box = document.getElementById('authAlert');
  if (!box) return;
  box.className = `alert alert-${type}`;
  box.textContent = message;
  box.classList.remove('d-none');
}

// 1. STUDENT SIGN-UP -> switches to Student Login tab
async function handleStudentSignup(event) {
  event.preventDefault();

  const payload = {
    matric_no: document.getElementById('stuSignupMatric').value.trim(),
    name: document.getElementById('stuSignupName').value.trim(),
    email: document.getElementById('stuSignupEmail').value.trim(),
    password: document.getElementById('stuSignupPassword').value,
  };

  try {
    const res = await fetch(`${API_BASE_URL}/students/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json();

    if (!res.ok) {
      showAuthAlert(data.message || 'Student registration failed.', 'danger');
      return;
    }

    document.getElementById('studentSignupForm').reset();
    document.getElementById('stuLoginEmail').value = payload.email;
    document.getElementById('studentLoginTabBtn')?.click();
    showAuthAlert('Registration successful! Please sign in with your email and password.', 'success');
  } catch {
    showAuthAlert('Unable to reach backend server.', 'danger');
  }
}

// 2. STUDENT LOGIN -> redirects to student-dashboard.html
async function handleStudentLogin(event) {
  event.preventDefault();

  const email = document.getElementById('stuLoginEmail').value.trim();
  const password = document.getElementById('stuLoginPassword').value;

  try {
    const res = await fetch(`${API_BASE_URL}/students/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    const data = await res.json();

    if (!res.ok) {
      showAuthAlert(data.message || 'Invalid student email or password.', 'danger');
      return;
    }

    localStorage.setItem(STUDENT_SESSION_KEY, JSON.stringify(data.student));
    window.location.href = './student-dashboard.html';
  } catch {
    showAuthAlert('Unable to reach backend server.', 'danger');
  }
}

// 3. FORGOT PASSWORD — STEP A (Request Reset Code)
async function handleSendResetCode() {
  const email = document.getElementById('stuForgotEmail').value.trim();
  if (!email) {
    showAuthAlert('Enter your registered email first.', 'warning');
    return;
  }

  try {
    const res = await fetch(`${API_BASE_URL}/students/forgot-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email }),
    });
    const data = await res.json();

    if (!res.ok) {
      showAuthAlert(data.message || 'Could not generate reset code.', 'danger');
      return;
    }

    if (data.reset_code) {
      document.getElementById('stuForgotCode').value = data.reset_code;
    }
    showAuthAlert(`${data.message} Code: ${data.reset_code || 'check email'}`, 'info');
  } catch {
    showAuthAlert('Unable to reach backend server.', 'danger');
  }
}

// 4. FORGOT PASSWORD — STEP B (Submit New Password)
async function handleResetPassword(event) {
  event.preventDefault();

  const payload = {
    email: document.getElementById('stuForgotEmail').value.trim(),
    reset_code: document.getElementById('stuForgotCode').value.trim(),
    new_password: document.getElementById('stuForgotNewPassword').value,
  };

  try {
    const res = await fetch(`${API_BASE_URL}/students/forgot-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json();

    if (!res.ok) {
      showAuthAlert(data.message || 'Password reset failed.', 'danger');
      return;
    }

    document.getElementById('studentForgotForm').reset();
    document.getElementById('stuLoginEmail').value = payload.email;
    document.getElementById('studentLoginTabBtn')?.click();
    showAuthAlert(data.message, 'success');
  } catch {
    showAuthAlert('Unable to reach backend server.', 'danger');
  }
}

// 5. ADMIN SIGN-UP -> switches to Admin Sign In tab
async function handleAdminSignup(event) {
  event.preventDefault();

  const payload = {
    full_name: document.getElementById('admSignupName').value.trim(),
    email: document.getElementById('admSignupEmail').value.trim(),
    password: document.getElementById('admSignupPassword').value,
    department_id: document.getElementById('admSignupDept').value || null,
  };

  try {
    const res = await fetch(`${API_BASE_URL}/admin/signup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json();

    if (!res.ok) {
      showAuthAlert(data.message || 'Admin registration failed.', 'danger');
      return;
    }

    document.getElementById('adminSignupForm').reset();
    document.getElementById('admLoginEmail').value = payload.email;
    document.getElementById('adminLoginTabBtn')?.click();
    showAuthAlert('Admin account created! Please sign in below.', 'success');
  } catch {
    showAuthAlert('Unable to reach backend server.', 'danger');
  }
}

// 6. ADMIN SIGN-IN -> redirects to admin.html
async function handleAdminLogin(event) {
  event.preventDefault();

  const email = document.getElementById('admLoginEmail').value.trim();
  const password = document.getElementById('admLoginPassword').value;

  try {
    const res = await fetch(`${API_BASE_URL}/admin/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    const data = await res.json();

    if (!res.ok) {
      showAuthAlert(data.message || 'Invalid admin credentials.', 'danger');
      return;
    }

    localStorage.setItem(ADMIN_SESSION_KEY, JSON.stringify(data.admin));
    window.location.href = './admin.html';
  } catch {
    showAuthAlert('Unable to reach backend server.', 'danger');
  }
}

// Initialize URL mode (?mode=signup or ?mode=login) & Form Listeners
document.addEventListener('DOMContentLoaded', () => {
  const params = new URLSearchParams(window.location.search);
  const mode = params.get('mode');
  const role = params.get('role');

  if (role === 'admin') {
    document.getElementById('adminPortalTab')?.click();
    if (mode === 'signup') document.getElementById('adminSignupTabBtn')?.click();
  } else {
    if (mode === 'signup') document.getElementById('studentSignupTabBtn')?.click();
    if (mode === 'login') document.getElementById('studentLoginTabBtn')?.click();
  }

  document.getElementById('studentSignupForm')?.addEventListener('submit', handleStudentSignup);
  document.getElementById('studentLoginForm')?.addEventListener('submit', handleStudentLogin);
  document.getElementById('sendResetCodeBtn')?.addEventListener('click', handleSendResetCode);
  document.getElementById('studentForgotForm')?.addEventListener('submit', handleResetPassword);
  document.getElementById('adminSignupForm')?.addEventListener('submit', handleAdminSignup);
  document.getElementById('adminLoginForm')?.addEventListener('submit', handleAdminLogin);
});