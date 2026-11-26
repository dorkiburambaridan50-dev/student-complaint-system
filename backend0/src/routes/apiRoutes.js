const express = require('express');
const router = express.Router();
const {
  registerStudent,
  registerAdmin,
  loginAdmin,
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
router.get('/complaints', getAllComplaints);
router.get('/complaints/:ticketId', trackComplaintByTicket);
router.patch('/complaints/:ticketId', updateComplaint);
router.delete('/complaints/:ticketId', requireSuperAdmin, deleteComplaint);

module.exports = router;