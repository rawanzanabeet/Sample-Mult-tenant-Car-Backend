'use strict';

module.exports = {
  up: async (queryInterface, Sequelize) => {
    await queryInterface.addColumn('bookings', 'fuel_charge', {
      type: Sequelize.DECIMAL(10, 2),
      allowNull: true,
      after: 'invoice_path'
    });
  },

  down: async (queryInterface, Sequelize) => {
    await queryInterface.removeColumn('bookings', 'fuel_charge');
  }
};
