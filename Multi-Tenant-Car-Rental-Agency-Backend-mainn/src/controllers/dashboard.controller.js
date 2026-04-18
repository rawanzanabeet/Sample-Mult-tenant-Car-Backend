const { Booking, Car, User, MaintenanceTicket, sequelize, Sequelize } = require('../models');
const { Op } = require('sequelize');

const getBranchManagerStats = async (req, res, next) => {
  try {
    const { branchId } = req.query;
    const tenantId = req.user.tenant_id;

    if (!branchId) {
      return res.status(400).json({
        success: false,
        message: 'branchId is required'
      });
    }

    // Get current month date range
    const now = new Date();
    const currentMonthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const currentMonthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59);

    // Get previous month date range
    const previousMonthStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const previousMonthEnd = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59);

    // Base where clause for tenant and branch
    const baseWhere = {
      tenant_id: tenantId,
      branch_id: branchId
    };

    // 1. Calculate Total Revenue (current month) - includes total_price + insurance_total
    const currentTotalPrice = await Booking.sum('total_price', {
      where: {
        ...baseWhere,
        createdAt: {
          [Op.between]: [currentMonthStart, currentMonthEnd]
        },
        status: {
          [Op.notIn]: ['cancelled']
        }
      }
    }) || 0;
    const currentInsuranceRevenue = await Booking.sum('insurance_total', {
      where: {
        ...baseWhere,
        createdAt: {
          [Op.between]: [currentMonthStart, currentMonthEnd]
        },
        status: {
          [Op.notIn]: ['cancelled']
        }
      }
    }) || 0;
    const currentRevenue = currentTotalPrice + currentInsuranceRevenue;

    // Calculate Total Revenue (previous month)
    const previousTotalPrice = await Booking.sum('total_price', {
      where: {
        ...baseWhere,
        createdAt: {
          [Op.between]: [previousMonthStart, previousMonthEnd]
        },
        status: {
          [Op.notIn]: ['cancelled']
        }
      }
    }) || 0;
    const previousInsuranceRevenue = await Booking.sum('insurance_total', {
      where: {
        ...baseWhere,
        createdAt: {
          [Op.between]: [previousMonthStart, previousMonthEnd]
        },
        status: {
          [Op.notIn]: ['cancelled']
        }
      }
    }) || 0;
    const previousRevenue = previousTotalPrice + previousInsuranceRevenue;

    // Calculate revenue percentage change
    const revenueChange = previousRevenue === 0
      ? (currentRevenue > 0 ? 100 : 0)
      : ((currentRevenue - previousRevenue) / previousRevenue) * 100;

    // 2. Count Active Bookings (current month)
    const currentActiveBookings = await Booking.count({
      where: {
        ...baseWhere,
        status: 'active',
        createdAt: {
          [Op.between]: [currentMonthStart, currentMonthEnd]
        }
      }
    });

    // Count Active Bookings (previous month)
    const previousActiveBookings = await Booking.count({
      where: {
        ...baseWhere,
        status: 'active',
        createdAt: {
          [Op.between]: [previousMonthStart, previousMonthEnd]
        }
      }
    });

    // Calculate active bookings percentage change
    const activeBookingsChange = previousActiveBookings === 0
      ? (currentActiveBookings > 0 ? 100 : 0)
      : ((currentActiveBookings - previousActiveBookings) / previousActiveBookings) * 100;

    // 3. Count Available Cars (current)
    const currentAvailableCars = await Car.count({
      where: {
        tenant_id: tenantId,
        branch_id: branchId,
        status: 'Available'
      }
    });

    // For cars, we'll compare with the count from the start of previous month
    // This requires a historical snapshot or we can use current vs 30 days ago
    // For simplicity, let's assume we track this or use a reasonable baseline
    // Here we'll compare current available cars with total cars from previous period
    const previousAvailableCars = await Car.count({
      where: {
        tenant_id: tenantId,
        branch_id: branchId,
        status: 'Available',
        createdAt: {
          [Op.lte]: previousMonthEnd
        }
      }
    });

    const availableCarsChange = previousAvailableCars === 0
      ? (currentAvailableCars > 0 ? 100 : 0)
      : ((currentAvailableCars - previousAvailableCars) / previousAvailableCars) * 100;

    // 4. Count Total Cars (current)
    const currentTotalCars = await Car.count({
      where: {
        tenant_id: tenantId,
        branch_id: branchId
      }
    });

    // Count Total Cars created up to previous month
    const previousTotalCars = await Car.count({
      where: {
        tenant_id: tenantId,
        branch_id: branchId,
        createdAt: {
          [Op.lte]: previousMonthEnd
        }
      }
    });

    const totalCarsChange = previousTotalCars === 0
      ? (currentTotalCars > 0 ? 100 : 0)
      : ((currentTotalCars - previousTotalCars) / previousTotalCars) * 100;

    // 5. Calculate Maintenance Loss
    const { MaintenanceTicket } = require('../models');

    const currentMaintenanceLoss = await MaintenanceTicket.sum('cost', {
      where: {
        tenant_id: tenantId,
        branch_id: branchId,
        createdAt: {
          [Op.between]: [currentMonthStart, currentMonthEnd]
        }
      }
    }) || 0;

    const previousMaintenanceLoss = await MaintenanceTicket.sum('cost', {
      where: {
        tenant_id: tenantId,
        branch_id: branchId,
        createdAt: {
          [Op.between]: [previousMonthStart, previousMonthEnd]
        }
      }
    }) || 0;

    const maintenanceLossChange = previousMaintenanceLoss === 0
      ? (currentMaintenanceLoss > 0 ? 100 : 0)
      : ((currentMaintenanceLoss - previousMaintenanceLoss) / previousMaintenanceLoss) * 100;

    // 6. Calculate Fuel Charges
    const currentFuelCharges = await Booking.sum('fuel_charge', {
      where: {
        ...baseWhere,
        status: 'completed',
        createdAt: { [Op.between]: [currentMonthStart, currentMonthEnd] }
      }
    }) || 0;

    const previousFuelCharges = await Booking.sum('fuel_charge', {
      where: {
        ...baseWhere,
        status: 'completed',
        createdAt: { [Op.between]: [previousMonthStart, previousMonthEnd] }
      }
    }) || 0;

    const fuelChargesChange = previousFuelCharges === 0
      ? (currentFuelCharges > 0 ? 100 : 0)
      : ((currentFuelCharges - previousFuelCharges) / previousFuelCharges) * 100;

    // Build stats array response
    const stats = [
      {
        key: 'TOTAL_REVENUE',
        value: Math.round(revenueChange * 100) / 100
      },
      {
        key: 'ACTIVE_BOOKINGS_COUNT',
        value: Math.round(activeBookingsChange * 100) / 100
      },
      {
        key: 'AVAILABLE_CARS_COUNT',
        value: Math.round(availableCarsChange * 100) / 100
      },
      {
        key: 'TOTAL_CARS_COUNT',
        value: Math.round(totalCarsChange * 100) / 100
      },
      {
        key: 'MAINTENANCE_LOSS',
        value: Math.round(maintenanceLossChange * 100) / 100
      },
      {
        key: 'FUEL_CHARGES',
        value: Math.round(fuelChargesChange * 100) / 100
      },
      {
        key: 'INSURANCE_REVENUE',
        value: Math.round(((currentInsuranceRevenue - previousInsuranceRevenue) / (previousInsuranceRevenue || 1)) * 10000) / 100
      }
    ];

    res.status(200).json({
      success: true,
      data: {
        stats,
        period: {
          current: {
            start: currentMonthStart,
            end: currentMonthEnd
          },
          previous: {
            start: previousMonthStart,
            end: previousMonthEnd
          }
        },
        rawData: {
          revenue: {
            current: currentRevenue,
            previous: previousRevenue
          },
          activeBookings: {
            current: currentActiveBookings,
            previous: previousActiveBookings
          },
          availableCars: {
            current: currentAvailableCars,
            previous: previousAvailableCars
          },
          totalCars: {
            current: currentTotalCars,
            previous: previousTotalCars
          },
          maintenanceLoss: {
            current: Math.round(currentMaintenanceLoss * 100) / 100,
            previous: Math.round(previousMaintenanceLoss * 100) / 100
          },
          fuelCharges: {
            current: Math.round(currentFuelCharges * 100) / 100,
            previous: Math.round(previousFuelCharges * 100) / 100
          },
          insuranceRevenue: {
            current: Math.round(currentInsuranceRevenue * 100) / 100,
            previous: Math.round(previousInsuranceRevenue * 100) / 100
          }
        }
      }
    });
  } catch (error) {
    next(error);
  }
};

