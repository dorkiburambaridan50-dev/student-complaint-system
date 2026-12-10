function generateTicketId() {
  // Generates a random 6-digit number between 100000 and 999999
  const randomSixDigits = Math.floor(100000 + Math.random() * 900000);
  return `CMP-${randomSixDigits}`; // Example: CMP-583920
}

const pool = require("../config/db");

function generateTicketId() {
  const randomSixDigits = Math.floor(100000 + Math.random() * 900000);
  return `CMP-${randomSixDigits}`;
}

// 1. STUDENT SIGN-UP (Register before login)
async function studentSignup(req, res) {
  try {
    const { matric_no, name, email, password } = req.body;

    if (!matric_no || !name || !email || !password) {
      return res.status(400).json({
        success: false,
        message: "matric_no, name, email, and password are required.",
      });
    }

    const cleanMatric = matric_no.trim().toUpperCase();
    const cleanName = name.trim();
    const cleanEmail = email.trim().toLowerCase();

    const existing = await pool.query(
      "SELECT student_id FROM students WHERE LOWER(email) = $1 OR UPPER(matric_no) = $2",
      [cleanEmail, cleanMatric],
    );

    if (existing.rows.length > 0) {
      return res.status(409).json({
        success: false,
        message:
          "An account with this email or matriculation number already exists.",
      });
    }

    const insertSql = `
      INSERT INTO students (matric_no, full_name, email, password, account_status)
      VALUES ($1, $2, $3, $4, 'active')
      RETURNING student_id, matric_no, full_name, email, account_status, created_at;
    `;

    const result = await pool.query(insertSql, [
      cleanMatric,
      cleanName,
      cleanEmail,
      password,
    ]);

    return res.status(201).json({
      success: true,
      message: "Registration successful. You can now sign in with your email.",
      student: result.rows[0],
    });
  } catch (error) {
    console.error("Error in studentSignup:", error);
    return res
      .status(500)
      .json({ success: false, message: "Server error during sign-up." });
  }
}

// 2. STUDENT SIGN-IN (Email + Password)
async function studentLogin(req, res) {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: "Email and password are required.",
      });
    }

    const cleanEmail = email.trim().toLowerCase();

    const result = await pool.query(
      `SELECT student_id, matric_no, full_name, email, account_status, created_at
       FROM students
       WHERE LOWER(email) = $1 AND password = $2`,
      [cleanEmail, password],
    );

    if (result.rows.length === 0) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password.",
      });
    }

    const student = result.rows[0];
    if (student.account_status === "inactive") {
      return res.status(403).json({
        success: false,
        message: "Your student account is inactive. Contact the administrator.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Sign-in successful.",
      student,
    });
  } catch (error) {
    console.error("Error in studentLogin:", error);
    return res
      .status(500)
      .json({ success: false, message: "Server error during sign-in." });
  }
}

// 3. FORGOT PASSWORD (Generates a reset code + resets password when provided)
async function forgotPassword(req, res) {
  try {
    const { email, reset_code, new_password } = req.body;

    if (!email) {
      return res
        .status(400)
        .json({ success: false, message: "Email is required." });
    }

    const cleanEmail = email.trim().toLowerCase();
    const userRes = await pool.query(
      "SELECT student_id, reset_token, reset_expires FROM students WHERE LOWER(email) = $1",
      [cleanEmail],
    );

    if (userRes.rows.length === 0) {
      return res
        .status(404)
        .json({ success: false, message: "No account found with that email." });
    }

    // Step A: Request a reset code
    if (!reset_code && !new_password) {
      const code = String(Math.floor(100000 + Math.random() * 900000));
      const expires = new Date(Date.now() + 15 * 60 * 1000); // 15 minutes

      await pool.query(
        "UPDATE students SET reset_token = $1, reset_expires = $2 WHERE student_id = $3",
        [code, expires, userRes.rows[0].student_id],
      );

      // In production, send `code` via email service; returned here for easy testing
      return res.status(200).json({
        success: true,
        message: "Reset code generated (valid for 15 minutes).",
        reset_code: code,
      });
    }

    // Step B: Verify reset code and set new password
    if (!reset_code || !new_password) {
      return res.status(400).json({
        success: false,
        message: "Provide both reset_code and new_password.",
      });
    }

    const user = userRes.rows[0];
    const isValidCode =
      user.reset_token === String(reset_code).trim() &&
      user.reset_expires &&
      new Date(user.reset_expires) > new Date();

    if (!isValidCode) {
      return res.status(400).json({
        success: false,
        message: "Invalid or expired reset code.",
      });
    }

    await pool.query(
      `UPDATE students
       SET password = $1, reset_token = NULL, reset_expires = NULL
       WHERE student_id = $2`,
      [new_password, user.student_id],
    );

    return res.status(200).json({
      success: true,
      message: "Password updated successfully. You can now sign in.",
    });
  } catch (error) {
    console.error("Error in forgotPassword:", error);
    return res
      .status(500)
      .json({ success: false, message: "Server error in forgot password." });
  }
}

