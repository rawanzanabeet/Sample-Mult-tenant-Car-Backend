const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const CarHealth = sequelize.define('CarHealth', {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true
    },
    car_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: {
        model: 'cars',
        key: 'id'
      },
      onUpdate: 'CASCADE',
      onDelete: 'CASCADE'
    },
    tenant_id: {
      type: DataTypes.UUID,
      allowNull: false,
      references: {
        model: 'tenants',
        key: 'id'
      },
      onUpdate: 'CASCADE',
      onDelete: 'CASCADE'
    },
    booking_id: {
      type: DataTypes.INTEGER,
      allowNull: true,
      references: {
        model: 'bookings',
        key: 'id'
      },
      onUpdate: 'CASCADE',
      onDelete: 'SET NULL',
      comment: 'Booking that triggered this record, null if manually created'
    },
    mileage_returned: {
      type: DataTypes.INTEGER,
      allowNull: false
    },
    engine_oil_status: {
      type: DataTypes.ENUM('good', 'fair', 'needs_change'),
      allowNull: false
    },
    fuel_level: {
      type: DataTypes.ENUM('full', 'three_quarters', 'half', 'quarter', 'empty'),
      allowNull: false
    },
    last_oil_change_km: {
      type: DataTypes.INTEGER,
      allowNull: true
    },
    last_oil_change_date: {
      type: DataTypes.DATEONLY,
      allowNull: true
    },
    engine_hours: {
      type: DataTypes.FLOAT,
      allowNull: true
    },
    last_service_date: {
      type: DataTypes.DATEONLY,
      allowNull: true
    },
    downtime_days: {
      type: DataTypes.INTEGER,
      allowNull: true
    },
    driving_intensity: {
      type: DataTypes.ENUM('low', 'moderate', 'high', 'extreme'),
      allowNull: true
    },
    notes: {
      type: DataTypes.STRING,
      allowNull: true
    }
  }, {
    tableName: 'car_health',
    timestamps: true,
    underscored: true,
    indexes: [
      { fields: ['car_id'] },
      { fields: ['tenant_id'] },
      { fields: ['booking_id'] }
    ]
  });

  CarHealth.associate = (models) => {
    CarHealth.belongsTo(models.Car, {
      foreignKey: 'car_id',
      as: 'car'
    });
    CarHealth.belongsTo(models.Tenant, {
      foreignKey: 'tenant_id',
      as: 'tenant'
    });
    CarHealth.belongsTo(models.Booking, {
      foreignKey: 'booking_id',
      as: 'booking'
    });
  };

  return CarHealth;
};
