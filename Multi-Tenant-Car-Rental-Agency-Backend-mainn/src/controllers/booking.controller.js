const { Booking, Car, Branch, Tenant, User, SubscriptionPlan, MaintenanceTicket, sequelize } = require('../models');
const { Op } = require('sequelize');
const { logCreate, logUpdate } = require('../utils/activityLogger');
const { sendBookingConfirmationEmail } = require('../utils/emailService');
const { sendTenantNotification } = require('../utils/notificationService');

/**
 * Calculate total days between two dates
 */
const calculateTotalDays = (startDate, endDate) => {
  const start = new Date(startDate);
  const end = new Date(endDate);
  const diffTime = Math.abs(end - start);
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  return diffDays + 1; // Include both start and end dates
};

/**
 * Check if car is available for the given date range
 */
const isCarAvailable = async (carId, startDate, endDate, excludeBookingId = null) => {
  const whereClause = {
    car_id: carId,
    status: {
      [Op.in]: ['pending', 'confirmed', 'active']
    },
    [Op.or]: [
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
    ]
  };

  if (excludeBookingId) {
    whereClause.id = { [Op.ne]: excludeBookingId };
  }

  const conflictingBooking = await Booking.findOne({ where: whereClause });
  return !conflictingBooking;
};

/**
 * Check and reset monthly bookings quota if needed
 */
const checkAndResetMonthlyQuota = async (tenant, transaction) => {
  if (!tenant.bookings_reset_date) return;

  const now = new Date();
  const resetDate = new Date(tenant.bookings_reset_date);

  if (now >= resetDate) {
    // Get the plan to reset to full quota
    const plan = await SubscriptionPlan.findByPk(tenant.subscription_plan_id, { transaction });
    if (plan) {
      // Calculate next reset date (first of next month)
      const nextMonth = new Date(now.getFullYear(), now.getMonth() + 1, 1);
      await tenant.update({
        remaining_monthly_bookings: plan.max_monthly_bookings,
        bookings_reset_date: nextMonth
      }, { transaction });
    }
  }
};

/**
 * Create a new booking
 */
