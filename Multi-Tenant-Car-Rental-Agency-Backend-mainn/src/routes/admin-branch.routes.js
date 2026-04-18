const express = require('express');
const router = express.Router({ mergeParams: true });
const adminBranchController = require('../controllers/admin-branch.controller');
const adminCarRoutes = require('./admin-car.routes');

// GET /api/admin/tenants/:tenantId/branches
router.get('/', adminBranchController.getAllBranches);

// POST /api/admin/tenants/:tenantId/branches
router.post('/', adminBranchController.createBranch);

// GET /api/admin/tenants/:tenantId/branches/:branchId
router.get('/:branchId', adminBranchController.getBranch);

// PUT /api/admin/tenants/:tenantId/branches/:branchId
router.put('/:branchId', adminBranchController.updateBranch);

// DELETE /api/admin/tenants/:tenantId/branches/:branchId
router.delete('/:branchId', adminBranchController.deleteBranch);

// Nested car routes: /api/admin/tenants/:tenantId/branches/:branchId/cars
router.use('/:branchId/cars', adminCarRoutes);

module.exports = router;