const getRevenueByMonth = async (req, res, next) => {
  try {
    const { branchId, months = 6 } = req.query;
    const tenantId = req.user.tenant_id;

    if (!branchId) {
      return res.status(400).json({
        success: false,
        message: 'branchId is required'
      });
    }

    const numberOfMonths = parseInt(months);
    if (isNaN(numberOfMonths) || numberOfMonths < 1 || numberOfMonths > 12) {
      return res.status(400).json({
        success: false,
        message: 'months must be a number between 1 and 12'
      });
    }

    const now = new Date();
    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const revenueData = [];

    // Base where clause for tenant and branch
    const baseWhere = {
      tenant_id: tenantId,
      branch_id: branchId,
      status: {
        [Op.notIn]: ['cancelled']
      }
    };

    // Loop through the last N months
    for (let i = numberOfMonths - 1; i >= 0; i--) {
      const monthDate = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const monthStart = new Date(monthDate.getFullYear(), monthDate.getMonth(), 1);
      const monthEnd = new Date(monthDate.getFullYear(), monthDate.getMonth() + 1, 0, 23, 59, 59);

      // Get revenue for this month (total_price + insurance_total)
      const totalPrice = await Booking.sum('total_price', {
        where: {
          ...baseWhere,
          createdAt: {
            [Op.between]: [monthStart, monthEnd]
          }
        }
      }) || 0;

      const insuranceRevenue = await Booking.sum('insurance_total', {
        where: {
          ...baseWhere,
          createdAt: {
            [Op.between]: [monthStart, monthEnd]
          }
        }
      }) || 0;

      const revenue = totalPrice + insuranceRevenue;

      // Get booking count for this month
      const bookings = await Booking.count({
        where: {
          ...baseWhere,
          createdAt: {
            [Op.between]: [monthStart, monthEnd]
          }
        }
      });

      revenueData.push({
        month: monthNames[monthDate.getMonth()],
        revenue: Math.round(revenue * 100) / 100,
        insuranceRevenue: Math.round(insuranceRevenue * 100) / 100,
        bookings: bookings
      });
    }

    res.status(200).json({
      success: true,
      data: revenueData
    });
  } catch (error) {
    next(error);
  }
};