const createBooking = async (req, res, next) => {
  const transaction = await sequelize.transaction();

  try {
    const {
      carId,
      branchId,
      bookingType,
      startDate,
      endDate,
      mileageReceived,
      notes,
      insurancePlan
    } = req.body;

    const userId = req.user.id;

    // Validate required fields
    if (!carId || !branchId || !bookingType || !startDate || !endDate) {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        message: 'Car ID, branch ID, booking type, start date, and end date are required.'
      });
    }

    // Validate booking type
    if (!['daily', 'weekly', 'monthly'].includes(bookingType)) {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        message: 'Booking type must be daily, weekly, or monthly.'
      });
    }

    // Validate dates
    const start = new Date(startDate);
    const end = new Date(endDate);
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    if (start < today) {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        message: 'Start date cannot be in the past.'
      });
    }

    if (end < start) {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        message: 'End date must be after start date.'
      });
    }

    // Get car details with branch and tenant
    const car = await Car.findOne({
      where: { id: carId },
      include: [
        {
          model: Branch,
          as: 'branch',
          where: { id: branchId }
        },
        {
          model: Tenant,
          as: 'tenant',
          where: { status: 'active' }
        }
      ],
      transaction
    });

    if (!car) {
      await transaction.rollback();
      return res.status(404).json({
        success: false,
        message: 'Car not found at the specified branch or business is not active.'
      });
    }

    // Check tenant's remaining monthly bookings quota
    const tenant = await Tenant.findByPk(car.tenant_id, { transaction });
    if (tenant) {
      // Check and reset monthly quota if needed
      await checkAndResetMonthlyQuota(tenant, transaction);

      // Reload tenant to get updated values
      await tenant.reload({ transaction });

      if (tenant.remaining_monthly_bookings !== null && tenant.remaining_monthly_bookings <= 0) {
        await transaction.rollback();
        return res.status(403).json({
          success: false,
          message: 'Monthly booking limit reached. The business needs to upgrade their subscription plan.',
          code: 'BOOKING_LIMIT_REACHED'
        });
      }
    }

    // Check if car is available
    if (car.status !== 'Available') {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        message: `Car is currently ${car.status.toLowerCase()} and not available for booking.`
      });
    }

    // Check for conflicting bookings
    const available = await isCarAvailable(carId, startDate, endDate);
    if (!available) {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        message: 'Car is not available for the selected dates. Please choose different dates.'
      });
    }

    // Get the appropriate rate based on booking type
    let dailyRate;
    if (bookingType === 'daily') {
      dailyRate = car.daily_rate;
    } else if (bookingType === 'weekly') {
      dailyRate = car.weekly_rate;
    } else if (bookingType === 'monthly') {
      dailyRate = car.monthly_rate;
    }

    if (!dailyRate || dailyRate <= 0) {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        message: `Pricing for ${bookingType} rentals is not available for this car.`
      });
    }

    // Calculate total days and price
    const totalDays = calculateTotalDays(startDate, endDate);
    const totalPrice = (parseFloat(dailyRate) * totalDays).toFixed(2);

    // Calculate insurance cost if a plan is selected
    let insuranceDailyRate = null;
    let insuranceTotal = null;
    const selectedInsurancePlan = insurancePlan || 'none';

    if (selectedInsurancePlan !== 'none') {
      // Validate insurance plan
      if (!['basic', 'standard', 'full'].includes(selectedInsurancePlan)) {
        await transaction.rollback();
        return res.status(400).json({
          success: false,
          message: 'Insurance plan must be none, basic, standard, or full.'
        });
      }

      // Get the appropriate insurance price based on the plan
      const insurancePriceField = `${selectedInsurancePlan}_insurance_price`;
      insuranceDailyRate = car[insurancePriceField];

      if (!insuranceDailyRate || parseFloat(insuranceDailyRate) <= 0) {
        await transaction.rollback();
        return res.status(400).json({
          success: false,
          message: `${selectedInsurancePlan.charAt(0).toUpperCase() + selectedInsurancePlan.slice(1)} insurance is not available for this car.`
        });
      }

      insuranceTotal = (parseFloat(insuranceDailyRate) * totalDays).toFixed(2);
    }

    // Create booking
    const booking = await Booking.create({
      user_id: userId,
      car_id: carId,
      branch_id: branchId,
      tenant_id: car.tenant_id,
      booking_type: bookingType,
      start_date: startDate,
      end_date: endDate,
      total_days: totalDays,
      daily_rate: dailyRate,
      total_price: totalPrice,
      mileage_received: mileageReceived || null,
      status: 'pending',
      notes: notes || null,
      insurance_plan: selectedInsurancePlan,
      insurance_daily_rate: insuranceDailyRate,
      insurance_total: insuranceTotal
    }, { transaction });

    // Decrement remaining monthly bookings quota
    if (tenant && tenant.remaining_monthly_bookings !== null) {
      await tenant.decrement('remaining_monthly_bookings', { by: 1, transaction });
    }

    await transaction.commit();

    // Fetch the created booking with all relations
    const createdBooking = await Booking.findByPk(booking.id, {
      include: [
        {
          model: Car,
          as: 'car',
          attributes: ['id', 'make', 'model', 'year', 'trim', 'category', 'license_plate']
        },
        {
          model: Branch,
          as: 'branch',
          attributes: ['id', 'name', 'address', 'city', 'state', 'phone', 'email']
        },
        {
          model: Tenant,
          as: 'tenant',
          attributes: ['id', 'name', 'company_name', 'subdomain']
        },
        {
          model: User,
          as: 'customer',
          attributes: ['id', 'first_name', 'last_name', 'email', 'phone']
        }
      ]
    });

    // Log activity
    await logCreate(req, 'Booking', createdBooking.toJSON());

    // Send booking confirmation email
    try {
      await sendBookingConfirmationEmail(createdBooking.customer.email, {
        customerName: `${createdBooking.customer.first_name} ${createdBooking.customer.last_name}`,
        bookingId: createdBooking.id,
        vehicleYear: createdBooking.car.year,
        vehicleMake: createdBooking.car.make,
        vehicleModel: createdBooking.car.model,
        vehicleTrim: createdBooking.car.trim,
        vehicleCategory: createdBooking.car.category,
        licensePlate: createdBooking.car.license_plate,
        startDate: createdBooking.start_date,
        endDate: createdBooking.end_date,
        totalDays: createdBooking.total_days,
        branchName: createdBooking.branch.name,
        branchAddress: createdBooking.branch.address,
        branchCity: createdBooking.branch.city,
        branchPhone: createdBooking.branch.phone,
        branchEmail: createdBooking.branch.email,
        dailyRate: createdBooking.daily_rate,
        totalPrice: createdBooking.total_price
      });
    } catch (emailError) {
      console.error('Failed to send booking confirmation email:', emailError);
    }

    // Send real-time notification to tenant staff about new booking
    sendTenantNotification(createdBooking.tenant_id, {
      type: 'BOOKING_CREATED',
      title: 'New Booking',
      message: `New booking #${createdBooking.id} from ${createdBooking.customer.first_name} ${createdBooking.customer.last_name} for ${createdBooking.car.make} ${createdBooking.car.model}.`,
      data: {
        bookingId: createdBooking.id,
        carId: createdBooking.car_id,
        branchId: createdBooking.branch_id,
        status: 'pending'
      }
    });

    res.status(201).json({
      success: true,
      message: 'Booking created successfully. Awaiting confirmation from the business.',
      data: createdBooking
    });
  } catch (error) {
    await transaction.rollback();
    next(error);
  }
};

