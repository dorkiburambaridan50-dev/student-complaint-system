const API_BASE_URL = "http://localhost:5000/api";
const ADMIN_STORAGE_KEY = "sck_logged_in_admin";

// UI Helpers
function showAlert(message, type = "success") {
  const alertBox = document.getElementById("alertBox");
  if (!alertBox) return;
  alertBox.className = `alert alert-${type}`;
  alertBox.textContent = message;
  alertBox.classList.remove("d-none");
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
  const authSection = document.getElementById("authSection");
  const dashboardSection = document.getElementById("dashboardSection");
  const sessionBar = document.getElementById("adminSessionBar");
  const badge = document.getElementById("adminBadge");

  async function loadRegisteredUsers() {
    const tbody = document.getElementById("adminUsersBody");
    if (!tbody || !getSavedAdmin()) return;

    const status = document.getElementById("filterUserStatus")?.value || "all";
    const res = await fetch(
      `${API_BASE_URL}/admin/students?status=${encodeURIComponent(status)}`,
    );
    const data = await res.json();

    if (!res.ok || !data.students?.length) {
      tbody.innerHTML = `<tr><td colspan="6" class="text-center py-3 text-muted">No users found.</td></tr>`;
      return;
    }

    tbody.innerHTML = data.students
      .map((u) => {
        const nextStatus =
          u.account_status === "active" ? "inactive" : "active";
        const btnLabel =
          u.account_status === "active" ? "Set Inactive" : "Set Active";
        return `
        <tr>
          <td><strong>${u.matric_no}</strong></td>
          <td>${u.full_name}</td>
          <td>${u.email}</td>
          <td>${u.complaint_count}</td>
          <td>
            <span class="badge text-bg-${u.account_status === "active" ? "success" : "secondary"}">
              ${u.account_status}
            </span>
          </td>
          <td>
            <button
              type="button"
              class="btn btn-sm btn-outline-dark"
              onclick="toggleStudentAccountStatus(${u.student_id}, '${nextStatus}')"
            >
              ${btnLabel}
            </button>
          </td>
        </tr>
      `;
      })
      .join("");
  }

  async function toggleStudentAccountStatus(studentId, account_status) {
    const res = await fetch(
      `${API_BASE_URL}/admin/students/${studentId}/status`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ account_status }),
      },
    );
    const data = await res.json();
    if (!res.ok)
      return showAlert(
        data.message || "Failed to update user status.",
        "danger",
      );
    showAlert(data.message, "success");
    loadRegisteredUsers();
  }
  if (admin) {
    authSection?.classList.add("d-none");
    dashboardSection?.classList.remove("d-none");
    sessionBar?.classList.remove("d-none");
    if (badge) badge.textContent = `${admin.full_name} (${admin.email})`;
    fetchComplaints();
  } else {
    authSection?.classList.remove("d-none");
    dashboardSection?.classList.add("d-none");
    sessionBar?.classList.add("d-none");
  }
}

