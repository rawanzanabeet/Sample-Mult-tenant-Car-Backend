const { Booking, Car, User, Branch } = require('../models');
const { Op } = require('sequelize');

/**
 * List bookings for a tenant (Admin only)
 * GET /api/admin/tenants/:tenantId/bookings
 */
const getAllBookings = async (req, res, next) => {
  try {
    const { tenantId } = req.params;
    const { page = 1, limit = 20, status, search } = req.query;
    const offset = (page - 1) * limit;

    const whereClause = { tenant_id: tenantId };
    if (status) whereClause.status = status;

    const { count, rows: bookings } = await Booking.findAndCountAll({
      where: whereClause,
      include: [
        { model: Car, as: 'car', attributes: ['id', 'make', 'model', 'license_plate'] },
        { model: User, as: 'customer', attributes: ['id', 'first_name', 'last_name', 'email'] },
        { model: Branch, as: 'branch', attributes: ['id', 'name'] }
      ],
      limit: parseInt(limit),
      offset: parseInt(offset),
      order: [['created_at', 'DESC']]
    });

    res.status(200).json({
      success: true,
      data: {
        bookings,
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
 * Get a single booking (Admin only)
 * GET /api/admin/tenants/:tenantId/bookings/:bookingId
 */
const getBooking = async (req, res, next) => {
  try {
    const { tenantId, bookingId } = req.params;

    const booking = await Booking.findOne({
      where: { id: bookingId, tenant_id: tenantId },
      include: [
        { model: Car, as: 'car' },
        { model: User, as: 'customer', attributes: { exclude: ['password'] } },
        { model: Branch, as: 'branch' }
      ]
    });

    if (!booking) {
      return res.status(404).json({ success: false, message: 'Booking not found.' });
    }

    res.status(200).json({ success: true, data: booking });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getAllBookings,
  getBooking
};
