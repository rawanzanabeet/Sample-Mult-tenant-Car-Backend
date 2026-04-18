const { Sequelize } = require('sequelize');
const config = require('../config/config');

const env = process.env.NODE_ENV || 'development';
const dbConfig = config[env];

const sequelize = new Sequelize(
  dbConfig.database,
  dbConfig.username,
  dbConfig.password,
  {
    host: dbConfig.host,
    port: dbConfig.port,
    dialect: dbConfig.dialect,
    logging: dbConfig.logging,
    pool: dbConfig.pool
  }
);

const db = {
  sequelize,
  Sequelize
};

// Import models here
db.Tenant = require('./tenant.model')(sequelize, Sequelize);
db.User = require('./user.model')(sequelize, Sequelize);
db.Branch = require('./branch.model')(sequelize, Sequelize);
db.Car = require('./car.model')(sequelize, Sequelize);
db.Booking = require('./booking.model')(sequelize, Sequelize);
db.ActivityLog = require('./activityLog.model')(sequelize, Sequelize);
db.SubscriptionPlan = require('./subscriptionPlan.model')(sequelize, Sequelize);
db.CarHealth = require('./carHealth.model')(sequelize, Sequelize);
db.MaintenanceTicket = require('./maintenanceTicket.model')(sequelize, Sequelize);
db.CarInsurance = require('./carInsurance.model')(sequelize, Sequelize);
db.BookingAccident = require('./bookingAccident.model')(sequelize, Sequelize);

// Set up associations
Object.keys(db).forEach(modelName => {
  if (db[modelName].associate) {
    db[modelName].associate(db);
  }
});

// Test database connection
const testConnection = async () => {
  try {
    await sequelize.authenticate();
    console.log('Sequelize: Database connection established successfully!');
  } catch (error) {
    console.error('Sequelize: Unable to connect to the database:', error.message);
  }
};

module.exports = { ...db, testConnection };
