const { CarHealth, Car, Booking, User } = require('../models');
const { logCreate } = require('../utils/activityLogger');

const getCarHealth = async (req, res, next) => {
  try {
    const { id } = req.params;
    const tenantId = req.user.tenant_id;
    const { page = 1, limit = 10 } = req.query;

    const pageNum = parseInt(page, 10);
    const limitNum = parseInt(limit, 10);
    const offset = (pageNum - 1) * limitNum;

    const car = await Car.findOne({
      where: { id, tenant_id: tenantId }
    });

    if (!car) {
      return res.status(404).json({
        success: false,
        message: 'Car not found.'
      });
    }

    const { count: total, rows: healthRecords } = await CarHealth.findAndCountAll({
      where: { car_id: id, tenant_id: tenantId },
      include: [
        {
          model: Booking,
          as: 'booking',
          attributes: ['id', 'start_date', 'end_date', 'status']
        }
      ],
      order: [['created_at', 'DESC']],
      limit: limitNum,
      offset
    });

    res.status(200).json({
      success: true,
      data: healthRecords,
      pagination: {
        total,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.ceil(total / limitNum)
      }
    });
  } catch (error) {
    next(error);
  }
};

const createCarHealth = async (req, res, next) => {
  try {
    const { id } = req.params;
    const tenantId = req.user.tenant_id;
    const {
      mileageReturned,
      engineOilStatus,
      fuelLevel,
      lastOilChangeKm,
      lastOilChangeDate,
      engineHours,
      lastServiceDate,
      downtimeDays,
      drivingIntensity,
      notes
    } = req.body;

    const car = await Car.findOne({
      where: { id, tenant_id: tenantId }
    });

    if (!car) {
      return res.status(404).json({
        success: false,
        message: 'Car not found.'
      });
    }

    if (!mileageReturned || mileageReturned <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Mileage returned is required and must be greater than 0.'
      });
    }

    if (!engineOilStatus || !fuelLevel) {
      return res.status(400).json({
        success: false,
        message: 'Engine oil status and fuel level are required.'
      });
    }

    const healthRecord = await CarHealth.create({
      car_id: id,
      tenant_id: tenantId,
      mileage_returned: mileageReturned,
      engine_oil_status: engineOilStatus,
      fuel_level: fuelLevel,
      last_oil_change_km: lastOilChangeKm || null,
      last_oil_change_date: lastOilChangeDate || null,
      engine_hours: engineHours || null,
      last_service_date: lastServiceDate || null,
      downtime_days: downtimeDays || null,
      driving_intensity: drivingIntensity || null,
      notes: notes || null
    });

    await logCreate(req, 'CarHealth', healthRecord.toJSON());

    res.status(201).json({
      success: true,
      message: 'Car health record created successfully.',
      data: healthRecord
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getCarHealth,
  createCarHealth
};