const getFleetStatus = async (req, res, next) => {
  try {
    const { branchId } = req.query;
    const tenantId = req.user.tenant_id;

    if (!branchId) {
      return res.status(400).json({
        success: false,
        message: 'branchId is required'
      });
    }

    // Get all cars grouped by status
    const fleetStatus = await Car.findAll({
      attributes: [
        'status',
        [sequelize.fn('COUNT', sequelize.col('id')), 'count']
      ],
      where: {
        tenant_id: tenantId,
        branch_id: branchId
      },
      group: ['status'],
      raw: true
    });

    // Transform the result into a more readable format
    const statusMap = {
      'Available': 0,
      'Rented': 0,
      'Maintenance': 0,
      'Reserved': 0
    };

    // Populate the status map with actual counts
    fleetStatus.forEach(item => {
      if (statusMap.hasOwnProperty(item.status)) {
        statusMap[item.status] = parseInt(item.count);
      }
    });

    // Build the response array
    const data = Object.keys(statusMap).map(status => ({
      status: status,
      count: statusMap[status]
    }));

    res.status(200).json({
      success: true,
      data: data,
      total: Object.values(statusMap).reduce((sum, count) => sum + count, 0)
    });
  } catch (error) {
    next(error);
  }
};

const getWeeklyBookings = async (req, res, next) => {
  try {
    const { branchId } = req.query;
    const tenantId = req.user.tenant_id;

    if (!branchId) {
      return res.status(400).json({
        success: false,
        message: 'branchId is required'
      });
    }

    const now = new Date();

    // Calculate the start of the week (Monday)
    const currentDay = now.getDay(); // 0 = Sunday, 1 = Monday, etc.
    const daysFromMonday = currentDay === 0 ? 6 : currentDay - 1; // If Sunday, go back 6 days
    const weekStart = new Date(now);
    weekStart.setDate(now.getDate() - daysFromMonday);
    weekStart.setHours(0, 0, 0, 0);

    // Calculate the end of the week (Sunday)
    const weekEnd = new Date(weekStart);
    weekEnd.setDate(weekStart.getDate() + 6);
    weekEnd.setHours(23, 59, 59, 999);

    const weeklyData = [];

    // Base where clause for tenant and branch
    const baseWhere = {
      tenant_id: tenantId,
      branch_id: branchId
    };

    // Loop through each day of the week (Monday to Sunday)
    for (let i = 0; i < 7; i++) {
      const dayStart = new Date(weekStart);
      dayStart.setDate(weekStart.getDate() + i);
      dayStart.setHours(0, 0, 0, 0);

      const dayEnd = new Date(dayStart);
      dayEnd.setHours(23, 59, 59, 999);

      // Get booking count for this day
      const bookings = await Booking.count({
        where: {
          ...baseWhere,
          createdAt: {
            [Op.between]: [dayStart, dayEnd]
          }
        }
      });

      // Map day index to day name (Monday first)
      const dayIndex = (dayStart.getDay() === 0) ? 6 : dayStart.getDay() - 1;
      const dayName = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'][dayIndex];

      weeklyData.push({
        day: dayName,
        bookings: bookings
      });
    }

    res.status(200).json({
      success: true,
      data: weeklyData,
      period: {
        start: weekStart,
        end: weekEnd
      }
    });
  } catch (error) {
    next(error);
  }
};

const getPopularCars = async (req, res, next) => {
  try {
    const { branchId } = req.query;
    const tenantId = req.user.tenant_id;

    if (!branchId) {
      return res.status(400).json({
        success: false,
        message: 'branchId is required'
      });
    }

    // Get current month date range
    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59);

    // Get top 5 most booked cars this month
    const popularCars = await Booking.findAll({
      attributes: [
        'car_id',
        [sequelize.fn('COUNT', sequelize.col('Booking.id')), 'bookingCount']
      ],
      include: [
        {
          model: Car,
          as: 'car',
          attributes: ['make', 'model'],
          required: true
        }
      ],
      where: {
        tenant_id: tenantId,
        branch_id: branchId,
        createdAt: {
          [Op.between]: [monthStart, monthEnd]
        }
      },
      group: ['car_id', 'car.id', 'car.make', 'car.model'],
      order: [[sequelize.literal('bookingCount'), 'DESC']],
      limit: 5,
      raw: false
    });

    // Transform the result into the desired format
    const data = popularCars.map(booking => ({
      model: `${booking.car.make} ${booking.car.model}`,
      bookings: parseInt(booking.dataValues.bookingCount)
    }));

    res.status(200).json({
      success: true,
      data: data,
      period: {
        start: monthStart,
        end: monthEnd
      }
    });
  } catch (error) {
    next(error);
  }
};

