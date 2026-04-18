const express = require('express');
const router = express.Router();
const publicController = require('../controllers/public.controller');
const subscriptionPlanController = require('../controllers/subscriptionPlan.controller');

// Business/Tenant routes
router.get('/businesses', publicController.getAllBusinesses);
router.get('/businesses/:id', publicController.getBusinessById);

// Branch routes (accessible only through businesses)
router.get('/businesses/:businessId/branches', publicController.getBranchesByBusiness);
router.get('/businesses/:businessId/branches/:branchId', publicController.getBranchById);

// Car routes (accessible through business/branch hierarchy)
router.get('/businesses/:businessId/cars', publicController.getCarsByBusiness);
router.get('/businesses/:businessId/branches/:branchId/cars', publicController.getCarsByBranch);
router.get('/businesses/:businessId/branches/:branchId/cars/:carId', publicController.getCarById);

// Subscription Plan routes
router.get('/subscription-plans', subscriptionPlanController.getAllPlans);
router.get('/subscription-plans/:code', subscriptionPlanController.getPlanByCode);

module.exports = router;
