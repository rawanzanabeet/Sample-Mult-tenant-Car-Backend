const express = require('express');
const router = express.Router();
const {
  getAllBranches,
  getBranchById,
  createBranch,
  updateBranch,
  deleteBranch,
  getBranchesByStatus,
  getMainBranch,
  getMyBranch
} = require('../controllers/branch.controller');
const {
  getCarsByBranch,
  getCarById,
  createCar,
  updateCar,
  deleteCar,
  addCarImages,
  deleteCarImage,
  setMainImage,
  moveCarToBranch,
  bulkImportCars
} = require('../controllers/car.controller');
const { getCarHealth, createCarHealth } = require('../controllers/carHealth.controller');
const {
  createTicket,
  getTickets,
  getTicketById,
  updateTicket,
  updateTicketStatus
} = require('../controllers/maintenanceTicket.controller');
const {
  getAllInsurance,
  getInsurance,
  createInsurance,
  updateInsurance,
  deleteInsurance
} = require('../controllers/carInsurance.controller');
const authMiddleware = require('../middleware/auth');
const { checkPermission, checkRole, ROLES } = require('../middleware/roleAuth');
const { checkBranchAccess, checkBranchManagementAccess } = require('../middleware/branchAccess');
const { handleCarImagesUpload } = require('../middleware/uploadCarImages');
const { handleBulkExcelUpload } = require('../middleware/uploadBulkExcel');

// All branch routes require authentication
router.use(authMiddleware);

// Get the branch managed by the current user
router.get('/my-branch', checkPermission('canRead'), getMyBranch);

// Get main branch
router.get('/main', checkPermission('canRead'), getMainBranch);

// Get branches by status
router.get('/status/:status', checkPermission('canRead'), getBranchesByStatus);

// Get all branches
router.get('/', checkPermission('canRead'), getAllBranches);

// Get single branch by ID
router.get('/:id', checkPermission('canRead'), getBranchById);

// Create new branch
router.post('/', checkPermission('canManageBranches'), createBranch);

// Update branch
router.put('/:id', checkPermission('canManageBranches'), updateBranch);

// Delete branch
router.delete('/:id', checkPermission('canManageBranches'), deleteBranch);

// ============================================
// Car routes nested under branches
// ============================================

// Get all cars in a specific branch
// GET /api/branches/:branchId/cars
router.get('/:branchId/cars', getCarsByBranch);

// Get single car by ID in a specific branch
// GET /api/branches/:branchId/cars/:id
router.get('/:branchId/cars/:id', getCarById);

// Bulk import cars from Excel (admin, owner, branch_manager only)
// POST /api/branches/:branchId/cars/bulk
router.post(
  '/:branchId/cars/bulk',
  checkBranchManagementAccess,
  checkBranchAccess,
  handleBulkExcelUpload,
  bulkImportCars
);

// Create new car in a specific branch (admin, owner, branch_manager only)
// POST /api/branches/:branchId/cars
router.post(
  '/:branchId/cars',
  checkBranchManagementAccess,
  checkBranchAccess,
  createCar
);

// Update car in a specific branch (admin, owner, branch_manager only)
// PUT /api/branches/:branchId/cars/:id
router.put(
  '/:branchId/cars/:id',
  checkBranchManagementAccess,
  checkBranchAccess,
  updateCar
);

// Delete car from a specific branch (admin, owner, branch_manager only)
// DELETE /api/branches/:branchId/cars/:id
router.delete(
  '/:branchId/cars/:id',
  checkBranchManagementAccess,
  checkBranchAccess,
  deleteCar
);

// Move car to another branch (admin, owner, branch_manager only)
// PUT /api/branches/:branchId/cars/:id/move
router.put(
  '/:branchId/cars/:id/move',
  checkBranchManagementAccess,
  checkBranchAccess,
  moveCarToBranch
);

// ============================================
// Car Image routes
// ============================================

// Add images to a car
// POST /api/branches/:branchId/cars/:id/images
router.post(
  '/:branchId/cars/:id/images',
  checkBranchManagementAccess,
  checkBranchAccess,
  handleCarImagesUpload,
  addCarImages
);

