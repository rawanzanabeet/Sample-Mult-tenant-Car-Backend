const express = require('express');
const router = express.Router();
const { getAllCars } = require('../controllers/car.controller');
const authMiddleware = require('../middleware/auth');
const { checkRole, ROLES } = require('../middleware/roleAuth');

// All routes require authentication
router.use(authMiddleware);

// Admin/Owner only - Get all cars in tenant
// GET /api/cars
router.get(
  '/',
  checkRole(ROLES.ADMIN, ROLES.OWNER),
  getAllCars
);

module.exports = router;
