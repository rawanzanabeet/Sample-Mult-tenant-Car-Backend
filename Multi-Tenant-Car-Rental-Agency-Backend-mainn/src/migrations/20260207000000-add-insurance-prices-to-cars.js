'use strict';

module.exports = {
  up: async (queryInterface, Sequelize) => {
    await queryInterface.addColumn('cars', 'basic_insurance_price', {
      type: Sequelize.DECIMAL(10, 2),
      allowNull: true,
      comment: 'Daily price for basic insurance coverage'
    });

    await queryInterface.addColumn('cars', 'standard_insurance_price', {
      type: Sequelize.DECIMAL(10, 2),
      allowNull: true,
      comment: 'Daily price for standard insurance coverage'
    });

    await queryInterface.addColumn('cars', 'full_insurance_price', {
      type: Sequelize.DECIMAL(10, 2),
      allowNull: true,
      comment: 'Daily price for full insurance coverage'
    });
  },

  down: async (queryInterface, Sequelize) => {
    await queryInterface.removeColumn('cars', 'basic_insurance_price');
    await queryInterface.removeColumn('cars', 'standard_insurance_price');
    await queryInterface.removeColumn('cars', 'full_insurance_price');
  }
};