const getRecentBookings = async (req, res, next) => {
  try {
    const { branchId } = req.query;
    const tenantId = req.user.tenant_id;

    if (!branchId) {
      return res.status(400).json({
        success: false,
        message: 'branchId is required'
      });
    }

    // Import User model
    const { User } = require('../models');

    // Get latest 4 bookings
    const recentBookings = await Booking.findAll({
      where: {
        tenant_id: tenantId,
        branch_id: branchId
      },
      include: [
        {
          model: User,
          as: 'customer',
          attributes: ['first_name', 'last_name']
        },
        {
          model: Car,
          as: 'car',
          attributes: ['make', 'model', 'year']
        }
      ],
      order: [['createdAt', 'DESC']],
      limit: 4
    });

    // Transform the result into the desired format
    const data = recentBookings.map(booking => {
      const totalPrice = parseFloat(booking.total_price) || 0;
      const insuranceTotal = parseFloat(booking.insurance_total) || 0;
      return {
        customerName: `${booking.customer.first_name} ${booking.customer.last_name}`,
        carModel: `${booking.car.make} ${booking.car.model} ${booking.car.year}`,
        startDate: booking.start_date,
        status: booking.status,
        revenue: Math.round((totalPrice + insuranceTotal) * 100) / 100,
        insuranceRevenue: insuranceTotal > 0 ? insuranceTotal : null
      };
    });

    res.status(200).json({
      success: true,
      data: data
    });
  } catch (error) {
    next(error);
  }
};

