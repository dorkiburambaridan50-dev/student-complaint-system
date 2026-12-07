# Student Complaint Kit

A full-stack **Student Complaint & Tracking System** built with **Node.js**, **Express**, **Supabase (PostgreSQL)**, and a **Bootstrap** frontend. Students can register with their matriculation number, name, and email, submit complaints, and track progress using a generated `ticket_id`. Administrators can sign up, log in, filter complaints, update statuses/notes, and manage records.

Features

- **Student Sign-Up & Submission:** Register or submit using `matric_no`, `name`, and `email`, select a department, and receive a unique ticket ID (e.g., `CMP-583920`).
- **Ticket ID Tracking:** Look up complaint status and details using the generated `ticket_id`.
- **Admin Authentication & Role Access:** Dedicated **Admin Signup** and **Admin Login** flow on `admin.html`, with role support (such as `dept_officer` and `super_admin` for delete actions).
- **Full CRUD Management:** View/filter all student complaints, update ticket status/department/notes (`PATCH`), and delete records (`DELETE`).

---

## Project Structure

```text
student-complaint-system/
├── src/
│   ├── config/
│   │   └── db.js                      # Supabase PostgreSQL connection pool
│   ├── controllers/
│   │   └── complaint.controller.js    # Student signup, complaint CRUD & admin auth logic
│   ├── routes/
│   │   └── api.routes.js              # Express API routes & role guard middleware
│   └── server.js                      # Express app entry point
├── index.html                         # Student portal (signup, submit & track)
├── frontend.js                        # Frontend API client for student views
├── admin.html                         # Bootstrap admin dashboard (login, signup & CRUD)
├── admin.js                           # Admin dashboard logic & API calls
├── .env                               # Local environment variables (not committed)
├── .gitignore
├── package.json
└── README.md

API EndpointsMethodEndpointPurposeGET/Health check to confirm the API is runningPOST/api/students/signupRegister or update a student (matric_no, name, email)POST/api/complaintsCreate a complaint and return a generated ticket_idGET/api/complaintsFetch all complaints (supports ?status= and ?department_id=)GET/api/complaints/:ticketIdTrack a single complaint by ticket_idPATCH/api/complaints/:ticketIdUpdate complaint status, department_id, or noteDELETE/api/complaints/:ticketIdDelete a complaint (requires x-admin-role: super_admin)POST/api/admin/signupCreate an admin accountPOST/api/admin/loginLog in an existing admin account
```
