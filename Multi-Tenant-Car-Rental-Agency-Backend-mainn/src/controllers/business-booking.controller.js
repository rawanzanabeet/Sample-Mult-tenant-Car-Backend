const { Booking, Car, Branch, Tenant, User, CarHealth, sequelize } = require('../models');
const { Op } = require('sequelize');
const { logUpdate, logCreate } = require('../utils/activityLogger');
const { sendNotification } = require('../utils/notificationService');

/**
 * Get all bookings for the tenant (owner can see all)
 */
const getAllBookings = async (req, res, next) => {
  try {
    const tenantId = req.user.tenant_id;
    const { status, branchId, page = 1, limit = 10, startDate, endDate } = req.query;

    const whereClause = { tenant_id: tenantId };

    // Filter by status
    if (status) {
      whereClause.status = status;
    }

    // Filter by branch
    if (branchId) {
      whereClause.branch_id = branchId;
    }

    // Filter by date range
    if (startDate && endDate) {
      whereClause[Op.or] = [
        {
          start_date: {
            [Op.between]: [startDate, endDate]
          }
        },
        {
          end_date: {
            [Op.between]: [startDate, endDate]
          }
        },
        {
          [Op.and]: [
            { start_date: { [Op.lte]: startDate } },
            { end_date: { [Op.gte]: endDate } }
          ]
        }
      ];
    }

    const offset = (page - 1) * limit;

    const { count, rows: bookings } = await Booking.findAndCountAll({
      where: whereClause,
      include: [
        {
          model: User,
          as: 'customer',
          attributes: ['id', 'first_name', 'last_name', 'email', 'phone']
        },
        {
          model: Car,
          as: 'car',
          attributes: ['id', 'make', 'model', 'year', 'category', 'license_plate', 'color']
        },
        {
          model: Branch,
          as: 'branch',
          attributes: ['id', 'name', 'address', 'city', 'state', 'phone']
        }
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
 * Get bookings for a specific branch (branch manager can only see their branch)
 */
const getBranchBookings = async (req, res, next) => {
  try {
    const { branchId } = req.params;
    const tenantId = req.user.tenant_id;
    const userRole = req.user.role;
    const { status, page = 1, limit = 10, startDate, endDate } = req.query;

    // Verify branch belongs to the tenant
    const branch = await Branch.findOne({
      where: {
        id: branchId,
        tenant_id: tenantId
      }
    });

    if (!branch) {
      return res.status(404).json({
        success: false,
        message: 'Branch not found or does not belong to your organization.'
      });
    }

    // If user is branch manager, verify they manage this branch
    if (userRole === 'branch_manager') {
      // You might want to add a branch_id field to users table to track which branch they manage
      // For now, we'll allow branch managers to see any branch in their tenant
      // You can enhance this later with proper branch assignment
    }

    const whereClause = {
      branch_id: branchId,
      tenant_id: tenantId
    };

    if (status) {
      whereClause.status = status;
    }

    // Filter by date range
    if (startDate && endDate) {
      whereClause[Op.or] = [
        {
          start_date: {
            [Op.between]: [startDate, endDate]
          }
        },
        {
          end_date: {
            [Op.between]: [startDate, endDate]
          }
        },
        {
          [Op.and]: [
            { start_date: { [Op.lte]: startDate } },
            { end_date: { [Op.gte]: endDate } }
          ]
        }
      ];
    }

    const offset = (page - 1) * limit;

    const { count, rows: bookings } = await Booking.findAndCountAll({
      where: whereClause,
      include: [
        {
          model: User,
          as: 'customer',
          attributes: ['id', 'first_name', 'last_name', 'email', 'phone']
        },
        {
          model: Car,
          as: 'car',
          attributes: ['id', 'make', 'model', 'year', 'category', 'license_plate', 'color', 'current_mileage']
        },
        {
          model: Branch,
          as: 'branch',
          attributes: ['id', 'name', 'address', 'city', 'state', 'phone']
        }
      ],
      limit: parseInt(limit),
      offset: parseInt(offset),
      order: [['created_at', 'DESC']]
    });

    res.status(200).json({
      success: true,
      data: {
        branch: {
          id: branch.id,
          name: branch.name,
          city: branch.city
        },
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
 * Get a single booking by ID
 */
const getBookingById = async (req, res, next) => {
  try {
    const { id } = req.params;
    const tenantId = req.user.tenant_id;

    const booking = await Booking.findOne({
      where: {
        id,
        tenant_id: tenantId
      },
      include: [
        {
          model: User,
          as: 'customer',
          attributes: ['id', 'first_name', 'last_name', 'email', 'phone']
        },
        {
          model: Car,
          as: 'car',
          attributes: ['id', 'make', 'model', 'year', 'trim', 'category', 'license_plate', 'color', 'fuel_type', 'transmission', 'current_mileage']
        },
        {
          model: Branch,
          as: 'branch',
          attributes: ['id', 'name', 'address', 'city', 'state', 'country', 'phone', 'email', 'opening_hours']
        },
        {
          model: Tenant,
          as: 'tenant',
          attributes: ['id', 'name', 'company_name', 'subdomain']
        }
      ]
    });

    if (!booking) {
      return res.status(404).json({
        success: false,
        message: 'Booking not found.'
      });
    }

    res.status(200).json({
      success: true,
      data: booking
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Update booking status (confirm, activate, etc.)
 */
const updateBookingStatus = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { status } = req.body;
    const tenantId = req.user.tenant_id;

    // Validate status
    const validStatuses = ['pending', 'confirmed', 'active', 'completed', 'cancelled'];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: `Invalid status. Must be one of: ${validStatuses.join(', ')}`
      });
    }

    const booking = await Booking.findOne({
      where: {
        id,
        tenant_id: tenantId
      },
      include: [
        {
          model: Car,
          as: 'car'
        }
      ]
    });

    if (!booking) {
      return res.status(404).json({
        success: false,
        message: 'Booking not found.'
      });
    }

    // Validate status transitions
    if (booking.status === 'completed' || booking.status === 'cancelled') {
      return res.status(400).json({
        success: false,
        message: `Cannot update booking that is already ${booking.status}.`
      });
    }

    // Store original data for activity log
    const beforeData = booking.toJSON();

    // Update car status based on booking status
    if (status === 'confirmed' && booking.status === 'pending') {
      // Reserve the car
      await booking.car.update({ status: 'Reserved' });
    } else if (status === 'active' && booking.status === 'confirmed') {
      // Mark car as rented
      await booking.car.update({ status: 'Rented' });
    }

    await booking.update({ status });

    // Log activity
    await logUpdate(req, 'Booking', beforeData, booking.toJSON());

    // Notify customer about booking status change
    sendNotification(booking.user_id, {
      type: 'BOOKING_STATUS_CHANGED',
      title: `Booking ${status.charAt(0).toUpperCase() + status.slice(1)}`,
      message: `Your booking #${booking.id} has been ${status}.`,
      data: {
        bookingId: booking.id,
        carId: booking.car_id,
        status
      }
    });

    res.status(200).json({
      success: true,
      message: `Booking status updated to ${status}.`,
      data: booking
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Complete booking and return car to system
 */
const completBooking = async (req, res, next) => {
  try {
    const { id } = req.params;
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
      fuelCharge
    } = req.body;
    const tenantId = req.user.tenant_id;

    if (!mileageReturned || mileageReturned <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Mileage returned is required and must be greater than 0.'
      });
    }

    const booking = await Booking.findOne({
      where: {
        id,
        tenant_id: tenantId
      },
      include: [
        {
          model: Car,
          as: 'car'
        }
      ]
    });

    if (!booking) {
      return res.status(404).json({
        success: false,
        message: 'Booking not found.'
      });
    }

    // Only active bookings can be completed
    if (booking.status !== 'active') {
      return res.status(400).json({
        success: false,
        message: 'Only active bookings can be completed. Current status: ' + booking.status
      });
    }

    // Validate mileage
    if (booking.mileage_received && mileageReturned < booking.mileage_received) {
      return res.status(400).json({
        success: false,
        message: 'Mileage returned cannot be less than mileage received.'
      });
    }

    // Store original data for activity log
    const beforeData = booking.toJSON();

    // Update booking
    await booking.update({
      status: 'completed',
      mileage_returned: mileageReturned,
      fuel_charge: fuelCharge || null
    });

    // Update car status to Available and update mileage
    await booking.car.update({
      status: 'Available',
      current_mileage: mileageReturned
    });

    // Fetch updated booking with relations
    const completedBooking = await Booking.findByPk(id, {
      include: [
        {
          model: User,
          as: 'customer',
          attributes: ['id', 'first_name', 'last_name', 'email', 'phone']
        },
        {
          model: Car,
          as: 'car',
          attributes: ['id', 'make', 'model', 'year', 'category', 'license_plate', 'current_mileage', 'status']
        },
        {
          model: Branch,
          as: 'branch',
          attributes: ['id', 'name', 'city']
        }
      ]
    });

    // Log activity
    await logUpdate(req, 'Booking', beforeData, completedBooking.toJSON());

    // Notify customer that their booking is completed
    sendNotification(completedBooking.customer.id, {
      type: 'BOOKING_COMPLETED',
      title: 'Booking Completed',
      message: `Your booking #${booking.id} has been completed. Thank you!`,
      data: {
        bookingId: booking.id,
        carId: booking.car_id,
        status: 'completed'
      }
    });

    // Create car health record if health data provided
    let healthRecord = null;
    if (engineOilStatus && fuelLevel) {
      healthRecord = await CarHealth.create({
        car_id: booking.car_id,
        tenant_id: tenantId,
        booking_id: booking.id,
        mileage_returned: mileageReturned,
        engine_oil_status: engineOilStatus,
        fuel_level: fuelLevel,
        last_oil_change_km: lastOilChangeKm || null,
        last_oil_change_date: lastOilChangeDate || null,
        engine_hours: engineHours || null,
        last_service_date: lastServiceDate || null,
        downtime_days: downtimeDays || null,
        driving_intensity: drivingIntensity || null
      });
      await logCreate(req, 'CarHealth', healthRecord.toJSON());
    }

    res.status(200).json({
      success: true,
      message: 'Booking completed successfully. Car is now available.',
      data: completedBooking,
      healthRecord
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Cancel a booking (by business)
 */
const cancelBooking = async (req, res, next) => {
  const transaction = await sequelize.transaction();

  try {
    const { id } = req.params;
    const { cancellationReason } = req.body;
    const tenantId = req.user.tenant_id;

    const booking = await Booking.findOne({
      where: {
        id,
        tenant_id: tenantId
      },
      include: [
        {
          model: Car,
          as: 'car'
        }
      ],
      transaction
    });

    if (!booking) {
      await transaction.rollback();
      return res.status(404).json({
        success: false,
        message: 'Booking not found.'
      });
    }

    if (booking.status === 'completed' || booking.status === 'cancelled') {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        message: `Booking is already ${booking.status}.`
      });
    }

    // Store original data for activity log
    const beforeData = booking.toJSON();

    // Update booking status
    await booking.update({
      status: 'cancelled',
      cancellation_reason: cancellationReason || 'Cancelled by business'
    }, { transaction });

    // If car was reserved or rented, make it available again
    if (booking.car.status === 'Reserved' || booking.car.status === 'Rented') {
      await booking.car.update({ status: 'Available' }, { transaction });
    }

    // Restore remaining monthly bookings quota
    const tenant = await Tenant.findByPk(tenantId, { transaction });
    if (tenant && tenant.remaining_monthly_bookings !== null) {
      await tenant.increment('remaining_monthly_bookings', { by: 1, transaction });
    }

    await transaction.commit();

    // Log activity
    await logUpdate(req, 'Booking', beforeData, booking.toJSON());

    // Notify customer that business cancelled their booking
    sendNotification(booking.user_id, {
      type: 'BOOKING_CANCELLED',
      title: 'Booking Cancelled',
      message: `Your booking #${booking.id} has been cancelled.`,
      data: {
        bookingId: booking.id,
        carId: booking.car_id,
        status: 'cancelled',
        reason: cancellationReason || 'Cancelled by business'
      }
    });

    res.status(200).json({
      success: true,
      message: 'Booking cancelled successfully.',
      data: booking
    });
  } catch (error) {
    await transaction.rollback();
    next(error);
  }
};

/**
 * Activate booking (customer picked up the car)
 */
const activateBooking = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { mileageReceived } = req.body;
    const tenantId = req.user.tenant_id;

    const booking = await Booking.findOne({
      where: {
        id,
        tenant_id: tenantId
      },
      include: [
        {
          model: Car,
          as: 'car'
        }
      ]
    });

    if (!booking) {
      return res.status(404).json({
        success: false,
        message: 'Booking not found.'
      });
    }

    // Check if today is within the booking period
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const startDate = new Date(booking.start_date);
    startDate.setHours(0, 0, 0, 0);

    if (today < startDate) {
      return res.status(400).json({
        success: false,
        message: 'Cannot activate booking before the start date.'
      });
    }

    // Store original data for activity log
    const beforeData = booking.toJSON();

    const updateData = {
      status: 'active'
    };

    if (mileageReceived) {
      updateData.mileage_received = mileageReceived;
    }

    // Update booking
    await booking.update(updateData);

    // Update car status to Rented
    await booking.car.update({ status: 'Rented' });

    const activatedBooking = await Booking.findByPk(id, {
      include: [
        {
          model: User,
          as: 'customer',
          attributes: ['id', 'first_name', 'last_name', 'email', 'phone']
        },
        {
          model: Car,
          as: 'car',
          attributes: ['id', 'make', 'model', 'year', 'category', 'license_plate', 'status']
        },
        {
          model: Branch,
          as: 'branch',
          attributes: ['id', 'name', 'city']
        }
      ]
    });

    // Log activity
    await logUpdate(req, 'Booking', beforeData, activatedBooking.toJSON());

    // Notify customer that their booking is now active
    sendNotification(activatedBooking.customer.id, {
      type: 'BOOKING_ACTIVATED',
      title: 'Booking Activated',
      message: `Your booking #${booking.id} is now active. Car has been picked up.`,
      data: {
        bookingId: booking.id,
        carId: booking.car_id,
        status: 'active'
      }
    });

    res.status(200).json({
      success: true,
      message: 'Booking activated successfully. Car has been picked up.',
      data: activatedBooking
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Get SLA report for bookings (paginated, filterable, sortable)
 *
 * SLA Status logic:
 * - "returned"    → booking is completed
 * - "on_time"     → booking is active and current date <= end_date
 * - "overtime"    → booking is active and current date > end_date
 * - "in_progress" → booking is confirmed (not yet picked up)
 * - "pending"     → booking is pending
 * - "cancelled"   → booking is cancelled
 *
 * Query params:
 *   page, limit, slaStatus, sortBy (created_at | start_date), sortOrder (ASC | DESC)
 */
const getBookingsSLA = async (req, res, next) => {
  try {
    const tenantId = req.user.tenant_id;
    const {
      page = 1,
      limit = 10,
      slaStatus,
      sortBy = 'start_date',
      sortOrder = 'DESC'
    } = req.query;

    // Only allow active-related statuses for SLA (exclude pending/cancelled by default unless explicitly requested)
    const bookingStatusMap = {
      on_time: 'active',
      overtime: 'active',
      in_progress: 'confirmed',
      returned: 'completed',
      pending: 'pending',
      cancelled: 'cancelled'
    };

    const whereClause = { tenant_id: tenantId };

    // If filtering by SLA status, map to booking statuses
    if (slaStatus) {
      const requestedStatuses = slaStatus.split(',').map(s => s.trim());
      const bookingStatuses = [...new Set(requestedStatuses.map(s => bookingStatusMap[s]).filter(Boolean))];
      if (bookingStatuses.length > 0) {
        whereClause.status = { [Op.in]: bookingStatuses };
      }
    }

    // Validate sortBy
    const allowedSortFields = ['created_at', 'start_date'];
    const safeSortBy = allowedSortFields.includes(sortBy) ? sortBy : 'start_date';
    const safeSortOrder = sortOrder.toUpperCase() === 'ASC' ? 'ASC' : 'DESC';

    const offset = (page - 1) * limit;

    const { count, rows: bookings } = await Booking.findAndCountAll({
      where: whereClause,
      include: [
        {
          model: User,
          as: 'customer',
          attributes: ['id', 'first_name', 'last_name', 'phone']
        },
        {
          model: Car,
          as: 'car',
          attributes: ['id', 'make', 'model', 'year', 'license_plate', 'daily_rate', 'overtime_rule_type', 'overtime_rule_price_per_unit', 'grace_period']
        }
      ],
      limit: parseInt(limit),
      offset: parseInt(offset),
      order: [[safeSortBy, safeSortOrder]]
    });

    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

    const slaData = bookings.map(booking => {
      const b = booking.toJSON();
      const startDate = new Date(b.start_date);
      const endDate = new Date(b.end_date);

      // Booked duration in days (inclusive)
      const bookedDays = b.total_days;
      const bookedHours = bookedDays * 24;

      // Determine SLA status
      let status;
      if (b.status === 'completed') {
        status = 'returned';
      } else if (b.status === 'cancelled') {
        status = 'cancelled';
      } else if (b.status === 'pending') {
        status = 'pending';
      } else if (b.status === 'confirmed') {
        status = 'in_progress';
      } else if (b.status === 'active') {
        status = today > endDate ? 'overtime' : 'on_time';
      } else {
        status = b.status;
      }

      // Real usage: from start_date to now (active) or end_date (completed)
      let realMs;
      if (b.status === 'active') {
        realMs = Math.max(0, now - startDate);
      } else if (b.status === 'completed') {
        // Use updatedAt as the return timestamp
        realMs = Math.max(0, new Date(b.updatedAt) - startDate);
      } else {
        realMs = 0;
      }
      const realHours = Math.round(realMs / (1000 * 60 * 60) * 100) / 100;

      // Remaining time (only meaningful for active bookings)
      let remainingHours = null;
      if (b.status === 'active') {
        // end_date is the last day, so the deadline is end of that day
        const deadline = new Date(endDate);
        deadline.setHours(23, 59, 59, 999);
        const remainingMs = deadline - now;
        remainingHours = Math.round(remainingMs / (1000 * 60 * 60) * 100) / 100;
      }

      // Overtime calculation
      let overtimeHours = 0;
      if (status === 'overtime') {
        // Hours past end_date (end of day)
        const deadline = new Date(endDate);
        deadline.setHours(23, 59, 59, 999);
        overtimeHours = Math.max(0, Math.round((now - deadline) / (1000 * 60 * 60) * 100) / 100);
      } else if (status === 'returned') {
        const deadline = new Date(endDate);
        deadline.setHours(23, 59, 59, 999);
        const returnDate = new Date(b.updatedAt);
        if (returnDate > deadline) {
          overtimeHours = Math.round((returnDate - deadline) / (1000 * 60 * 60) * 100) / 100;
        }
      }

      // Cost calculation
      const dailyRate = parseFloat(b.daily_rate);
      const baseCost = dailyRate * bookedDays;
      const insuranceTotal = b.insurance_total ? parseFloat(b.insurance_total) : 0;

      let overtimeCost = 0;
      if (overtimeHours > 0 && b.car) {
        const car = b.car;
        if (car.overtime_rule_type === 'Hourly' && car.overtime_rule_price_per_unit) {
          overtimeCost = overtimeHours * parseFloat(car.overtime_rule_price_per_unit);
        } else if (car.overtime_rule_type === 'Daily' && car.overtime_rule_price_per_unit) {
          const overtimeDays = Math.ceil(overtimeHours / 24);
          overtimeCost = overtimeDays * parseFloat(car.overtime_rule_price_per_unit);
        } else {
          // Fallback: charge daily rate per overtime day
          const overtimeDays = Math.ceil(overtimeHours / 24);
          overtimeCost = overtimeDays * dailyRate;
        }
      }
      overtimeCost = Math.round(overtimeCost * 100) / 100;

      const totalCost = Math.round((baseCost + overtimeCost + insuranceTotal) * 100) / 100;

      return {
        booking_id: b.id,
        customer: {
          name: b.customer ? `${b.customer.first_name} ${b.customer.last_name}` : null,
          phone: b.customer ? b.customer.phone : null
        },
        car: b.car ? `${b.car.make} ${b.car.model} ${b.car.year}` : null,
        license_plate: b.car ? b.car.license_plate : null,
        time_usage: {
          booked_hours: bookedHours,
          real_hours: realHours
        },
        remaining_hours: remainingHours,
        overtime_hours: overtimeHours > 0 ? overtimeHours : null,
        status,
        insurance: {
          plan: b.insurance_plan || 'none',
          daily_rate: b.insurance_daily_rate ? parseFloat(b.insurance_daily_rate) : null,
          total: insuranceTotal > 0 ? insuranceTotal : null
        },
        cost: {
          base_cost: baseCost,
          insurance_cost: insuranceTotal,
          overtime_cost: overtimeCost,
          total_cost: totalCost
        },
        start_date: b.start_date,
        end_date: b.end_date,
        created_at: b.createdAt
      };
    });

    // Post-filter by SLA status if needed (for on_time vs overtime which both map to 'active')
    let filteredData = slaData;
    if (slaStatus) {
      const requestedStatuses = slaStatus.split(',').map(s => s.trim());
      // Only post-filter if the requested statuses don't cover all active sub-statuses
      const hasOnTime = requestedStatuses.includes('on_time');
      const hasOvertime = requestedStatuses.includes('overtime');
      if ((hasOnTime && !hasOvertime) || (!hasOnTime && hasOvertime)) {
        filteredData = slaData.filter(item => requestedStatuses.includes(item.status));
      }
    }

    res.status(200).json({
      success: true,
      data: {
        sla: filteredData,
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

module.exports = {
  getAllBookings,
  getBranchBookings,
  getBookingById,
  updateBookingStatus,
  completBooking,
  cancelBooking,
  activateBooking,
  getBookingsSLA
};