const session = JSON.parse(localStorage.getItem('sck_student_session') || 'null');
if (!session) {
  window.location.replace('./auth.html?mode=login');
}
// 1. ADMIN SIGNUP
async function handleAdminSignup(event) {
  event.preventDefault();

  const payload = {
    full_name: document.getElementById("signupAdminName").value.trim(),
    email: document.getElementById("signupAdminEmail").value.trim(),
    password: document.getElementById("signupAdminPassword").value,
    department_id: document.getElementById("signupAdminDept").value || null,
  };

  try {
    const res = await fetch(`${API_BASE_URL}/admin/signup`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json();

    if (!res.ok) {
      showAlert(data.message || "Admin signup failed.", "danger");
      return;
    }

    localStorage.setItem(ADMIN_STORAGE_KEY, JSON.stringify(data.admin));
    showAlert(
      `Welcome, ${data.admin.full_name}! Admin account created.`,
      "success",
    );
    syncAuthView();
  } catch {
    showAlert("Unable to connect to backend server.", "danger");
  }
}

// 2. ADMIN LOGIN
async function handleAdminLogin(event) {
  event.preventDefault();

  const payload = {
    email: document.getElementById("loginEmail").value.trim(),
    password: document.getElementById("loginPassword").value,
  };

  try {
    const res = await fetch(`${API_BASE_URL}/admin/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json();

    if (!res.ok) {
      showAlert(data.message || "Invalid credentials.", "danger");
      return;
    }

    localStorage.setItem(ADMIN_STORAGE_KEY, JSON.stringify(data.admin));
    showAlert(`Logged in as ${data.admin.full_name}.`, "success");
    syncAuthView();
  } catch {
    showAlert("Unable to connect to backend server.", "danger");
  }
}

// 3. ADMIN LOGOUT
function handleAdminLogout() {
  localStorage.removeItem(ADMIN_STORAGE_KEY);
  showAlert("You have been logged out.", "info");
  syncAuthView();
}

// 4. READ & FILTER COMPLAINTS
async function fetchComplaints() {
  if (!getSavedAdmin()) return;

  const tbody = document.getElementById("complaintsTableBody");
  const status = document.getElementById("filterStatus")?.value || "all";
  const department_id =
    document.getElementById("filterDepartment")?.value || "all";

  const params = new URLSearchParams({ status, department_id }).toString();

  try {
    const res = await fetch(`${API_BASE_URL}/complaints?${params}`);
    const data = await res.json();

    if (!res.ok) {
      tbody.innerHTML = `<tr><td colspan="7" class="text-center text-danger">${data.message}</td></tr>`;
      return;
    }

    allLoadedComplaints = data.complaints || [];
    applySearchAndRender();
  } catch {
    tbody.innerHTML = `<tr><td colspan="7" class="text-center text-danger">Failed to load complaints.</td></tr>`;
  }
}

let allLoadedComplaints = [];

function getFilteredComplaints() {
  const query = (document.getElementById("searchComplaintInput")?.value || "")
    .trim()
    .toLowerCase();

  if (!query) return allLoadedComplaints;

  return allLoadedComplaints.filter((c) => {
    const ticket = (c.ticket_id || "").toLowerCase();
    const matric = (c.matric_no || "").toLowerCase();
    const title = (c.title || "").toLowerCase();

    return (
      ticket.includes(query) || matric.includes(query) || title.includes(query)
    );
  });
}

function applySearchAndRender() {
  const filtered = getFilteredComplaints();
  updateStats(filtered);
  renderComplaintsTable(filtered);
}

function renderComplaintsTable(complaints) {
  const tbody = document.getElementById("complaintsTableBody");
  const admin = getSavedAdmin();
  if (!tbody) return;

  if (!complaints || complaints.length === 0) {
    tbody.innerHTML = `<tr><td colspan="7" class="text-center py-4 text-muted">No complaints match this filter.</td></tr>`;
    return;
  }

  const statuses = [
    "pending",
    "under_review",
    "in_progress",
    "resolved",
    "rejected",
  ];

  tbody.innerHTML = complaints
    .map((c) => {
      const optionsHtml = statuses
        .map(
          (st) =>
            `<option value="${st}" ${c.status === st ? "selected" : ""}>${st}</option>`,
        )
        .join("");

      const deleteBtnHtml =
        admin?.role === "super_admin"
          ? `<button type="button" class="btn btn-sm btn-outline-danger" onclick="deleteComplaint('${c.ticket_id}')">Delete</button>`
          : "";

      return `
        <tr>
          <td><strong>${c.ticket_id}</strong></td>
          <td>${c.matric_no}</td>
          <td>${c.student_name || "N/A"}</td>
          <td>${c.department_name || "Unassigned"}</td>
          <td>
            <div class="fw-semibold">${c.title}</div>
            <small class="text-muted d-block">${c.location || "No location"} — ${c.description}</small>
            ${c.admin_note ? `<small class="text-primary d-block mt-1">Current Note: ${c.admin_note}</small>` : ""}
          </td>
          <td>
            <select id="row-status-${c.ticket_id}" class="form-select form-select-sm mb-1">
              ${optionsHtml}
            </select>
            <input
              type="text"
              id="row-note-${c.ticket_id}"
              class="form-control form-control-sm"
              placeholder="Resolution / progress note..."
              value="${(c.admin_note || "").replace(/"/g, "&quot;")}"
            />
          </td>
          <td class="text-nowrap">
            <button
              type="button"
              class="btn btn-sm btn-success me-1"
              onclick="saveRowComplaintUpdate('${c.ticket_id}')"
            >
              Save
            </button>
            ${deleteBtnHtml}
          </td>
        </tr>
      `;
    })
    .join("");
}

async function saveRowComplaintUpdate(ticketId) {
  if (!getSavedAdmin()) {
    showAlert("Please log in as admin first.", "warning");
    return;
  }

  const statusSelect = document.getElementById(`row-status-${ticketId}`);
  const noteInput = document.getElementById(`row-note-${ticketId}`);

  const status = statusSelect ? statusSelect.value : undefined;
  const note = noteInput ? noteInput.value.trim() : "";

  try {
    const res = await fetch(
      `${API_BASE_URL}/complaints/${encodeURIComponent(ticketId)}`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status, note }),
      },
    );

    const data = await res.json();

    if (!res.ok) {
      showAlert(data.message || "Failed to update complaint.", "danger");
      return;
    }

    showAlert(
      `Saved ${ticketId}: status "${data.complaint.status}" & resolution note updated.`,
      "success",
    );
    fetchComplaints();
  } catch {
    showAlert("Unable to reach backend server while saving update.", "danger");
  }
}

async function saveRowComplaintUpdate(ticketId) {
  if (!getSavedAdmin()) {
    showAlert("Please log in as admin first.", "warning");
    return;
  }

  const statusSelect = document.getElementById(`row-status-${ticketId}`);
  const noteInput = document.getElementById(`row-note-${ticketId}`);

  const status = statusSelect ? statusSelect.value : undefined;
  const note = noteInput ? noteInput.value.trim() : "";

  try {
    const res = await fetch(
      `${API_BASE_URL}/complaints/${encodeURIComponent(ticketId)}`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status, note }),
      },
    );

    const data = await res.json();

    if (!res.ok) {
      showAlert(data.message || "Failed to update complaint.", "danger");
      return;
    }

    showAlert(
      `Saved ${ticketId}: status "${data.complaint.status}" & resolution note updated.`,
      "success",
    );
    fetchComplaints();
  } catch {
    showAlert("Unable to reach backend server while saving update.", "danger");
  }
}

async function updateComplaint(req, res) {
  try {
    const ticketId = req.params.ticketId.trim().toUpperCase();
    const { status, department_id, note } = req.body;

    const existingRes = await pool.query(
      "SELECT complaint_id, status, department_id, admin_note, resolved_at FROM complaints WHERE ticket_id = $1",
      [ticketId],
    );

    if (existingRes.rows.length === 0) {
      return res
        .status(404)
        .json({ success: false, message: `Ticket ${ticketId} not found.` });
    }

    const current = existingRes.rows[0];
    const nextStatus = status ? status.trim().toLowerCase() : current.status;
    const nextDeptId =
      department_id !== undefined && department_id !== ""
        ? Number(department_id)
        : current.department_id;
    const nextNote =
      note !== undefined && note !== "" ? note.trim() : current.admin_note;
    const nextResolvedAt =
      nextStatus === "resolved" ? current.resolved_at || new Date() : null;

    const updateSql = `
      UPDATE complaints
      SET status = $1,
          department_id = $2,
          admin_note = $3,
          resolved_at = $4,
          updated_at = CURRENT_TIMESTAMP
      WHERE ticket_id = $5
      RETURNING complaint_id, ticket_id, matric_no, department_id, title, status, admin_note, resolved_at, updated_at;
    `;

    const updated = await pool.query(updateSql, [
      nextStatus,
      nextDeptId,
      nextNote,
      nextResolvedAt,
      ticketId,
    ]);

    return res.status(200).json({
      success: true,
      message: `Ticket ${ticketId} updated to "${nextStatus}".`,
      complaint: updated.rows[0],
    });
  } catch (error) {
    console.error("Error in updateComplaint:", error);
    return res
      .status(500)
      .json({ success: false, message: "Failed to update complaint." });
  }
}

function updateStats(complaints) {
  const totalEl = document.getElementById("statTotal");
  const activeEl = document.getElementById("statActive");
  const resolvedEl = document.getElementById("statResolved");

  const total = complaints.length;
  const resolved = complaints.filter((c) => c.status === "resolved").length;
  const active = complaints.filter((c) =>
    ["pending", "under_review", "in_progress"].includes(c.status),
  ).length;

  if (totalEl) totalEl.textContent = total;
  if (activeEl) activeEl.textContent = active;
  if (resolvedEl) resolvedEl.textContent = resolved;
}

function renderComplaintsTable(complaints) {
  const tbody = document.getElementById("complaintsTableBody");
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
        <td>${c.student_name || "N/A"}</td>
        <td>${c.department_name || "Unassigned"}</td>
        <td>
          <div class="fw-semibold">${c.title}</div>
          <small class="text-muted">${c.location || "No location"} — ${c.description}</small>
        </td>
        <td><span class="badge text-bg-secondary">${c.status}</span></td>
        <td class="text-nowrap">
          <button
            type="button"
            class="btn btn-sm btn-outline-primary me-1"
            onclick="prefillUpdateForm('${c.ticket_id}', '${c.status}', '${c.department_id || ""}')"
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
    `,
    )
    .join("");
}

