'use strict';

module.exports = {
  up: async (queryInterface, Sequelize) => {
    // Add new feature flag columns
    await queryInterface.addColumn('subscription_plans', 'has_cars_management', {
      type: Sequelize.BOOLEAN,
      allowNull: false,
      defaultValue: true,
      comment: 'Whether cars management feature is included'
    });

    await queryInterface.addColumn('subscription_plans', 'has_online_payments', {
      type: Sequelize.BOOLEAN,
      allowNull: false,
      defaultValue: false,
      comment: 'Whether online payments feature is included'
    });

    await queryInterface.addColumn('subscription_plans', 'has_bulk_import', {
      type: Sequelize.BOOLEAN,
      allowNull: false,
      defaultValue: false,
      comment: 'Whether bulk import feature is included'
    });

    await queryInterface.addColumn('subscription_plans', 'has_ai_pricing', {
      type: Sequelize.BOOLEAN,
      allowNull: false,
      defaultValue: false,
      comment: 'Whether AI pricing feature is included'
    });

    await queryInterface.addColumn('subscription_plans', 'has_tenant_export', {
      type: Sequelize.BOOLEAN,
      allowNull: false,
      defaultValue: false,
      comment: 'Whether tenant export feature is included'
    });

    // Update Max plan to have all features enabled
    await queryInterface.bulkUpdate('subscription_plans',
      {
        has_online_payments: true,
        has_bulk_import: true
      },
      {
        code: 'max'
      }
    );
  },

  down: async (queryInterface, Sequelize) => {
    await queryInterface.removeColumn('subscription_plans', 'has_cars_management');
    await queryInterface.removeColumn('subscription_plans', 'has_online_payments');
    await queryInterface.removeColumn('subscription_plans', 'has_bulk_import');
    await queryInterface.removeColumn('subscription_plans', 'has_ai_pricing');
    await queryInterface.removeColumn('subscription_plans', 'has_tenant_export');
  }
};