const getOwnerStats = async (req, res, next) => {
  try {
    const tenantId = req.user.tenant_id;
    const { Branch, User } = require('../models');

    const now = new Date();

    // Current month date range
    const currentMonthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const currentMonthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59);

    // Previous month date range
    const previousMonthStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const previousMonthEnd = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59);

    // Current year start
    const currentYearStart = new Date(now.getFullYear(), 0, 1);

    // Previous year end date
    const previousYearEnd = new Date(now.getFullYear() - 1, 11, 31, 23, 59, 59);

    // Base where clause for tenant
    const baseTenantWhere = {
      tenant_id: tenantId
    };

    // 1. Calculate TOTAL REVENUE (all time up to now) - includes total_price + insurance_total
    const currentTotalPrice = await Booking.sum('total_price', {
      where: {
        ...baseTenantWhere,
        status: {
          [Op.notIn]: ['cancelled']
        },
        createdAt: {
          [Op.lte]: now
        }
      }
    }) || 0;
    const currentTotalInsurance = await Booking.sum('insurance_total', {
      where: {
        ...baseTenantWhere,
        status: {
          [Op.notIn]: ['cancelled']
        },
        createdAt: {
          [Op.lte]: now
        }
      }
    }) || 0;
    const currentTotalRevenue = currentTotalPrice + currentTotalInsurance;

    // Total revenue up to end of previous year
    const previousTotalPrice = await Booking.sum('total_price', {
      where: {
        ...baseTenantWhere,
        status: {
          [Op.notIn]: ['cancelled']
        },
        createdAt: {
          [Op.lte]: previousYearEnd
        }
      }
    }) || 0;
    const previousTotalInsurance = await Booking.sum('insurance_total', {
      where: {
        ...baseTenantWhere,
        status: {
          [Op.notIn]: ['cancelled']
        },
        createdAt: {
          [Op.lte]: previousYearEnd
        }
      }
    }) || 0;
    const previousTotalRevenue = previousTotalPrice + previousTotalInsurance;

    // 2. Calculate MONTHLY REVENUE (current month)
    const currentMonthlyPrice = await Booking.sum('total_price', {
      where: {
        ...baseTenantWhere,
        status: {
          [Op.notIn]: ['cancelled']
        },
        createdAt: {
          [Op.between]: [currentMonthStart, currentMonthEnd]
        }
      }
    }) || 0;
    const currentMonthlyInsurance = await Booking.sum('insurance_total', {
      where: {
        ...baseTenantWhere,
        status: {
          [Op.notIn]: ['cancelled']
        },
        createdAt: {
          [Op.between]: [currentMonthStart, currentMonthEnd]
        }
      }
    }) || 0;
    const currentMonthlyRevenue = currentMonthlyPrice + currentMonthlyInsurance;

    // Previous month revenue
    const previousMonthlyPrice = await Booking.sum('total_price', {
      where: {
        ...baseTenantWhere,
        status: {
          [Op.notIn]: ['cancelled']
        },
        createdAt: {
          [Op.between]: [previousMonthStart, previousMonthEnd]
        }
      }
    }) || 0;
    const previousMonthlyInsurance = await Booking.sum('insurance_total', {
      where: {
        ...baseTenantWhere,
        status: {
          [Op.notIn]: ['cancelled']
        },
        createdAt: {
          [Op.between]: [previousMonthStart, previousMonthEnd]
        }
      }
    }) || 0;
    const previousMonthlyRevenue = previousMonthlyPrice + previousMonthlyInsurance;

    // 3. Count TOTAL BRANCHES (current)
    const currentTotalBranches = await Branch.count({
      where: {
        tenant_id: tenantId
      }
    });

    // Branches created up to previous year
    const previousTotalBranches = await Branch.count({
      where: {
        tenant_id: tenantId,
        createdAt: {
          [Op.lte]: previousYearEnd
        }
      }
    });

    // 4. Count TOTAL USERS (current)
    const currentTotalUsers = await User.count({
      where: {
        tenant_id: tenantId
      }
    });

    // Users created up to previous year
    const previousTotalUsers = await User.count({
      where: {
        tenant_id: tenantId,
        createdAt: {
          [Op.lte]: previousYearEnd
        }
      }
    });

    // 5. Count TOTAL CARS (current)
    const currentTotalCars = await Car.count({
      where: {
        tenant_id: tenantId
      }
    });

    // Cars created up to previous year
    const previousTotalCars = await Car.count({
      where: {
        tenant_id: tenantId,
        createdAt: {
          [Op.lte]: previousYearEnd
        }
      }
    });

    // 6. Count ACTIVE BOOKINGS (current)
    const currentActiveBookings = await Booking.count({
      where: {
        ...baseTenantWhere,
        status: 'active'
      }
    });

    // Active bookings from previous month
    const previousActiveBookings = await Booking.count({
      where: {
        ...baseTenantWhere,
        status: 'active',
        createdAt: {
          [Op.between]: [previousMonthStart, previousMonthEnd]
        }
      }
    });

    // 7. Calculate MAINTENANCE LOSS
    const { MaintenanceTicket: OwnerMaintenanceTicket } = require('../models');

    const currentMaintenanceLoss = await OwnerMaintenanceTicket.sum('cost', {
      where: {
        ...baseTenantWhere,
        createdAt: {
          [Op.between]: [currentMonthStart, currentMonthEnd]
        }
      }
    }) || 0;

    const previousMaintenanceLoss = await OwnerMaintenanceTicket.sum('cost', {
      where: {
        ...baseTenantWhere,
        createdAt: {
          [Op.between]: [previousMonthStart, previousMonthEnd]
        }
      }
    }) || 0;

    // 8. Calculate FUEL CHARGES
    const currentFuelCharges = await Booking.sum('fuel_charge', {
      where: {
        ...baseTenantWhere,
        status: 'completed',
        createdAt: { [Op.between]: [currentMonthStart, currentMonthEnd] }
      }
    }) || 0;

    const previousFuelCharges = await Booking.sum('fuel_charge', {
      where: {
        ...baseTenantWhere,
        status: 'completed',
        createdAt: { [Op.between]: [previousMonthStart, previousMonthEnd] }
      }
    }) || 0;

    // Build stats array response
    const stats = [
      {
        key: 'TOTAL_REVENUE',
        value: Math.round(currentTotalRevenue * 100) / 100
      },
      {
        key: 'MONTHLY_REVENUE',
        value: Math.round(currentMonthlyRevenue * 100) / 100
      },
      {
        key: 'TOTAL_BRANCHES',
        value: currentTotalBranches
      },
      {
        key: 'TOTAL_USERS',
        value: currentTotalUsers
      },
      {
        key: 'TOTAL_CARS',
        value: currentTotalCars
      },
      {
        key: 'ACTIVE_BOOKINGS',
        value: currentActiveBookings
      },
      {
        key: 'MAINTENANCE_LOSS',
        value: Math.round(currentMaintenanceLoss * 100) / 100
      },
      {
        key: 'FUEL_CHARGES',
        value: Math.round(currentFuelCharges * 100) / 100
      },
      {
        key: 'INSURANCE_REVENUE',
        value: Math.round(currentMonthlyInsurance * 100) / 100
      }
    ];

    res.status(200).json({
      success: true,
      data: {
        stats,
        period: {
          start: currentYearStart.toISOString().split('T')[0],
          end: now.toISOString().split('T')[0]
        },
        rawData: {
          totalRevenue: {
            current: Math.round(currentTotalRevenue * 100) / 100,
            previous: Math.round(previousTotalRevenue * 100) / 100
          },
          monthlyRevenue: {
            current: Math.round(currentMonthlyRevenue * 100) / 100,
            previous: Math.round(previousMonthlyRevenue * 100) / 100
          },
          totalBranches: {
            current: currentTotalBranches,
            previous: previousTotalBranches
          },
          totalUsers: {
            current: currentTotalUsers,
            previous: previousTotalUsers
          },
          totalCars: {
            current: currentTotalCars,
            previous: previousTotalCars
          },
          activeBookings: {
            current: currentActiveBookings,
            previous: previousActiveBookings
          },
          maintenanceLoss: {
            current: Math.round(currentMaintenanceLoss * 100) / 100,
            previous: Math.round(previousMaintenanceLoss * 100) / 100
          },
          fuelCharges: {
            current: Math.round(currentFuelCharges * 100) / 100,
            previous: Math.round(previousFuelCharges * 100) / 100
          },
          insuranceRevenue: {
            current: Math.round(currentMonthlyInsurance * 100) / 100,
            previous: Math.round(previousMonthlyInsurance * 100) / 100
          }
        }
      }
    });
  } catch (error) {
    next(error);
  }
};

