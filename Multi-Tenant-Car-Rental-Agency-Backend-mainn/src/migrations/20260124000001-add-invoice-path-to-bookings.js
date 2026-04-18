'use strict';

module.exports = {
  up: async (queryInterface, Sequelize) => {
    await queryInterface.addColumn('bookings', 'invoice_path', {
      type: Sequelize.STRING(500),
      allowNull: true,
      comment: 'Path to the invoice PDF file'
    });
  },

  down: async (queryInterface, Sequelize) => {
    await queryInterface.removeColumn('bookings', 'invoice_path');
  }
};
