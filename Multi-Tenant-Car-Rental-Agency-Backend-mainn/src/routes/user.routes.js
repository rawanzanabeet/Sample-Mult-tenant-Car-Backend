const express = require('express');
const router = express.Router();
const {
  getAllUsers,
  getUserById,
  createUser,
  updateUser,
  deleteUser,
  getUsersByRole,
  uploadDrivingLicense
} = require('../controllers/user.controller');
const authMiddleware = require('../middleware/auth');
const { checkPermission, ROLES } = require('../middleware/roleAuth');
const { handleDrivingLicenseUpload } = require('../middleware/uploadDrivingLicense');

// All user routes require authentication
router.use(authMiddleware);

// Get all users (requires read permission)
router.get('/', checkPermission('canRead'), getAllUsers);

// Get users by role (requires read permission)
router.get('/role/:role', checkPermission('canRead'), getUsersByRole);

// Get single user by ID (requires read permission)
router.get('/:id', checkPermission('canRead'), getUserById);

// Create new user (requires user management permission)
router.post('/', checkPermission('canManageUsers'), createUser);

// Upload driving license for a user (requires user management permission)
router.put('/:id/driving-license', handleDrivingLicenseUpload, uploadDrivingLicense);

// Update user (requires user management permission)
router.put('/:id', checkPermission('canManageUsers'), updateUser);

// Delete user (requires user management permission)
router.delete('/:id', checkPermission('canManageUsers'), deleteUser);

module.exports = router;
