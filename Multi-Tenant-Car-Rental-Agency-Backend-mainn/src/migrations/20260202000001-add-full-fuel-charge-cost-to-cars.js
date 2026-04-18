'use strict';

module.exports = {
  up: async (queryInterface, Sequelize) => {
    await queryInterface.addColumn('cars', 'full_fuel_charge_cost', {
      type: Sequelize.DECIMAL(10, 2),
      allowNull: true,
      after: 'overtime_rule_price_per_unit'
    });
  },

  down: async (queryInterface, Sequelize) => {
    await queryInterface.removeColumn('cars', 'full_fuel_charge_cost');
  }
};
