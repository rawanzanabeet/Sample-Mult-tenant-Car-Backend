const { Tenant, User, Branch, Car, Booking } = require('../models');

/**
 * Get platform-wide stats (Admin only)
 * GET /api/admin/dashboard/stats
 */
const getStats = async (req, res, next) => {
  try {
    const [
      totalTenants,
      activeTenants,
      suspendedTenants,
      totalUsers,
      totalBranches,
      totalCars,
      totalBookings
    ] = await Promise.all([
      Tenant.count(),
      Tenant.count({ where: { status: 'active' } }),
      Tenant.count({ where: { status: 'suspended' } }),
      User.count({ where: { type: 'BUSINESS' } }),
      Branch.count(),
      Car.count(),
      Booking.count()
    ]);

    res.status(200).json({
      success: true,
      data: {
        tenants: { total: totalTenants, active: activeTenants, suspended: suspendedTenants },
        users: { total: totalUsers },
        branches: { total: totalBranches },
        cars: { total: totalCars },
        bookings: { total: totalBookings }
      }
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getStats
};