const getOwnerRevenue = async (req, res, next) => {
  try {
    const { months = 6 } = req.query;
    const tenantId = req.user.tenant_id;

    const numberOfMonths = parseInt(months);
    if (isNaN(numberOfMonths) || numberOfMonths < 1 || numberOfMonths > 12) {
      return res.status(400).json({
        success: false,
        message: 'months must be a number between 1 and 12'
      });
    }

    const now = new Date();
    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const revenueData = [];

    // Base where clause for tenant (all branches)
    const baseWhere = {
      tenant_id: tenantId,
      status: {
        [Op.notIn]: ['cancelled']
      }
    };

    // Loop through the last N months
    for (let i = numberOfMonths - 1; i >= 0; i--) {
      const monthDate = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const monthStart = new Date(monthDate.getFullYear(), monthDate.getMonth(), 1);
      const monthEnd = new Date(monthDate.getFullYear(), monthDate.getMonth() + 1, 0, 23, 59, 59);

      // Get revenue for this month (all branches) - includes total_price + insurance_total
      const totalPrice = await Booking.sum('total_price', {
        where: {
          ...baseWhere,
          createdAt: {
            [Op.between]: [monthStart, monthEnd]
          }
        }
      }) || 0;

      const insuranceRevenue = await Booking.sum('insurance_total', {
        where: {
          ...baseWhere,
          createdAt: {
            [Op.between]: [monthStart, monthEnd]
          }
        }
      }) || 0;

      const revenue = totalPrice + insuranceRevenue;

      revenueData.push({
        month: `${monthNames[monthDate.getMonth()]} ${monthDate.getFullYear()}`,
        revenue: Math.round(revenue * 100) / 100,
        insuranceRevenue: Math.round(insuranceRevenue * 100) / 100
      });
    }

    res.status(200).json({
      success: true,
      data: revenueData
    });
  } catch (error) {
    next(error);
  }
};

const getBranchPerformance = async (req, res, next) => {
  try {
    const { limit = 5 } = req.query;
    const tenantId = req.user.tenant_id;
    const { Branch } = require('../models');

    // Validate limit parameter
    let limitNumber = null;
    if (limit) {
      limitNumber = parseInt(limit);
      if (isNaN(limitNumber) || limitNumber < 1) {
        return res.status(400).json({
          success: false,
          message: 'limit must be a positive number'
        });
      }
    }

    // Get all branches for this tenant
    const branches = await Branch.findAll({
      where: {
        tenant_id: tenantId
      },
      attributes: ['id', 'name']
    });

    // Calculate revenue for each branch (includes total_price + insurance_total)
    const branchPerformance = await Promise.all(
      branches.map(async (branch) => {
        const baseWhere = {
          tenant_id: tenantId,
          branch_id: branch.id,
          status: {
            [Op.notIn]: ['cancelled']
          }
        };

        const totalPrice = await Booking.sum('total_price', {
          where: baseWhere
        }) || 0;

        const insuranceRevenue = await Booking.sum('insurance_total', {
          where: baseWhere
        }) || 0;

        const revenue = totalPrice + insuranceRevenue;

        return {
          branchName: branch.name,
          revenue: Math.round(revenue * 100) / 100,
          insuranceRevenue: Math.round(insuranceRevenue * 100) / 100
        };
      })
    );

    // Sort by revenue in descending order (highest first)
    branchPerformance.sort((a, b) => b.revenue - a.revenue);

    // Apply limit if specified
    const finalData = limitNumber ? branchPerformance.slice(0, limitNumber) : branchPerformance;

    res.status(200).json({
      success: true,
      data: finalData
    });
  } catch (error) {
    next(error);
  }
};

const getUserGrowth = async (req, res, next) => {
  try {
    const { months = 12 } = req.query;
    const tenantId = req.user.tenant_id;

    const numberOfMonths = parseInt(months);
    if (isNaN(numberOfMonths) || numberOfMonths < 1 || numberOfMonths > 24) {
      return res.status(400).json({
        success: false,
        message: 'months must be a number between 1 and 24'
      });
    }

    const now = new Date();
    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const userGrowthData = [];

    // Base where clause for tenant
    const baseWhere = {
      tenant_id: tenantId
    };

    // Loop through the last N months
    for (let i = numberOfMonths - 1; i >= 0; i--) {
      const monthDate = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const monthStart = new Date(monthDate.getFullYear(), monthDate.getMonth(), 1);
      const monthEnd = new Date(monthDate.getFullYear(), monthDate.getMonth() + 1, 0, 23, 59, 59);

      // Count unique users who made bookings this month
      const uniqueUsers = await Booking.count({
        where: {
          ...baseWhere,
          createdAt: {
            [Op.between]: [monthStart, monthEnd]
          }
        },
        distinct: true,
        col: 'user_id'
      });

      userGrowthData.push({
        month: `${monthNames[monthDate.getMonth()]} ${monthDate.getFullYear()}`,
        users: uniqueUsers
      });
    }

    res.status(200).json({
      success: true,
      data: userGrowthData
    });
  } catch (error) {
    next(error);
  }
};

