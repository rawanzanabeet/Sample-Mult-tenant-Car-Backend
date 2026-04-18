const { Car, Branch } = require('../models');
const { Op } = require('sequelize');

/**
 * List cars in a branch (Admin only)
 * GET /api/admin/tenants/:tenantId/branches/:branchId/cars
 */
const getAllCars = async (req, res, next) => {
  try {
    const { tenantId, branchId } = req.params;
    const { page = 1, limit = 20, status, search, category } = req.query;
    const offset = (page - 1) * limit;

    const branch = await Branch.findOne({ where: { id: branchId, tenant_id: tenantId } });
    if (!branch) {
      return res.status(404).json({ success: false, message: 'Branch not found.' });
    }

    const whereClause = { tenant_id: tenantId, branch_id: branchId };
    if (status) whereClause.status = status;
    if (category) whereClause.category = category;
    if (search) {
      whereClause[Op.or] = [
        { make: { [Op.like]: `%${search}%` } },
        { model: { [Op.like]: `%${search}%` } },
        { license_plate: { [Op.like]: `%${search}%` } }
      ];
    }

    const { count, rows: cars } = await Car.findAndCountAll({
      where: whereClause,
      limit: parseInt(limit),
      offset: parseInt(offset),
      order: [['created_at', 'DESC']]
    });

    res.status(200).json({
      success: true,
      data: {
        cars,
        pagination: {
          total: count,
          page: parseInt(page),
          limit: parseInt(limit),
          totalPages: Math.ceil(count / limit)
        }
      }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Get a single car (Admin only)
 * GET /api/admin/tenants/:tenantId/branches/:branchId/cars/:carId
 */
const getCar = async (req, res, next) => {
  try {
    const { tenantId, branchId, carId } = req.params;

    const car = await Car.findOne({
      where: { id: carId, tenant_id: tenantId, branch_id: branchId }
    });

    if (!car) {
      return res.status(404).json({ success: false, message: 'Car not found.' });
    }

    res.status(200).json({ success: true, data: car });
  } catch (error) {
    next(error);
  }
};

/**
 * Create a car (Admin only)
 * POST /api/admin/tenants/:tenantId/branches/:branchId/cars
 */
const createCar = async (req, res, next) => {
  try {
    const { tenantId, branchId } = req.params;

    const branch = await Branch.findOne({ where: { id: branchId, tenant_id: tenantId } });
    if (!branch) {
      return res.status(404).json({ success: false, message: 'Branch not found.' });
    }

    const {
      make, model, year, trim, license_plate, vin,
      category, color, fuel_type, transmission, current_mileage,
      description, daily_rate, weekly_rate, monthly_rate,
      allowed_duration, grace_period, overtime_rule_type, overtime_rule_price_per_unit,
      basic_insurance_price, standard_insurance_price, full_insurance_price
    } = req.body;

    if (!make || !model || !year || !license_plate) {
      return res.status(400).json({ success: false, message: 'make, model, year, and license_plate are required.' });
    }

    const existing = await Car.findOne({ where: { tenant_id: tenantId, license_plate } });
    if (existing) {
      return res.status(409).json({ success: false, message: 'A car with this license plate already exists for this tenant.' });
    }

    const car = await Car.create({
      tenant_id: tenantId, branch_id: branchId,
      make, model, year, trim, license_plate, vin,
      category, color, fuel_type, transmission, current_mileage,
      description, daily_rate, weekly_rate, monthly_rate,
      allowed_duration, grace_period, overtime_rule_type, overtime_rule_price_per_unit,
      basic_insurance_price, standard_insurance_price, full_insurance_price,
      status: 'Available'
    });

    res.status(201).json({
      success: true,
      message: 'Car created successfully.',
      data: car
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Update a car (Admin only)
 * PUT /api/admin/tenants/:tenantId/branches/:branchId/cars/:carId
 */
const updateCar = async (req, res, next) => {
  try {
    const { tenantId, branchId, carId } = req.params;

    const car = await Car.findOne({ where: { id: carId, tenant_id: tenantId, branch_id: branchId } });
    if (!car) {
      return res.status(404).json({ success: false, message: 'Car not found.' });
    }

    const allowedFields = [
      'make', 'model', 'year', 'trim', 'vin',
      'category', 'color', 'fuel_type', 'transmission', 'current_mileage',
      'status', 'description', 'daily_rate', 'weekly_rate', 'monthly_rate',
      'allowed_duration', 'grace_period', 'overtime_rule_type', 'overtime_rule_price_per_unit',
      'basic_insurance_price', 'standard_insurance_price', 'full_insurance_price'
    ];

    const updateData = {};
    for (const field of allowedFields) {
      if (req.body[field] !== undefined) {
        updateData[field] = req.body[field];
      }
    }

    if (Object.keys(updateData).length === 0) {
      return res.status(400).json({ success: false, message: 'No valid fields provided for update.' });
    }

    await car.update(updateData);

    res.status(200).json({
      success: true,
      message: 'Car updated successfully.',
      data: car
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Soft-delete a car (Admin only)
 * DELETE /api/admin/tenants/:tenantId/branches/:branchId/cars/:carId
 */
const deleteCar = async (req, res, next) => {
  try {
    const { tenantId, branchId, carId } = req.params;

    const car = await Car.findOne({ where: { id: carId, tenant_id: tenantId, branch_id: branchId } });
    if (!car) {
      return res.status(404).json({ success: false, message: 'Car not found.' });
    }

    await car.update({ status: 'Maintenance' });

    res.status(200).json({
      success: true,
      message: 'Car deactivated successfully.',
      data: { id: car.id, make: car.make, model: car.model, status: car.status }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Move a car to another branch (Admin only)
 * PUT /api/admin/tenants/:tenantId/branches/:branchId/cars/:carId/move
 * Body: { targetBranchId: number }
 */
const moveCarToBranch = async (req, res, next) => {
  try {
    const { tenantId, branchId, carId } = req.params;
    const { targetBranchId } = req.body;

    if (!targetBranchId) {
      return res.status(400).json({ success: false, message: 'targetBranchId is required.' });
    }

    if (parseInt(targetBranchId) === parseInt(branchId)) {
      return res.status(400).json({ success: false, message: 'Car is already in this branch.' });
    }

    const car = await Car.findOne({ where: { id: carId, tenant_id: tenantId, branch_id: branchId } });
    if (!car) {
      return res.status(404).json({ success: false, message: 'Car not found.' });
    }

    if (car.status === 'Rented') {
      return res.status(400).json({ success: false, message: 'Cannot move a car that is currently rented.' });
    }

    if (car.status === 'Reserved') {
      return res.status(400).json({ success: false, message: 'Cannot move a car that has a confirmed reservation.' });
    }

    const targetBranch = await Branch.findOne({ where: { id: targetBranchId, tenant_id: tenantId } });
    if (!targetBranch) {
      return res.status(404).json({ success: false, message: 'Target branch not found.' });
    }

    if (targetBranch.status !== 'active') {
      return res.status(400).json({ success: false, message: 'Cannot move a car to an inactive or temporarily closed branch.' });
    }

    await car.update({ branch_id: targetBranchId });

    res.status(200).json({
      success: true,
      message: `Car moved successfully to ${targetBranch.name}.`,
      data: car
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getAllCars,
  getCar,
  createCar,
  updateCar,
  deleteCar,
  moveCarToBranch
};
