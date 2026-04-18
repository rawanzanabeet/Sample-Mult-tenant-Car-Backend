const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const SubscriptionPlan = sequelize.define('SubscriptionPlan', {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true
    },
    name: {
      type: DataTypes.STRING(50),
      allowNull: false,
      unique: true,
      comment: 'Plan name (Free, Pro, Max)'
    },
    code: {
      type: DataTypes.STRING(20),
      allowNull: false,
      unique: true,
      comment: 'Plan code for internal use (free, pro, max)'
    },
    description: {
      type: DataTypes.TEXT,
      allowNull: true,
      comment: 'Plan description'
    },
    max_cars: {
      type: DataTypes.INTEGER,
      allowNull: true,
      comment: 'Maximum number of cars allowed (null = unlimited)'
    },
    max_monthly_bookings: {
      type: DataTypes.INTEGER,
      allowNull: true,
      comment: 'Maximum monthly bookings allowed (null = unlimited)'
    },
    max_users: {
      type: DataTypes.INTEGER,
      allowNull: true,
      comment: 'Maximum number of users allowed (null = unlimited)'
    },
    has_cars_management: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: true,
      comment: 'Whether cars management feature is included'
    },
    has_white_label_domain: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
      comment: 'Whether white-label domain is included'
    },
    has_online_payments: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
      comment: 'Whether online payments feature is included'
    },
    has_bulk_import: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
      comment: 'Whether bulk import feature is included'
    },
    has_ai_pricing: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
      comment: 'Whether AI pricing feature is included'
    },
    has_tenant_export: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
      comment: 'Whether tenant export feature is included'
    },
    price: {
      type: DataTypes.DECIMAL(10, 2),
      allowNull: false,
      defaultValue: 0,
      comment: 'Monthly price in USD'
    },
    billing_cycle: {
      type: DataTypes.ENUM('monthly', 'yearly'),
      allowNull: false,
      defaultValue: 'monthly',
      comment: 'Billing cycle'
    },
    is_active: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: true,
      comment: 'Whether the plan is active and available'
    },
    sort_order: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
      comment: 'Display order for plans'
    }
  }, {
    tableName: 'subscription_plans',
    timestamps: true,
    underscored: true,
    indexes: [
      {
        fields: ['code']
      },
      {
        fields: ['is_active']
      },
      {
        fields: ['sort_order']
      }
    ]
  });

  return SubscriptionPlan;
};
