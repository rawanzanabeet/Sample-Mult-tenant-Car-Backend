const express = require('express');
const router = express.Router();
const {
  getAllRoles,
  getRolePermissions,
  getCurrentUserPermissions
} = require('../controllers/role.controller');
const authMiddleware = require('../middleware/auth');

// All role routes require authentication
router.use(authMiddleware);

// Get all available roles and their permissions
router.get('/', getAllRoles);

// Get current user's permissions
router.get('/me/permissions', getCurrentUserPermissions);

// Get specific role permissions
router.get('/:role', getRolePermissions);

module.exports = router;
