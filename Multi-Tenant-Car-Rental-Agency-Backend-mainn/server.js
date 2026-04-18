const express = require('express');
const http = require('http');
const cors = require('cors');
const bodyParser = require('body-parser');
const path = require('path');
require('dotenv').config();

const { testConnection: testMysqlConnection } = require('./src/config/database');
const { testConnection: testSequelizeConnection, sequelize } = require('./src/models');
const { startBookingReminderJob } = require('./src/utils/bookingReminderJob');
const { startInsuranceExpirationJob } = require('./src/utils/insuranceExpirationJob');
const { initSocketIO } = require('./src/utils/notificationService');

const app = express();

// Middleware
app.use(cors());
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));

// Serve static files from assets directory
app.use('/assets', express.static(path.join(__dirname, 'assets')));

// Test route
app.get('/', (req, res) => {
  res.json({ message: 'Welcome to Car Agency API' });
});

// Import routes
const authRoutes = require('./src/routes/auth.routes');
const userRoutes = require('./src/routes/user.routes');
const roleRoutes = require('./src/routes/role.routes');
const branchRoutes = require('./src/routes/branch.routes');
const carRoutes = require('./src/routes/car.routes');
const tenantRoutes = require('./src/routes/tenant.routes');
const publicRoutes = require('./src/routes/public.routes');
const bookingRoutes = require('./src/routes/booking.routes');
const businessBookingRoutes = require('./src/routes/business-booking.routes');
const dashboardRoutes = require('./src/routes/dashboard.routes');
const ownerDashboardRoutes = require('./src/routes/owner-dashboard.routes');
const subscriptionRoutes = require('./src/routes/subscription.routes');
const adminSubscriptionRoutes = require('./src/routes/admin-subscription.routes');
const adminTenantRoutes = require('./src/routes/admin-tenant.routes');
const adminDashboardRoutes = require('./src/routes/admin-dashboard.routes');
const maintenanceTicketRoutes = require('./src/routes/maintenanceTicket.routes');

// Public routes (no authentication required)
app.use('/api/public', publicRoutes);

// Protected routes
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/roles', roleRoutes);
app.use('/api/branches', branchRoutes);
app.use('/api/cars', carRoutes);
app.use('/api/tenant', tenantRoutes);
app.use('/api/customer/bookings', bookingRoutes);
app.use('/api/business/bookings', businessBookingRoutes);
app.use('/api/branch-manager/dashboard', dashboardRoutes);
app.use('/api/owner/dashboard', ownerDashboardRoutes);
app.use('/api/tenant/subscription', subscriptionRoutes);
app.use('/api/admin/subscriptions', adminSubscriptionRoutes);
app.use('/api/admin/tenants', adminTenantRoutes);
app.use('/api/admin/dashboard', adminDashboardRoutes);
app.use('/api/maintenance-tickets', maintenanceTicketRoutes);

// Error handling middleware
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({
    error: 'Something went wrong!',
    message: err.message
  });
});

// Start server
const PORT = process.env.PORT || 3000;

const startServer = async () => {
  try {
    // Test database connections
    await testMysqlConnection();
    await testSequelizeConnection();

    // Sync database schema with model changes
    console.log('Syncing database schema...');
    // await sequelize.sync({ alter: true });
    console.log('Database schema synced successfully');


    // Start cron jobs
    startBookingReminderJob();
    startInsuranceExpirationJob();

    const httpServer = http.createServer(app);
    initSocketIO(httpServer);

    httpServer.listen(PORT, () => {
      console.log(`Server is running on port ${PORT}`);
    });
  } catch (error) {
    console.error('Failed to start server:', error);
    process.exit(1);
  }
};

startServer();