// 4. STUDENT COMPLAINT HISTORY (All recent & previous complaints for one student)
async function getStudentComplaints(req, res) {
  try {
    const studentId = Number(req.params.studentId);

    const sql = `
      SELECT
        c.complaint_id,
        c.ticket_id,
        c.matric_no,
        c.title,
        c.description,
        c.location,
        c.status,
        c.admin_note,
        c.created_at,
        c.updated_at,
        c.resolved_at,
        d.name AS department_name
      FROM complaints c
      LEFT JOIN departments d ON c.department_id = d.department_id
      WHERE c.student_id = $1
      ORDER BY c.created_at DESC;
    `;

    const result = await pool.query(sql, [studentId]);

    return res.status(200).json({
      success: true,
      count: result.rows.length,
      complaints: result.rows,
    });
  } catch (error) {
    console.error("Error in getStudentComplaints:", error);
    return res
      .status(500)
      .json({ success: false, message: "Failed to load student complaints." });
  }
}

// 5. ADMIN VIEW ALL REGISTERED USERS (Active & Inactive)
async function getAllStudentsForAdmin(req, res) {
  try {
    const { status } = req.query; // optional: 'active' or 'inactive'
    let sql = `
      SELECT
        s.student_id,
        s.matric_no,
        s.full_name,
        s.email,
        s.account_status,
        s.created_at,
        COUNT(c.complaint_id)::INT AS complaint_count
      FROM students s
      LEFT JOIN complaints c ON s.student_id = c.student_id
    `;
    const params = [];

    if (status === "active" || status === "inactive") {
      params.push(status);
      sql += ` WHERE s.account_status = $1`;
    }

    sql += ` GROUP BY s.student_id ORDER BY s.created_at DESC;`;

    const result = await pool.query(sql, params);

    return res.status(200).json({
      success: true,
      count: result.rows.length,
      students: result.rows,
    });
  } catch (error) {
    console.error("Error in getAllStudentsForAdmin:", error);
    return res
      .status(500)
      .json({ success: false, message: "Failed to load registered users." });
  }
}

// 6. ADMIN TOGGLE USER STATUS (active / inactive)
async function updateStudentStatus(req, res) {
  try {
    const studentId = Number(req.params.studentId);
    const { account_status } = req.body;

    if (!["active", "inactive"].includes(account_status)) {
      return res.status(400).json({
        success: false,
        message: "account_status must be 'active' or 'inactive'.",
      });
    }

    const result = await pool.query(
      `UPDATE students
       SET account_status = $1
       WHERE student_id = $2
       RETURNING student_id, matric_no, full_name, email, account_status;`,
      [account_status, studentId],
    );

    if (result.rows.length === 0) {
      return res
        .status(404)
        .json({ success: false, message: "Student not found." });
    }

    return res.status(200).json({
      success: true,
      message: `Student account set to ${account_status}.`,
      student: result.rows[0],
    });
  } catch (error) {
    console.error("Error in updateStudentStatus:", error);
    return res
      .status(500)
      .json({ success: false, message: "Failed to update student status." });
  }
}