// Delete a specific image from a car
// DELETE /api/branches/:branchId/cars/:id/images/:imageIndex
router.delete(
  '/:branchId/cars/:id/images/:imageIndex',
  checkBranchManagementAccess,
  checkBranchAccess,
  deleteCarImage
);

// Set a specific image as the main image
// PUT /api/branches/:branchId/cars/:id/images/:imageIndex/main
router.put(
  '/:branchId/cars/:id/images/:imageIndex/main',
  checkBranchManagementAccess,
  checkBranchAccess,
  setMainImage
);

// ============================================
// Car Health routes
// ============================================

// Get health records for a car
// GET /api/branches/:branchId/cars/:id/health
router.get(
  '/:branchId/cars/:id/health',
  getCarHealth
);

// Create a health record for a car
// POST /api/branches/:branchId/cars/:id/health
router.post(
  '/:branchId/cars/:id/health',
  checkBranchManagementAccess,
  checkBranchAccess,
  createCarHealth
);

// ============================================
// Maintenance Ticket routes
// ============================================

// Get all maintenance tickets for a car
// GET /api/branches/:branchId/cars/:id/tickets
router.get(
  '/:branchId/cars/:id/tickets',
  checkRole(ROLES.ADMIN, ROLES.OWNER, ROLES.BRANCH_MANAGER, ROLES.OPERATIONS_STAFF),
  getTickets
);

// Get single maintenance ticket
// GET /api/branches/:branchId/cars/:id/tickets/:ticketId
router.get(
  '/:branchId/cars/:id/tickets/:ticketId',
  checkRole(ROLES.ADMIN, ROLES.OWNER, ROLES.BRANCH_MANAGER, ROLES.OPERATIONS_STAFF),
  getTicketById
);

// Create maintenance ticket (branch manager, owner, admin)
// POST /api/branches/:branchId/cars/:id/tickets
router.post(
  '/:branchId/cars/:id/tickets',
  checkBranchManagementAccess,
  checkBranchAccess,
  createTicket
);

// Update maintenance ticket details (branch manager, owner, admin)
// PUT /api/branches/:branchId/cars/:id/tickets/:ticketId
router.put(
  '/:branchId/cars/:id/tickets/:ticketId',
  checkBranchManagementAccess,
  checkBranchAccess,
  updateTicket
);

// Update maintenance ticket status (ops staff, branch manager, owner, admin)
// PATCH /api/branches/:branchId/cars/:id/tickets/:ticketId/status
router.patch(
  '/:branchId/cars/:id/tickets/:ticketId/status',
  checkRole(ROLES.ADMIN, ROLES.OWNER, ROLES.BRANCH_MANAGER, ROLES.OPERATIONS_STAFF),
  updateTicketStatus
);

// ============================================
// Car Insurance routes
// ============================================

// Get all insurance records for a car
// GET /api/branches/:branchId/cars/:id/insurance
router.get(
  '/:branchId/cars/:id/insurance',
  checkRole(ROLES.ADMIN, ROLES.OWNER, ROLES.BRANCH_MANAGER, ROLES.OPERATIONS_STAFF),
  getAllInsurance
);

// Get single insurance record
// GET /api/branches/:branchId/cars/:id/insurance/:insuranceId
router.get(
  '/:branchId/cars/:id/insurance/:insuranceId',
  checkRole(ROLES.ADMIN, ROLES.OWNER, ROLES.BRANCH_MANAGER, ROLES.OPERATIONS_STAFF),
  getInsurance
);

// Create insurance record (branch manager, owner, admin)
// POST /api/branches/:branchId/cars/:id/insurance
router.post(
  '/:branchId/cars/:id/insurance',
  checkBranchManagementAccess,
  checkBranchAccess,
  createInsurance
);

// Update insurance record (branch manager, owner, admin)
// PUT /api/branches/:branchId/cars/:id/insurance/:insuranceId
router.put(
  '/:branchId/cars/:id/insurance/:insuranceId',
  checkBranchManagementAccess,
  checkBranchAccess,
  updateInsurance
);

// Delete insurance record (branch manager, owner, admin)
// DELETE /api/branches/:branchId/cars/:id/insurance/:insuranceId
router.delete(
  '/:branchId/cars/:id/insurance/:insuranceId',
  checkBranchManagementAccess,
  checkBranchAccess,
  deleteInsurance
);

module.exports = router;
