const express = require('express');
const router = express.Router({ mergeParams: true });
const adminUserController = require('../controllers/admin-user.controller');

// GET /api/admin/tenants/:tenantId/users
router.get('/', adminUserController.getAllUsers);

// POST /api/admin/tenants/:tenantId/users
router.post('/', adminUserController.createUser);

// GET /api/admin/tenants/:tenantId/users/:userId
router.get('/:userId', adminUserController.getUser);

// PUT /api/admin/tenants/:tenantId/users/:userId
router.put('/:userId', adminUserController.updateUser);

// DELETE /api/admin/tenants/:tenantId/users/:userId
router.delete('/:userId', adminUserController.deleteUser);

module.exports = router;
