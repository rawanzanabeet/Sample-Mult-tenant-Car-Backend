'use strict';

module.exports = {
  up: async (queryInterface, Sequelize) => {
    await queryInterface.addColumn('bookings', 'insurance_plan', {
      type: Sequelize.ENUM('none', 'basic', 'standard', 'full'),
      allowNull: true,
      defaultValue: 'none',
      comment: 'Insurance plan selected for the booking'
    });

    await queryInterface.addColumn('bookings', 'insurance_daily_rate', {
      type: Sequelize.DECIMAL(10, 2),
      allowNull: true,
      comment: 'Daily insurance rate at time of booking'
    });

    await queryInterface.addColumn('bookings', 'insurance_total', {
      type: Sequelize.DECIMAL(10, 2),
      allowNull: true,
      comment: 'Total insurance cost (insurance_daily_rate * total_days)'
    });
  },

  down: async (queryInterface, Sequelize) => {
    await queryInterface.removeColumn('bookings', 'insurance_plan');
    await queryInterface.removeColumn('bookings', 'insurance_daily_rate');
    await queryInterface.removeColumn('bookings', 'insurance_total');
  }
};