/**
 * Get all bookings for the logged-in customer
 */
const getMyBookings = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const { status, page = 1, limit = 10 } = req.query;

    const whereClause = { user_id: userId };

    if (status) {
      whereClause.status = status;
    }

    const offset = (page - 1) * limit;

    const { count, rows: bookings } = await Booking.findAndCountAll({
      where: whereClause,
      include: [
        {
          model: Car,
          as: 'car',
          attributes: ['id', 'make', 'model', 'year', 'category', 'license_plate', 'color']
        },
        {
          model: Branch,
          as: 'branch',
          attributes: ['id', 'name', 'address', 'city', 'state', 'phone', 'email']
        },
        {
          model: Tenant,
          as: 'tenant',
          attributes: ['id', 'name', 'company_name', 'subdomain', 'logo']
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
 * Get a single booking by ID
 */
const getBookingById = async (req, res, next) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;

    const booking = await Booking.findOne({
      where: {
        id,
        user_id: userId
      },
      include: [
        {
          model: Car,
          as: 'car',
          attributes: ['id', 'make', 'model', 'year', 'trim', 'category', 'license_plate', 'color', 'fuel_type', 'transmission']
        },
        {
          model: Branch,
          as: 'branch',
          attributes: ['id', 'name', 'address', 'city', 'state', 'country', 'phone', 'email', 'opening_hours']
        },
        {
          model: Tenant,
          as: 'tenant',
          attributes: ['id', 'name', 'company_name', 'subdomain', 'logo', 'phone', 'email']
        },
        {
          model: User,
          as: 'customer',
          attributes: ['id', 'first_name', 'last_name', 'email', 'phone']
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
 * Cancel a booking
 */
const cancelBooking = async (req, res, next) => {
  const transaction = await sequelize.transaction();

  try {
    const { id } = req.params;
    const { cancellationReason } = req.body;
    const userId = req.user.id;

    const booking = await Booking.findOne({
      where: {
        id,
        user_id: userId
      },
      transaction
    });

    if (!booking) {
      await transaction.rollback();
      return res.status(404).json({
        success: false,
        message: 'Booking not found.'
      });
    }

    // Only allow cancellation of pending or confirmed bookings
    if (!['pending', 'confirmed'].includes(booking.status)) {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        message: `Cannot cancel booking with status: ${booking.status}`
      });
    }

    // Check if start date is in the future
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const startDate = new Date(booking.start_date);

    if (startDate <= today && booking.status === 'confirmed') {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        message: 'Cannot cancel booking on or after the start date.'
      });
    }

    // Store original data for activity log
    const beforeData = booking.toJSON();

    await booking.update({
      status: 'cancelled',
      cancellation_reason: cancellationReason || 'Cancelled by customer'
    }, { transaction });

    // Restore remaining monthly bookings quota
    const tenant = await Tenant.findByPk(booking.tenant_id, { transaction });
    if (tenant && tenant.remaining_monthly_bookings !== null) {
      await tenant.increment('remaining_monthly_bookings', { by: 1, transaction });
    }

    await transaction.commit();

    // Log activity
    await logUpdate(req, 'Booking', beforeData, booking.toJSON());

    // Notify tenant staff that customer cancelled
    sendTenantNotification(booking.tenant_id, {
      type: 'BOOKING_CANCELLED',
      title: 'Booking Cancelled',
      message: `Booking #${booking.id} was cancelled by the customer.`,
      data: {
        bookingId: booking.id,
        carId: booking.car_id,
        status: 'cancelled'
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
 * Update booking (for customers to update notes or mileage before confirmation)
 */
const updateBooking = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { notes } = req.body;
    const userId = req.user.id;

    const booking = await Booking.findOne({
      where: {
        id,
        user_id: userId
      }
    });

    if (!booking) {
      return res.status(404).json({
        success: false,
        message: 'Booking not found.'
      });
    }

    // Only allow updates to pending bookings
    if (booking.status !== 'pending') {
      return res.status(400).json({
        success: false,
        message: 'Can only update pending bookings.'
      });
    }

    // Store original data for activity log
    const beforeData = booking.toJSON();

    const updateData = {};
    if (notes !== undefined) updateData.notes = notes;

    await booking.update(updateData);

    const updatedBooking = await Booking.findByPk(id, {
      include: [
        {
          model: Car,
          as: 'car',
          attributes: ['id', 'make', 'model', 'year', 'category', 'license_plate']
        },
        {
          model: Branch,
          as: 'branch',
          attributes: ['id', 'name', 'address', 'city', 'state']
        },
        {
          model: Tenant,
          as: 'tenant',
          attributes: ['id', 'name', 'company_name', 'subdomain']
        }
      ]
    });

    // Log activity
    await logUpdate(req, 'Booking', beforeData, updatedBooking.toJSON());

    res.status(200).json({
      success: true,
      message: 'Booking updated successfully.',
      data: updatedBooking
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Upload signed contract for a booking
 */
const uploadContract = async (req, res, next) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;

    // Find the booking
    const booking = await Booking.findOne({
      where: {
        id,
        user_id: userId
      }
    });

    if (!booking) {
      return res.status(404).json({
        success: false,
        message: 'Booking not found.'
      });
    }

    // Check if file was uploaded (multer middleware should handle this, but double check)
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: 'No contract file uploaded.'
      });
    }

    // Store original data for activity log
    const beforeData = booking.toJSON();

    // Generate the relative path for the contract
    const contractPath = `/assets/contracts/${req.file.filename}`;

    // Update the booking with the contract path
    await booking.update({
      contract_path: contractPath
    });

    // Log activity
    await logUpdate(req, 'Booking', beforeData, booking.toJSON());

    res.status(200).json({
      success: true,
      message: 'Contract uploaded successfully.',
      data: {
        bookingId: booking.id,
        contractPath: contractPath,
        fileName: req.file.filename
      }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Upload invoice for a booking
 */
const uploadInvoice = async (req, res, next) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;

    // Find the booking
    const booking = await Booking.findOne({
      where: {
        id,
        user_id: userId
      }
    });

    if (!booking) {
      return res.status(404).json({
        success: false,
        message: 'Booking not found.'
      });
    }

    // Check if file was uploaded (multer middleware should handle this, but double check)
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: 'No invoice file uploaded.'
      });
    }

    // Store original data for activity log
    const beforeData = booking.toJSON();

    // Generate the relative path for the invoice
    const invoicePath = `/assets/invoices/${req.file.filename}`;

    // Update the booking with the invoice path
    await booking.update({
      invoice_path: invoicePath
    });

    // Log activity
    await logUpdate(req, 'Booking', beforeData, booking.toJSON());

    res.status(200).json({
      success: true,
      message: 'Invoice uploaded successfully.',
      data: {
        bookingId: booking.id,
        invoicePath: invoicePath,
        fileName: req.file.filename
      }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Calculate distance between two coordinates using the Haversine formula
 * Returns distance in kilometers
 */
const haversineDistance = (lat1, lon1, lat2, lon2) => {
  const R = 6371; // Earth's radius in km
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
};

/**
 * Find the best available car across all agencies based on proximity, mileage, and availability
 */
const assignResults = async (req, res, next) => {
  try {
    const { startDate, endDate, category, latitude, longitude } = req.body;

    if (!startDate || !endDate || !category || latitude == null || longitude == null) {
      return res.status(400).json({
        success: false,
        message: 'startDate, endDate, category, latitude, and longitude are required'
      });
    }

    // Find all available cars in the requested category across all tenants
    const cars = await Car.findAll({
      where: {
        category,
        status: 'Available'
      },
      include: [
        {
          model: Branch,
          as: 'branch',
          attributes: ['id', 'name', 'address', 'city', 'latitude', 'longitude'],
          where: {
            status: 'active',
            latitude: { [Op.ne]: null },
            longitude: { [Op.ne]: null }
          }
        },
        {
          model: Tenant,
          as: 'tenant',
          attributes: ['id', 'name'],
          where: { status: 'active' }
        }
      ],
      attributes: [
        'id', 'make', 'model', 'year', 'trim', 'category', 'color',
        'fuel_type', 'transmission', 'current_mileage',
        'daily_rate', 'weekly_rate', 'monthly_rate', 'images'
      ]
    });

    // Filter out cars with open maintenance tickets
    const carsWithoutOpenTickets = [];
    for (const car of cars) {
      const openTicketCount = await MaintenanceTicket.count({
        where: {
          car_id: car.id,
          status: { [Op.in]: ['todo', 'in_progress'] }
        }
      });
      if (openTicketCount === 0) {
        carsWithoutOpenTickets.push(car);
      }
    }

    // Filter out cars with conflicting bookings
    const availableCars = [];
    for (const car of carsWithoutOpenTickets) {
      const available = await isCarAvailable(car.id, startDate, endDate);
      if (available) {
        availableCars.push(car);
      }
    }

    if (availableCars.length === 0) {
      return res.status(200).json({
        success: true,
        data: null
      });
    }

    // Calculate distance and sort by nearest branch, then lowest mileage
    const carsWithDistance = availableCars.map((car) => {
      const branchLat = parseFloat(car.branch.latitude);
      const branchLon = parseFloat(car.branch.longitude);
      const distance = haversineDistance(latitude, longitude, branchLat, branchLon);
      return { car, distance };
    });

    carsWithDistance.sort((a, b) => {
      if (a.distance !== b.distance) return a.distance - b.distance;
      return (a.car.current_mileage || 0) - (b.car.current_mileage || 0);
    });

    const best = carsWithDistance[0];
    const carData = best.car.toJSON();

    res.status(200).json({
      success: true,
      data: {
        ...carData,
        branch: {
          ...carData.branch,
          distance: Math.round(best.distance * 100) / 100
        }
      }
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  createBooking,
  getMyBookings,
  getBookingById,
  cancelBooking,
  updateBooking,
  uploadContract,
  uploadInvoice,
  assignResults
};
