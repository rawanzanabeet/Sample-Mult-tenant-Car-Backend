const express = require('express');
const router = express.Router({ mergeParams: true });
const adminCarController = require('../controllers/admin-car.controller');
const carInsuranceRoutes = require('./carInsurance.routes');

// GET /api/admin/tenants/:tenantId/branches/:branchId/cars
router.get('/', adminCarController.getAllCars);

// POST /api/admin/tenants/:tenantId/branches/:branchId/cars
router.post('/', adminCarController.createCar);

// GET /api/admin/tenants/:tenantId/branches/:branchId/cars/:carId
router.get('/:carId', adminCarController.getCar);

// PUT /api/admin/tenants/:tenantId/branches/:branchId/cars/:carId
router.put('/:carId', adminCarController.updateCar);

// DELETE /api/admin/tenants/:tenantId/branches/:branchId/cars/:carId
router.delete('/:carId', adminCarController.deleteCar);

// PUT /api/admin/tenants/:tenantId/branches/:branchId/cars/:carId/move
router.put('/:carId/move', adminCarController.moveCarToBranch);

// Insurance routes
// /api/admin/tenants/:tenantId/branches/:branchId/cars/:carId/insurance
router.use('/:carId/insurance', carInsuranceRoutes);

module.exports = router;