// 1. Student Sign-Up / Register
async function registerStudent(req, res) {
  try {
    const { matric_no, name, email } = req.body;

    // Basic validation: make sure all three fields exist
    if (!matric_no || !name || !email) {
      return res.status(400).json({
        success: false,
        message: "matric_no, name, and email are all required.",
      });
    }

    // Normalize matric_no and email to avoid duplicate spacing/case issues
    const cleanMatric = matric_no.trim().toUpperCase();
    const cleanName = name.trim();
    const cleanEmail = email.trim().toLowerCase();

    // INSERT ... ON CONFLICT updates the name if the student already registered with that matric_no or email
    const sql = `
      INSERT INTO students (matric_no, full_name, email)
      VALUES ($1, $2, $3)
      ON CONFLICT (matric_no)
      DO UPDATE SET full_name = EXCLUDED.full_name, email = EXCLUDED.email
      RETURNING student_id, matric_no, full_name, email, created_at;
    `;

    // $1, $2, $3 are parameterized placeholders — they protect against SQL injection!
    const result = await pool.query(sql, [cleanMatric, cleanName, cleanEmail]);

    return res.status(201).json({
      success: true,
      message: "Student profile saved successfully.",
      student: result.rows[0],
    });
  } catch (error) {
    console.error("Error in registerStudent:", error);
    return res.status(500).json({
      success: false,
      message: "Server error while registering student.",
    });
  }
}

// 2. Submit a Complaint & Get a Ticket ID
async function submitComplaint(req, res) {
  try {
    const {
      matric_no,
      name,
      email,
      department_id,
      title,
      description,
      location,
    } = req.body;

    if (!matric_no || !title || !description) {
      return res.status(400).json({
        success: false,
        message: "matric_no, title, and description are required.",
      });
    }

    const cleanMatric = matric_no.trim().toUpperCase();

    // Check if student exists; if name & email were sent, ensure student record exists too
    let studentResult = await pool.query(
      "SELECT student_id FROM students WHERE matric_no = $1",
      [cleanMatric],
    );

    let studentId = null;

    if (studentResult.rows.length > 0) {
      studentId = studentResult.rows[0].student_id;
    } else if (name && email) {
      const created = await pool.query(
        `INSERT INTO students (matric_no, full_name, email)
         VALUES ($1, $2, $3)
         ON CONFLICT (matric_no) DO UPDATE SET full_name = EXCLUDED.full_name
         RETURNING student_id`,
        [cleanMatric, name.trim(), email.trim().toLowerCase()],
      );
      studentId = created.rows[0].student_id;
    } else {
      return res.status(404).json({
        success: false,
        message:
          "Student not found. Please sign up first with matric_no, name, and email.",
      });
    }

    const ticketId = generateTicketId();

    const insertComplaintSql = `
      INSERT INTO complaints (ticket_id, student_id, matric_no, department_id, title, description, location)
      VALUES ($1, $2, $3, $4, $5, $6, $7)
      RETURNING complaint_id, ticket_id, matric_no, title, status, created_at;
    `;

    const complaintResult = await pool.query(insertComplaintSql, [
      ticketId,
      studentId,
      cleanMatric,
      department_id || null,
      title.trim(),
      description.trim(),
      location ? location.trim() : null,
    ]);

    return res.status(201).json({
      success: true,
      message: "Complaint submitted! Save your ticket ID to track it later.",
      complaint: complaintResult.rows[0],
    });
  } catch (error) {
    console.error("Error in submitComplaint:", error);
    return res.status(500).json({
      success: false,
      message: "Server error while submitting complaint.",
    });
  }
}

// 3. Track a Complaint Using Its Ticket ID (e.g., GET /api/complaints/CMP-583920)
async function trackComplaintByTicket(req, res) {
  try {
    const ticketId = req.params.ticketId.trim().toUpperCase();

    const sql = `
      SELECT
        c.ticket_id,
        c.matric_no,
        s.full_name AS student_name,
        d.name AS department_name,
        c.title,
        c.description,
        c.location,
        c.status,
        c.created_at
      FROM complaints c
      LEFT JOIN students s ON c.student_id = s.student_id
      LEFT JOIN departments d ON c.department_id = d.department_id
      WHERE c.ticket_id = $1;
    `;

    const result = await pool.query(sql, [ticketId]);

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: `No complaint found with ticket ID ${ticketId}.`,
      });
    }

    return res.status(200).json({
      success: true,
      complaint: result.rows[0],
    });
  } catch (error) {
    console.error("Error in trackComplaintByTicket:", error);
    return res.status(500).json({
      success: false,
      message: "Server error while tracking complaint.",
    });
  }
}