// Helper to load a row's values into Section 2's Update Form
function prefillUpdateForm(ticketId, status, departmentId) {
  document.getElementById("updateTicketId").value = ticketId;
  document.getElementById("updateStatus").value = status;
  document.getElementById("updateDepartment").value = departmentId;
  document.getElementById("updateNote").focus();
}

// 5. UPDATE COMPLAINT (Status, Department, Note)
async function handleUpdateComplaint(event) {
  event.preventDefault();
  if (!getSavedAdmin()) {
    showAlert("Please log in as admin first.", "warning");
    return;
  }

  const ticketId = document
    .getElementById("updateTicketId")
    .value.trim()
    .toUpperCase();
  const payload = {
    status: document.getElementById("updateStatus").value,
    department_id:
      document.getElementById("updateDepartment").value || undefined,
    note: document.getElementById("updateNote").value.trim(),
  };

  try {
    const res = await fetch(
      `${API_BASE_URL}/complaints/${encodeURIComponent(ticketId)}`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      },
    );
    const data = await res.json();

    if (!res.ok) {
      showAlert(data.message || "Update failed.", "danger");
      return;
    }

    document.getElementById("updateNote").value = "";
    showAlert(
      `Ticket ${ticketId} updated to "${data.complaint.status}".`,
      "success",
    );
    fetchComplaints();
  } catch {
    showAlert("Error updating complaint.", "danger");
  }
}

