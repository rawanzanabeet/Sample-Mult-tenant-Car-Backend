const { CarInsurance, Car, Branch } = require('../models');
const { Op } = require('sequelize');

/**
 * List all insurance records for a car
 * GET /api/admin/tenants/:tenantId/branches/:branchId/cars/:carId/insurance
 * GET /api/branches/:branchId/cars/:id/insurance
 */
const getAllInsurance = async (req, res, next) => {
  try {
    const tenantId = req.tenantId || req.params.tenantId;
    const branchId = req.params.branchId;
    const carId = req.params.carId || req.params.id;
    const { page = 1, limit = 20, coverage_type, search } = req.query;
    const offset = (page - 1) * limit;

    const car = await Car.findOne({
      where: { id: carId, tenant_id: tenantId, branch_id: branchId }
    });
    if (!car) {
      return res.status(404).json({ success: false, message: 'Car not found.' });
    }

    const whereClause = { tenant_id: tenantId, car_id: carId };
    if (coverage_type) whereClause.coverage_type = coverage_type;
    if (search) {
      whereClause[Op.or] = [
        { company_name: { [Op.like]: `%${search}%` } },
        { document_number: { [Op.like]: `%${search}%` } }
      ];
    }

    const { count, rows: insurance } = await CarInsurance.findAndCountAll({
      where: whereClause,
      limit: parseInt(limit),
      offset: parseInt(offset),
      order: [['end_date', 'DESC']]
    });

    res.status(200).json({
      success: true,
      data: {
        insurance,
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
 * Get a single insurance record
 * GET /api/admin/tenants/:tenantId/branches/:branchId/cars/:carId/insurance/:insuranceId
 * GET /api/branches/:branchId/cars/:id/insurance/:insuranceId
 */
const getInsurance = async (req, res, next) => {
  try {
    const tenantId = req.tenantId || req.params.tenantId;
    const branchId = req.params.branchId;
    const carId = req.params.carId || req.params.id;
    const { insuranceId } = req.params;

    const car = await Car.findOne({
      where: { id: carId, tenant_id: tenantId, branch_id: branchId }
    });
    if (!car) {
      return res.status(404).json({ success: false, message: 'Car not found.' });
    }

    const insurance = await CarInsurance.findOne({
      where: { id: insuranceId, tenant_id: tenantId, car_id: carId }
    });

    if (!insurance) {
      return res.status(404).json({ success: false, message: 'Insurance record not found.' });
    }

    res.status(200).json({ success: true, data: insurance });
  } catch (error) {
    next(error);
  }
};

/**
 * Create an insurance record
 * POST /api/admin/tenants/:tenantId/branches/:branchId/cars/:carId/insurance
 * POST /api/branches/:branchId/cars/:id/insurance
 */
const createInsurance = async (req, res, next) => {
  try {
    const tenantId = req.tenantId || req.params.tenantId;
    const branchId = req.params.branchId;
    const carId = req.params.carId || req.params.id;
    const { company_name, document_number, start_date, end_date, coverage_type } = req.body;

    const car = await Car.findOne({
      where: { id: carId, tenant_id: tenantId, branch_id: branchId }
    });
    if (!car) {
      return res.status(404).json({ success: false, message: 'Car not found.' });
    }

    if (!company_name || !document_number || !start_date || !end_date || !coverage_type) {
      return res.status(400).json({
        success: false,
        message: 'company_name, document_number, start_date, end_date, and coverage_type are required.'
      });
    }

    if (!['full', 'third_party'].includes(coverage_type)) {
      return res.status(400).json({
        success: false,
        message: 'coverage_type must be either "full" or "third_party".'
      });
    }

    if (new Date(start_date) >= new Date(end_date)) {
      return res.status(400).json({
        success: false,
        message: 'start_date must be before end_date.'
      });
    }

    const insurance = await CarInsurance.create({
      tenant_id: tenantId,
      car_id: carId,
      company_name,
      document_number,
      start_date,
      end_date,
      coverage_type
    });

    res.status(201).json({
      success: true,
      message: 'Insurance record created successfully.',
      data: insurance
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Update an insurance record
 * PUT /api/admin/tenants/:tenantId/branches/:branchId/cars/:carId/insurance/:insuranceId
 * PUT /api/branches/:branchId/cars/:id/insurance/:insuranceId
 */
const updateInsurance = async (req, res, next) => {
  try {
    const tenantId = req.tenantId || req.params.tenantId;
    const branchId = req.params.branchId;
    const carId = req.params.carId || req.params.id;
    const { insuranceId } = req.params;

    const car = await Car.findOne({
      where: { id: carId, tenant_id: tenantId, branch_id: branchId }
    });
    if (!car) {
      return res.status(404).json({ success: false, message: 'Car not found.' });
    }

    const insurance = await CarInsurance.findOne({
      where: { id: insuranceId, tenant_id: tenantId, car_id: carId }
    });
    if (!insurance) {
      return res.status(404).json({ success: false, message: 'Insurance record not found.' });
    }

    const allowedFields = ['company_name', 'document_number', 'start_date', 'end_date', 'coverage_type'];
    const updateData = {};

    for (const field of allowedFields) {
      if (req.body[field] !== undefined) {
        updateData[field] = req.body[field];
      }
    }

    if (Object.keys(updateData).length === 0) {
      return res.status(400).json({ success: false, message: 'No valid fields provided for update.' });
    }

    if (updateData.coverage_type && !['full', 'third_party'].includes(updateData.coverage_type)) {
      return res.status(400).json({
        success: false,
        message: 'coverage_type must be either "full" or "third_party".'
      });
    }

    const startDate = updateData.start_date || insurance.start_date;
    const endDate = updateData.end_date || insurance.end_date;
    if (new Date(startDate) >= new Date(endDate)) {
      return res.status(400).json({
        success: false,
        message: 'start_date must be before end_date.'
      });
    }

    await insurance.update(updateData);

    res.status(200).json({
      success: true,
      message: 'Insurance record updated successfully.',
      data: insurance
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Delete an insurance record
 * DELETE /api/admin/tenants/:tenantId/branches/:branchId/cars/:carId/insurance/:insuranceId
 * DELETE /api/branches/:branchId/cars/:id/insurance/:insuranceId
 */
const deleteInsurance = async (req, res, next) => {
  try {
    const tenantId = req.tenantId || req.params.tenantId;
    const branchId = req.params.branchId;
    const carId = req.params.carId || req.params.id;
    const { insuranceId } = req.params;

    const car = await Car.findOne({
      where: { id: carId, tenant_id: tenantId, branch_id: branchId }
    });
    if (!car) {
      return res.status(404).json({ success: false, message: 'Car not found.' });
    }

    const insurance = await CarInsurance.findOne({
      where: { id: insuranceId, tenant_id: tenantId, car_id: carId }
    });
    if (!insurance) {
      return res.status(404).json({ success: false, message: 'Insurance record not found.' });
    }

    await insurance.destroy();

    res.status(200).json({
      success: true,
      message: 'Insurance record deleted successfully.',
      data: { id: insurance.id, company_name: insurance.company_name, document_number: insurance.document_number }
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getAllInsurance,
  getInsurance,
  createInsurance,
  updateInsurance,
  deleteInsurance
};