// ADMIN SIGN-UP
async function registerAdmin(req, res) {
  try {
    const { full_name, email, password, department_id, role, created_at } =
      req.body;

    if (!full_name || !email || !password) {
      return res.status(400).json({
        success: false,
        message: "full_name, email, and password are required.",
      });
    }

    const cleanEmail = email.trim().toLowerCase();

    const existing = await pool.query(
      "SELECT admin_id FROM admins WHERE email = $1",
      [cleanEmail],
    );

    if (existing.rows.length > 0) {
      return res.status(409).json({
        success: false,
        message: "An admin account with that email already exists.",
      });
    }

    const insertSql = `
      INSERT INTO admins (full_name, email, password, department_id)
      VALUES ($1, $2, $3, $4)
      RETURNING admin_id, full_name, email, department_id, created_at;
    `;

    const result = await pool.query(insertSql, [
      full_name.trim(),
      cleanEmail,
      password,
      department_id ? Number(department_id) : null,
    ]);

    return res.status(201).json({
      success: true,
      message: "Admin account created successfully.",
      admin: result.rows[0],
    });
  } catch (error) {
    console.error("Error in registerAdmin:", error);
    return res
      .status(500)
      .json({ success: false, message: "Server error during admin signup." });
  }
}

// ADMIN LOGIN
async function loginAdmin(req, res) {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: "email and password are required.",
      });
    }

    const cleanEmail = email.trim().toLowerCase();

    const result = await pool.query(
      `SELECT admin_id, full_name, email, department_id, role
       FROM admins
       WHERE email = $1 AND password = $2`,
      [cleanEmail, password],
    );

    if (result.rows.length === 0) {
      return res.status(401).json({
        success: false,
        message: "Invalid admin email or password.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Admin login successful.",
      admin: result.rows[0],
    });
  } catch (error) {
    console.error("Error in loginAdmin:", error);
    return res
      .status(500)
      .json({ success: false, message: "Server error during admin login." });
  }
}

// READ ALL (for Admin Dashboard, supports optional ?status= and ?department_id=)
async function getAllComplaints(req, res) {
  try {
    const { status, department_id } = req.query;

    let sql = `
      SELECT
        c.complaint_id,
        c.ticket_id,
        c.matric_no,
        s.full_name AS student_name,
        s.email AS student_email,
        c.department_id,
        d.name AS department_name,
        c.title,
        c.description,
        c.location,
        c.status,
        c.created_at
      FROM complaints c
      LEFT JOIN students s ON c.student_id = s.student_id
      LEFT JOIN departments d ON c.department_id = d.department_id
      WHERE 1=1
    `;

    const params = [];

    if (status && status !== "all") {
      params.push(status.trim().toLowerCase());
      sql += ` AND c.status = $${params.length}`;
    }

    if (department_id && department_id !== "all") {
      params.push(Number(department_id));
      sql += ` AND c.department_id = $${params.length}`;
    }

    sql += " ORDER BY c.created_at DESC;";

    const result = await pool.query(sql, params);

    return res.status(200).json({
      success: true,
      count: result.rows.length,
      complaints: result.rows,
    });
  } catch (error) {
    console.error("Error in getAllComplaints:", error);
    return res
      .status(500)
      .json({ success: false, message: "Failed to load complaints." });
  }
}

// UPDATE (Admin updates status, department, or adds a progress note)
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

// DELETE (Remove a complaint by ticketId)
function requireSuperAdmin(req, res, next) {
  const adminRole = req.headers["x-admin-role"];

  if (adminRole !== "super_admin") {
    return res.status(403).json({
      success: false,
      message: "Only a super_admin can delete complaints.",
    });
  }

  next();
}
async function deleteComplaint(req, res) {
  try {
    const ticketId = req.params.ticketId.trim().toUpperCase();

    const deleted = await pool.query(
      "DELETE FROM complaints WHERE ticket_id = $1 RETURNING ticket_id;",
      [ticketId],
    );

    if (deleted.rows.length === 0) {
      return res
        .status(404)
        .json({ success: false, message: `Ticket ${ticketId} not found.` });
    }

    return res.status(200).json({
      success: true,
      message: `Complaint ${deleted.rows[0].ticket_id} deleted.`,
    });
  } catch (error) {
    console.error("Error in deleteComplaint:", error);
    return res
      .status(500)
      .json({ success: false, message: "Failed to delete complaint." });
  }
}

module.exports = {
  studentSignup,
  studentLogin,
  forgotPassword,
  getStudentComplaints,
  getAllStudentsForAdmin,
  updateStudentStatus,
  registerStudent,
  submitComplaint,
  trackComplaintByTicket,
  getAllComplaints,
  updateComplaint,
  deleteComplaint,
  registerAdmin,
  loginAdmin,
};
