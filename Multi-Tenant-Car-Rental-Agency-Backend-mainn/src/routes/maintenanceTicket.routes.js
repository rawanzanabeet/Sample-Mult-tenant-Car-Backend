const express = require('express');
const router = express.Router();
const { getMyTickets } = require('../controllers/maintenanceTicket.controller');
const authMiddleware = require('../middleware/auth');
const { checkRole, ROLES } = require('../middleware/roleAuth');

router.use(authMiddleware);

// GET /api/maintenance-tickets/my-tickets
// Operations staff can view all tickets assigned to them
router.get(
  '/my-tickets',
  checkRole(ROLES.OPERATIONS_STAFF, ROLES.BRANCH_MANAGER, ROLES.OWNER, ROLES.ADMIN),
  getMyTickets
);

module.exports = router;