const getTopBranches = async (req, res, next) => {
  try {
    const { limit = 5 } = req.query;
    const tenantId = req.user.tenant_id;
    const { Branch } = require('../models');

    // Validate limit parameter
    const limitNumber = parseInt(limit);
    if (isNaN(limitNumber) || limitNumber < 1) {
      return res.status(400).json({
        success: false,
        message: 'limit must be a positive number'
      });
    }

    // Get current year date range
    const now = new Date();
    const currentYearStart = new Date(now.getFullYear(), 0, 1);
    const currentYearEnd = new Date(now.getFullYear(), 11, 31, 23, 59, 59);

    // Get all branches for this tenant
    const branches = await Branch.findAll({
      where: {
        tenant_id: tenantId
      },
      attributes: ['id', 'name', 'city', 'state', 'country']
    });

    // Calculate stats for each branch (includes total_price + insurance_total)
    const branchStats = await Promise.all(
      branches.map(async (branch) => {
        const revenueWhere = {
          tenant_id: tenantId,
          branch_id: branch.id,
          status: {
            [Op.notIn]: ['cancelled']
          },
          createdAt: {
            [Op.between]: [currentYearStart, currentYearEnd]
          }
        };

        // Calculate revenue for current year
        const totalPrice = await Booking.sum('total_price', {
          where: revenueWhere
        }) || 0;

        const insuranceRevenue = await Booking.sum('insurance_total', {
          where: revenueWhere
        }) || 0;

        const revenue = totalPrice + insuranceRevenue;

        // Count total cars in this branch
        const carsCount = await Car.count({
          where: {
            tenant_id: tenantId,
            branch_id: branch.id
          }
        });

        // Count bookings for current year
        const bookingsCount = await Booking.count({
          where: {
            tenant_id: tenantId,
            branch_id: branch.id,
            createdAt: {
              [Op.between]: [currentYearStart, currentYearEnd]
            }
          }
        });

        // Build location string
        const locationParts = [];
        if (branch.city) locationParts.push(branch.city);
        if (branch.state) locationParts.push(branch.state);
        if (branch.country) locationParts.push(branch.country);
        const location = locationParts.join(', ') || 'N/A';

        return {
          name: branch.name,
          location: location,
          revenue: Math.round(revenue * 100) / 100,
          insuranceRevenue: Math.round(insuranceRevenue * 100) / 100,
          cars: carsCount,
          bookings: bookingsCount
        };
      })
    );

    // Sort by revenue in descending order (highest first)
    branchStats.sort((a, b) => b.revenue - a.revenue);

    // Apply limit
    const topBranches = branchStats.slice(0, limitNumber);

    res.status(200).json({
      success: true,
      data: topBranches
    });
  } catch (error) {
    next(error);
  }
};

const getBranchComparison = async (req, res, next) => {
  try {
    const tenantId = req.user.tenant_id;
    const { Branch, MaintenanceTicket } = require('../models');

    const now = new Date();
    const currentMonthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const currentMonthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59);

    const branches = await Branch.findAll({
      where: { tenant_id: tenantId },
      attributes: ['id', 'name']
    });

    const comparison = await Promise.all(
      branches.map(async (branch) => {
        const baseWhere = { tenant_id: tenantId, branch_id: branch.id };
        const revenueWhere = {
          ...baseWhere,
          status: { [Op.notIn]: ['cancelled'] },
          createdAt: { [Op.between]: [currentMonthStart, currentMonthEnd] }
        };

        const totalPrice = await Booking.sum('total_price', {
          where: revenueWhere
        }) || 0;

        const insuranceRevenue = await Booking.sum('insurance_total', {
          where: revenueWhere
        }) || 0;

        const revenue = totalPrice + insuranceRevenue;

        const bookings = await Booking.count({
          where: {
            ...baseWhere,
            createdAt: { [Op.between]: [currentMonthStart, currentMonthEnd] }
          }
        });

        const totalCars = await Car.count({ where: { tenant_id: tenantId, branch_id: branch.id } });
        const rentedCars = await Car.count({ where: { tenant_id: tenantId, branch_id: branch.id, status: 'Rented' } });
        const utilization = totalCars > 0 ? Math.round((rentedCars / totalCars) * 100) : 0;

        const vehiclesInMaintenance = await MaintenanceTicket.count({
          where: {
            ...baseWhere,
            status: { [Op.in]: ['todo', 'in_progress'] }
          },
          distinct: true,
          col: 'car_id'
        });

        const maintenanceLoss = await MaintenanceTicket.sum('cost', {
          where: {
            ...baseWhere,
            createdAt: { [Op.between]: [currentMonthStart, currentMonthEnd] }
          }
        }) || 0;

        const fuelCharges = await Booking.sum('fuel_charge', {
          where: {
            ...baseWhere,
            status: 'completed',
            createdAt: { [Op.between]: [currentMonthStart, currentMonthEnd] }
          }
        }) || 0;

        const roundedRevenue = Math.round(revenue * 100) / 100;
        const roundedInsuranceRevenue = Math.round(insuranceRevenue * 100) / 100;
        const roundedMaintenanceLoss = Math.round(maintenanceLoss * 100) / 100;
        const roundedFuelCharges = Math.round(fuelCharges * 100) / 100;
        const totalLoss = Math.round((roundedMaintenanceLoss + roundedFuelCharges) * 100) / 100;

        return {
          branch: branch.name,
          revenue: roundedRevenue,
          insuranceRevenue: roundedInsuranceRevenue,
          bookings,
          utilization,
          vehiclesInMaintenance,
          maintenanceLoss: roundedMaintenanceLoss,
          fuelCharges: roundedFuelCharges,
          totalLoss,
          netProfit: Math.round((roundedRevenue - totalLoss) * 100) / 100
        };
      })
    );

    comparison.sort((a, b) => b.revenue - a.revenue);

    res.status(200).json({
      success: true,
      data: comparison
    });
  } catch (error) {
    next(error);
  }
};

