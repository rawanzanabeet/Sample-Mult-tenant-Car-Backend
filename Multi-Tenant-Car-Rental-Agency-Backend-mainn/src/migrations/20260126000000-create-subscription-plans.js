'use strict';

module.exports = {
  up: async (queryInterface, Sequelize) => {
    await queryInterface.createTable('subscription_plans', {
      id: {
        type: Sequelize.INTEGER,
        primaryKey: true,
        autoIncrement: true,
        allowNull: false
      },
      name: {
        type: Sequelize.STRING(50),
        allowNull: false,
        unique: true,
        comment: 'Plan name (Free, Pro, Max)'
      },
      code: {
        type: Sequelize.STRING(20),
        allowNull: false,
        unique: true,
        comment: 'Plan code for internal use (free, pro, max)'
      },
      description: {
        type: Sequelize.TEXT,
        allowNull: true,
        comment: 'Plan description'
      },
      max_cars: {
        type: Sequelize.INTEGER,
        allowNull: true,
        comment: 'Maximum number of cars allowed (null = unlimited)'
      },
      max_monthly_bookings: {
        type: Sequelize.INTEGER,
        allowNull: true,
        comment: 'Maximum monthly bookings allowed (null = unlimited)'
      },
      max_users: {
        type: Sequelize.INTEGER,
        allowNull: true,
        comment: 'Maximum number of users allowed (null = unlimited)'
      },
      has_white_label_domain: {
        type: Sequelize.BOOLEAN,
        allowNull: false,
        defaultValue: false,
        comment: 'Whether white-label domain is included'
      },
      price: {
        type: Sequelize.DECIMAL(10, 2),
        allowNull: false,
        defaultValue: 0,
        comment: 'Monthly price in USD'
      },
      billing_cycle: {
        type: Sequelize.ENUM('monthly', 'yearly'),
        allowNull: false,
        defaultValue: 'monthly',
        comment: 'Billing cycle'
      },
      is_active: {
        type: Sequelize.BOOLEAN,
        allowNull: false,
        defaultValue: true,
        comment: 'Whether the plan is active and available'
      },
      sort_order: {
        type: Sequelize.INTEGER,
        allowNull: false,
        defaultValue: 0,
        comment: 'Display order for plans'
      },
      created_at: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP')
      },
      updated_at: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP')
      }
    });

    // Add indexes
    await queryInterface.addIndex('subscription_plans', ['code']);
    await queryInterface.addIndex('subscription_plans', ['is_active']);
    await queryInterface.addIndex('subscription_plans', ['sort_order']);

    // Insert default plans
    await queryInterface.bulkInsert('subscription_plans', [
      {
        name: 'Free',
        code: 'free',
        description: 'Perfect for small businesses just getting started',
        max_cars: 5,
        max_monthly_bookings: 30,
        max_users: 1,
        has_white_label_domain: false,
        price: 0,
        billing_cycle: 'monthly',
        is_active: true,
        sort_order: 1,
        created_at: new Date(),
        updated_at: new Date()
      },
      {
        name: 'Pro',
        code: 'pro',
        description: 'Ideal for growing car rental businesses',
        max_cars: 50,
        max_monthly_bookings: 500,
        max_users: 5,
        has_white_label_domain: false,
        price: 49,
        billing_cycle: 'monthly',
        is_active: true,
        sort_order: 2,
        created_at: new Date(),
        updated_at: new Date()
      },
      {
        name: 'Max',
        code: 'max',
        description: 'Unlimited features for large enterprises',
        max_cars: null,
        max_monthly_bookings: null,
        max_users: null,
        has_white_label_domain: true,
        price: 149,
        billing_cycle: 'monthly',
        is_active: true,
        sort_order: 3,
        created_at: new Date(),
        updated_at: new Date()
      }
    ]);
  },

  down: async (queryInterface, Sequelize) => {
    await queryInterface.dropTable('subscription_plans');
  }
};
