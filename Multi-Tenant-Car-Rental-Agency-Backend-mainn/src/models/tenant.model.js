const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const Tenant = sequelize.define('Tenant', {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true
    },
    name: {
      type: DataTypes.STRING(255),
      allowNull: false
    },
    subdomain: {
      type: DataTypes.STRING(100),
      allowNull: false,
      unique: true,
      validate: {
        is: /^[a-z0-9-]+$/i,
        len: [3, 100]
      },
      comment: 'Unique subdomain for the tenant (e.g., car1agency)'
    },
    company_name: {
      type: DataTypes.STRING(255),
      allowNull: true
    },
    email: {
      type: DataTypes.STRING(255),
      allowNull: true,
      validate: {
        isEmail: true
      }
    },
    phone: {
      type: DataTypes.STRING(50),
      allowNull: true
    },
    address: {
      type: DataTypes.TEXT,
      allowNull: true
    },
    status: {
      type: DataTypes.ENUM('active', 'inactive', 'suspended'),
      defaultValue: 'active'
    },
    currency: {
      type: DataTypes.STRING(3),
      allowNull: true,
      validate: {
        len: [3, 3],
        isUppercase: true
      },
      comment: 'ISO 4217 currency code (e.g., USD, EUR, GBP)'
    },
    logo: {
      type: DataTypes.STRING(255),
      allowNull: true,
      comment: 'Path to tenant logo file (e.g., /assets/logos/tenant-uuid.png)'
    },
    primary_color: {
      type: DataTypes.STRING(7),
      allowNull: true,
      validate: {
        is: /^#[0-9A-Fa-f]{6}$/
      },
      comment: 'Primary brand color in hex format (e.g., #FF5733)'
    },
    secondary_color: {
      type: DataTypes.STRING(7),
      allowNull: true,
      validate: {
        is: /^#[0-9A-Fa-f]{6}$/
      },
      comment: 'Secondary brand color in hex format (e.g., #33FF57)'
    },
    tertiary_color: {
      type: DataTypes.STRING(7),
      allowNull: true,
      validate: {
        is: /^#[0-9A-Fa-f]{6}$/
      },
      comment: 'Tertiary brand color in hex format (e.g., #3357FF)'
    },
    settings: {
      type: DataTypes.JSON,
      allowNull: true,
      defaultValue: {}
    },
    // Subscription tracking fields
    subscription_plan_id: {
      type: DataTypes.INTEGER,
      allowNull: true,
      comment: 'Reference to the subscription plan'
    },
    remaining_cars: {
      type: DataTypes.INTEGER,
      allowNull: true,
      comment: 'Remaining cars that can be added (null = unlimited)'
    },
    remaining_monthly_bookings: {
      type: DataTypes.INTEGER,
      allowNull: true,
      comment: 'Remaining bookings this month (null = unlimited)'
    },
    remaining_users: {
      type: DataTypes.INTEGER,
      allowNull: true,
      comment: 'Remaining users that can be added (null = unlimited)'
    },
    bookings_reset_date: {
      type: DataTypes.DATE,
      allowNull: true,
      comment: 'Date when monthly bookings counter resets'
    },
    // Feature flags from subscription
    has_white_label_domain: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
      comment: 'Whether white-label domain is enabled'
    },
    has_online_payments: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
      comment: 'Whether online payments are enabled'
    },
    has_bulk_import: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
      comment: 'Whether bulk import is enabled'
    },
    has_ai_pricing: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
      comment: 'Whether AI pricing is enabled'
    },
    has_tenant_export: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
      comment: 'Whether tenant export is enabled'
    }
  }, {
    tableName: 'tenants',
    timestamps: true,
    underscored: true
  });

  Tenant.associate = (models) => {
    Tenant.hasMany(models.User, {
      foreignKey: 'tenant_id',
      as: 'users'
    });

    Tenant.hasMany(models.Branch, {
      foreignKey: 'tenant_id',
      as: 'branches'
    });

    Tenant.hasMany(models.Car, {
      foreignKey: 'tenant_id',
      as: 'cars'
    });

    Tenant.belongsTo(models.SubscriptionPlan, {
      foreignKey: 'subscription_plan_id',
      as: 'subscriptionPlan'
    });
  };

  return Tenant;
};
