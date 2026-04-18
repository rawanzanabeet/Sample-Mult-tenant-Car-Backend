const express = require('express');
const router = express.Router({ mergeParams: true });
const carInsuranceController = require('../controllers/carInsurance.controller');

// GET /api/admin/tenants/:tenantId/branches/:branchId/cars/:carId/insurance
router.get('/', carInsuranceController.getAllInsurance);

// POST /api/admin/tenants/:tenantId/branches/:branchId/cars/:carId/insurance
router.post('/', carInsuranceController.createInsurance);

// GET /api/admin/tenants/:tenantId/branches/:branchId/cars/:carId/insurance/:insuranceId
router.get('/:insuranceId', carInsuranceController.getInsurance);

// PUT /api/admin/tenants/:tenantId/branches/:branchId/cars/:carId/insurance/:insuranceId
router.put('/:insuranceId', carInsuranceController.updateInsurance);

// DELETE /api/admin/tenants/:tenantId/branches/:branchId/cars/:carId/insurance/:insuranceId
router.delete('/:insuranceId', carInsuranceController.deleteInsurance);

module.exports = router;
