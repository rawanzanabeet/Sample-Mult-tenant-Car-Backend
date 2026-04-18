'use strict';

module.exports = {
  up: async (queryInterface, Sequelize) => {
    await queryInterface.addColumn('maintenance_tickets', 'cost', {
      type: Sequelize.DECIMAL(10, 2),
      allowNull: true,
      defaultValue: 0,
      after: 'notes'
    });
  },

  down: async (queryInterface, Sequelize) => {
    await queryInterface.removeColumn('maintenance_tickets', 'cost');
  }
};
