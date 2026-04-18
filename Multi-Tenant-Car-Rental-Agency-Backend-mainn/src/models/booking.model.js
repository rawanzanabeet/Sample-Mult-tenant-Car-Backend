const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const Booking = sequelize.define('Booking', {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true
    },
    user_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: {
        model: 'users',
        key: 'id'
      },
      onUpdate: 'CASCADE',
      onDelete: 'CASCADE',
      comment: 'Customer who made the booking'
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
    branch_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: {
        model: 'branches',
        key: 'id'
      },
      onUpdate: 'CASCADE',
      onDelete: 'CASCADE',
      comment: 'Branch where the car will be picked up'
    },
    tenant_id: {
      type: DataTypes.UUID,
      allowNull: false,
      references: {
        model: 'tenants',
        key: 'id'
      },
      onUpdate: 'CASCADE',
      onDelete: 'CASCADE',
      comment: 'Business/tenant that owns the car'
    },
    booking_type: {
      type: DataTypes.ENUM('daily', 'weekly', 'monthly'),
      allowNull: false,
      comment: 'Type of rental period'
    },
    start_date: {
      type: DataTypes.DATEONLY,
      allowNull: false,
      comment: 'Rental start date'
    },
    end_date: {
      type: DataTypes.DATEONLY,
      allowNull: false,
      comment: 'Rental end date'
    },
    total_days: {
      type: DataTypes.INTEGER,
      allowNull: false,
      comment: 'Total number of rental days'
    },
    daily_rate: {
      type: DataTypes.DECIMAL(10, 2),
      allowNull: false,
      comment: 'Rate per day based on booking type'
    },
    total_price: {
      type: DataTypes.DECIMAL(10, 2),
      allowNull: false,
      comment: 'Total rental price (daily_rate * total_days)'
    },
    mileage_received: {
      type: DataTypes.INTEGER,
      allowNull: true,
      comment: 'Car mileage when received by customer'
    },
    mileage_returned: {
      type: DataTypes.INTEGER,
      allowNull: true,
      comment: 'Car mileage when returned by customer'
    },
    status: {
      type: DataTypes.ENUM('pending', 'confirmed', 'active', 'completed', 'cancelled'),
      defaultValue: 'pending',
      allowNull: false,
      comment: 'Booking status: pending (awaiting confirmation), confirmed (approved), active (car picked up), completed (car returned), cancelled'
    },
    notes: {
      type: DataTypes.TEXT,
      allowNull: true,
      comment: 'Additional notes or special requests'
    },
    cancellation_reason: {
      type: DataTypes.TEXT,
      allowNull: true,
      comment: 'Reason for cancellation if status is cancelled'
    },
    contract_path: {
      type: DataTypes.STRING(500),
      allowNull: true,
      comment: 'Path to the signed contract PDF file'
    },
    invoice_path: {
      type: DataTypes.STRING(500),
      allowNull: true,
      comment: 'Path to the invoice PDF file'
    },
    fuel_charge: {
      type: DataTypes.DECIMAL(10, 2),
      allowNull: true,
      comment: 'Fuel charge applied when booking is completed'
    },
    insurance_plan: {
      type: DataTypes.ENUM('none', 'basic', 'standard', 'full'),
      allowNull: true,
      defaultValue: 'none',
      comment: 'Insurance plan selected for the booking'
    },
    insurance_daily_rate: {
      type: DataTypes.DECIMAL(10, 2),
      allowNull: true,
      comment: 'Daily insurance rate at time of booking'
    },
    insurance_total: {
      type: DataTypes.DECIMAL(10, 2),
      allowNull: true,
      comment: 'Total insurance cost (insurance_daily_rate * total_days)'
    }
  }, {
    tableName: 'bookings',
    timestamps: true,
    underscored: true,
    indexes: [
      {
        fields: ['user_id']
      },
      {
        fields: ['car_id']
      },
      {
        fields: ['branch_id']
      },
      {
        fields: ['tenant_id']
      },
      {
        fields: ['status']
      },
      {
        fields: ['start_date', 'end_date']
      }
    ]
  });

  Booking.associate = (models) => {
    Booking.belongsTo(models.User, {
      foreignKey: 'user_id',
      as: 'customer'
    });

    Booking.belongsTo(models.Car, {
      foreignKey: 'car_id',
      as: 'car'
    });

    Booking.belongsTo(models.Branch, {
      foreignKey: 'branch_id',
      as: 'branch'
    });

    Booking.belongsTo(models.Tenant, {
      foreignKey: 'tenant_id',
      as: 'tenant'
    });
  };

  return Booking;
};
