'use strict';

module.exports = {
  up: async (queryInterface, Sequelize) => {
    // Add subscription plan reference
    await queryInterface.addColumn('tenants', 'subscription_plan_id', {
      type: Sequelize.INTEGER,
      allowNull: true,
      references: {
        model: 'subscription_plans',
        key: 'id'
      },
      onUpdate: 'CASCADE',
      onDelete: 'SET NULL',
      comment: 'Reference to the subscription plan'
    });

    // Add remaining quota fields
    await queryInterface.addColumn('tenants', 'remaining_cars', {
      type: Sequelize.INTEGER,
      allowNull: true,
      comment: 'Remaining cars that can be added (null = unlimited)'
    });

    await queryInterface.addColumn('tenants', 'remaining_monthly_bookings', {
      type: Sequelize.INTEGER,
      allowNull: true,
      comment: 'Remaining bookings this month (null = unlimited)'
    });

    await queryInterface.addColumn('tenants', 'remaining_users', {
      type: Sequelize.INTEGER,
      allowNull: true,
      comment: 'Remaining users that can be added (null = unlimited)'
    });

    await queryInterface.addColumn('tenants', 'bookings_reset_date', {
      type: Sequelize.DATE,
      allowNull: true,
      comment: 'Date when monthly bookings counter resets'
    });

    // Add feature flags
    await queryInterface.addColumn('tenants', 'has_white_label_domain', {
      type: Sequelize.BOOLEAN,
      allowNull: false,
      defaultValue: false,
      comment: 'Whether white-label domain is enabled'
    });

    await queryInterface.addColumn('tenants', 'has_online_payments', {
      type: Sequelize.BOOLEAN,
      allowNull: false,
      defaultValue: false,
      comment: 'Whether online payments are enabled'
    });

    await queryInterface.addColumn('tenants', 'has_bulk_import', {
      type: Sequelize.BOOLEAN,
      allowNull: false,
      defaultValue: false,
      comment: 'Whether bulk import is enabled'
    });

    await queryInterface.addColumn('tenants', 'has_ai_pricing', {
      type: Sequelize.BOOLEAN,
      allowNull: false,
      defaultValue: false,
      comment: 'Whether AI pricing is enabled'
    });

    await queryInterface.addColumn('tenants', 'has_tenant_export', {
      type: Sequelize.BOOLEAN,
      allowNull: false,
      defaultValue: false,
      comment: 'Whether tenant export is enabled'
    });

    // Add index on subscription_plan_id
    await queryInterface.addIndex('tenants', ['subscription_plan_id']);
  },

  down: async (queryInterface, Sequelize) => {
    await queryInterface.removeColumn('tenants', 'subscription_plan_id');
    await queryInterface.removeColumn('tenants', 'remaining_cars');
    await queryInterface.removeColumn('tenants', 'remaining_monthly_bookings');
    await queryInterface.removeColumn('tenants', 'remaining_users');
    await queryInterface.removeColumn('tenants', 'bookings_reset_date');
    await queryInterface.removeColumn('tenants', 'has_white_label_domain');
    await queryInterface.removeColumn('tenants', 'has_online_payments');
    await queryInterface.removeColumn('tenants', 'has_bulk_import');
    await queryInterface.removeColumn('tenants', 'has_ai_pricing');
    await queryInterface.removeColumn('tenants', 'has_tenant_export');
  }
};