// 6. DELETE COMPLAINT
async function deleteComplaint(ticketId) {
  if (!getSavedAdmin()) {
    showAlert("Please log in as admin first.", "warning");
    return;
  }

  if (!confirm(`Are you sure you want to delete complaint ${ticketId}?`))
    return;

  try {
    const res = await fetch(
      `${API_BASE_URL}/complaints/${encodeURIComponent(ticketId)}`,
      {
        method: "DELETE",
      },
    );
    const data = await res.json();

    if (!res.ok) {
      showAlert(data.message || "Delete failed.", "danger");
      return;
    }

    showAlert(data.message || `Deleted ${ticketId}.`, "success");
    fetchComplaints();
  } catch {
    showAlert("Error deleting complaint.", "danger");
  }
}

// Event Listeners
document.addEventListener("DOMContentLoaded", () => {
  document
    .getElementById("adminSignupForm")
    ?.addEventListener("submit", handleAdminSignup);
  document
    .getElementById("adminLoginForm")
    ?.addEventListener("submit", handleAdminLogin);
  document
    .getElementById("logoutBtn")
    ?.addEventListener("click", handleAdminLogout);
  document
    .getElementById("updateComplaintForm")
    ?.addEventListener("submit", handleUpdateComplaint);
  document
    .getElementById("filterStatus")
    ?.addEventListener("change", fetchComplaints);
  document
    .getElementById("filterDepartment")
    ?.addEventListener("change", fetchComplaints);
  document
    .getElementById("refreshBtn")
    ?.addEventListener("click", fetchComplaints);
  document
    .getElementById("searchComplaintInput")
    ?.addEventListener("input", applySearchAndRender);
  document.getElementById("clearSearchBtn")?.addEventListener("click", () => {
    const input = document.getElementById("searchComplaintInput");
    if (input) input.value = "";
    applySearchAndRender();
  });

  syncAuthView();
});