const getOwnerBranchComparison = async (req, res, next) => {
  try {
    const tenantId = req.user.tenant_id;
    const { Branch, MaintenanceTicket } = require('../models');

    const now = new Date();
    const currentMonthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const currentMonthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59);

    const branches = await Branch.findAll({
      where: { tenant_id: tenantId },
      attributes: ['id', 'name']
    });

    const comparison = await Promise.all(
      branches.map(async (branch) => {
        const baseWhere = { tenant_id: tenantId, branch_id: branch.id };
        const revenueWhere = {
          ...baseWhere,
          status: { [Op.notIn]: ['cancelled'] },
          createdAt: { [Op.between]: [currentMonthStart, currentMonthEnd] }
        };

        const totalPrice = await Booking.sum('total_price', {
          where: revenueWhere
        }) || 0;

        const insuranceRevenue = await Booking.sum('insurance_total', {
          where: revenueWhere
        }) || 0;

        const revenue = totalPrice + insuranceRevenue;

        const bookings = await Booking.count({
          where: {
            ...baseWhere,
            createdAt: { [Op.between]: [currentMonthStart, currentMonthEnd] }
          }
        });

        const totalCars = await Car.count({ where: { tenant_id: tenantId, branch_id: branch.id } });
        const rentedCars = await Car.count({ where: { tenant_id: tenantId, branch_id: branch.id, status: 'Rented' } });
        const utilization = totalCars > 0 ? Math.round((rentedCars / totalCars) * 100) : 0;

        const avgDuration = await Booking.findOne({
          attributes: [[sequelize.fn('AVG', sequelize.col('total_days')), 'avgDays']],
          where: {
            ...baseWhere,
            status: { [Op.notIn]: ['cancelled'] },
            createdAt: { [Op.between]: [currentMonthStart, currentMonthEnd] }
          },
          raw: true
        });
        const avgRentalDuration = avgDuration && avgDuration.avgDays
          ? Math.round(parseFloat(avgDuration.avgDays) * 10) / 10
          : 0;

        const vehiclesInMaintenance = await MaintenanceTicket.count({
          where: {
            ...baseWhere,
            status: { [Op.in]: ['todo', 'in_progress'] }
          },
          distinct: true,
          col: 'car_id'
        });

        const maintenanceLoss = await MaintenanceTicket.sum('cost', {
          where: {
            ...baseWhere,
            createdAt: { [Op.between]: [currentMonthStart, currentMonthEnd] }
          }
        }) || 0;

        const fuelCharges = await Booking.sum('fuel_charge', {
          where: {
            ...baseWhere,
            status: 'completed',
            createdAt: { [Op.between]: [currentMonthStart, currentMonthEnd] }
          }
        }) || 0;

        const roundedRevenue = Math.round(revenue * 100) / 100;
        const roundedInsuranceRevenue = Math.round(insuranceRevenue * 100) / 100;
        const roundedMaintenanceLoss = Math.round(maintenanceLoss * 100) / 100;
        const roundedFuelCharges = Math.round(fuelCharges * 100) / 100;
        const totalLoss = Math.round((roundedMaintenanceLoss + roundedFuelCharges) * 100) / 100;

        return {
          branch: branch.name,
          revenue: roundedRevenue,
          insuranceRevenue: roundedInsuranceRevenue,
          bookings,
          utilization,
          avgRentalDuration,
          vehiclesInMaintenance,
          maintenanceLoss: roundedMaintenanceLoss,
          fuelCharges: roundedFuelCharges,
          totalLoss,
          netProfit: Math.round((roundedRevenue - totalLoss) * 100) / 100
        };
      })
    );

    comparison.sort((a, b) => b.revenue - a.revenue);

    res.status(200).json({
      success: true,
      data: comparison
    });
  } catch (error) {
    next(error);
  }
};

const getStaffComparison = async (req, res, next) => {
  try {
    const { branchId, fromDate, toDate } = req.query;
    const tenantId = req.user.tenant_id;

    if (!branchId || !fromDate || !toDate) {
      return res.status(400).json({
        success: false,
        message: 'branchId, fromDate, and toDate are required'
      });
    }

    const from = new Date(fromDate);
    const to = new Date(toDate + 'T23:59:59');

    const staffUsers = await User.findAll({
      where: {
        tenant_id: tenantId,
        role: 'operations_staff',
        status: 'active'
      },
      attributes: ['id', 'first_name', 'last_name']
    });

    const data = await Promise.all(
      staffUsers.map(async (user) => {
        const completedTickets = await MaintenanceTicket.count({
          where: {
            assigned_to: user.id,
            branch_id: branchId,
            tenant_id: tenantId,
            status: 'done',
            completed_at: { [Op.between]: [from, to] }
          }
        });

        return {
          userId: user.id,
          name: `${user.first_name} ${user.last_name}`,
          completedTickets
        };
      })
    );

    data.sort((a, b) => b.completedTickets - a.completedTickets);

    res.status(200).json({
      success: true,
      data
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getBranchManagerStats,
  getRevenueByMonth,
  getFleetStatus,
  getWeeklyBookings,
  getPopularCars,
  getRecentBookings,
  getOwnerStats,
  getOwnerRevenue,
  getBranchPerformance,
  getUserGrowth,
  getTopBranches,
  getBranchComparison,
  getOwnerBranchComparison,
  getStaffComparison
};
