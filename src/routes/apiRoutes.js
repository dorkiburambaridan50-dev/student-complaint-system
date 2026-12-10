const express = require('express');
const router = express.Router();
const {
  registerStudent,
  registerAdmin,
  loginAdmin,
  forgotPassword,
  studentSignup,
  studentLogin,
  getStudentComplaints,
  getAllStudentsForAdmin,
  updateStudentStatus,
  submitComplaint,
  trackComplaintByTicket,
  getAllComplaints,
  updateComplaint,
  deleteComplaint,
} = require('../controllers/complaint.controller');

const requireSuperAdmin = (req, res, next) => {
  const adminRole = req.headers['x-admin-role'];

  if (adminRole !== 'super_admin') {
    return res.status(403).json({
      success: false,
      message: 'Only a super_admin can perform this action.',
    });
  }

  next();
};

router.post('/students/signup', registerStudent);
router.post('/complaints', submitComplaint);
router.post('/admin/signup', registerAdmin);
router.post('/admin/login', loginAdmin);
router.post('/students/register', studentSignup);
router.post('/students/login', studentLogin);
router.post('/students/forgot-password', forgotPassword);
router.get('/students/:studentId/complaints', getStudentComplaints);
router.get('/admin/students', getAllStudentsForAdmin);
router.patch('/admin/students/:studentId/status', updateStudentStatus);
router.get('/complaints', getAllComplaints);
router.get('/complaints/:ticketId', trackComplaintByTicket);
router.patch('/complaints/:ticketId', updateComplaint);
router.delete('/complaints/:ticketId', requireSuperAdmin, deleteComplaint);

module.exports = router;