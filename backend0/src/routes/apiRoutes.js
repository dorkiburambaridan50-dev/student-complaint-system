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

router.post('/students/signup', registerStudent);
router.post('/complaints', submitComplaint);
router.post('/admin/signup', registerAdmin);
router.post('/admin/login', loginAdmin);
router.get('/complaints', getAllComplaints);
router.get('/complaints/:ticketId', trackComplaintByTicket);
router.patch('/complaints/:ticketId', updateComplaint);
router.delete('/complaints/:ticketId', deleteComplaint);

module.exports = router;