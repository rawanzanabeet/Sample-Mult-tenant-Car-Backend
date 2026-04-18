'use strict';

module.exports = {
  up: async (queryInterface, Sequelize) => {
    await queryInterface.addColumn('bookings', 'contract_path', {
      type: Sequelize.STRING(500),
      allowNull: true,
      comment: 'Path to the signed contract PDF file'
    });
  },

  down: async (queryInterface, Sequelize) => {
    await queryInterface.removeColumn('bookings', 'contract_path');
  }
};
