const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const Car = sequelize.define('Car', {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true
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
    branch_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: {
        model: 'branches',
        key: 'id'
      },
      onUpdate: 'CASCADE',
      onDelete: 'CASCADE'
    },
    make: {
      type: DataTypes.STRING(100),
      allowNull: false
    },
    model: {
      type: DataTypes.STRING(100),
      allowNull: false
    },
    year: {
      type: DataTypes.INTEGER,
      allowNull: false,
      validate: {
        min: 1900,
        max: new Date().getFullYear() + 1
      }
    },
    trim: {
      type: DataTypes.STRING(100),
      allowNull: true
    },
    license_plate: {
      type: DataTypes.STRING(50),
      allowNull: true
    },
    vin: {
      type: DataTypes.STRING(17),
      allowNull: true
    },
    category: {
      type: DataTypes.ENUM('Economy', 'SUV', 'Luxury', 'Sedan', 'Truck', 'Van'),
      allowNull: true
    },
    color: {
      type: DataTypes.STRING(50),
      allowNull: true
    },
    fuel_type: {
      type: DataTypes.ENUM('Gasoline', 'Diesel', 'Electric', 'Hybrid'),
      allowNull: true
    },
    transmission: {
      type: DataTypes.ENUM('Automatic', 'Manual'),
      allowNull: true
    },
    current_mileage: {
      type: DataTypes.INTEGER,
      allowNull: true,
      defaultValue: 0,
      validate: {
        min: 0
      }
    },
    status: {
      type: DataTypes.ENUM('Available', 'Rented', 'Maintenance', 'Reserved'),
      defaultValue: 'Available'
    },
    description: {
      type: DataTypes.TEXT,
      allowNull: true
    },
    daily_rate: {
      type: DataTypes.DECIMAL(10, 2),
      allowNull: true,
      comment: 'Daily rental rate (price per day for daily rentals)'
    },
    weekly_rate: {
      type: DataTypes.DECIMAL(10, 2),
      allowNull: true,
      comment: 'Daily rate for weekly rentals (price per day when renting for a week)'
    },
    monthly_rate: {
      type: DataTypes.DECIMAL(10, 2),
      allowNull: true,
      comment: 'Daily rate for monthly rentals (price per day when renting for a month)'
    },
    images: {
      type: DataTypes.JSON,
      allowNull: true,
      defaultValue: [],
      comment: 'Array of image paths for the car'
    },
    allowed_duration: {
      type: DataTypes.INTEGER,
      allowNull: true,
      comment: 'Allowed rental duration in hours'
    },
    grace_period: {
      type: DataTypes.INTEGER,
      allowNull: true,
      comment: 'Grace period in hours before overtime kicks in'
    },
    overtime_rule_type: {
      type: DataTypes.STRING(50),
      allowNull: true,
      comment: 'Overtime billing rule type (e.g. Hourly, Daily)'
    },
    overtime_rule_price_per_unit: {
      type: DataTypes.DECIMAL(10, 2),
      allowNull: true,
      comment: 'Price per unit for overtime'
    },
    full_fuel_charge_cost: {
      type: DataTypes.DECIMAL(10, 2),
      allowNull: true,
      comment: 'Cost to fully fuel the vehicle'
    },
    basic_insurance_price: {
      type: DataTypes.DECIMAL(10, 2),
      allowNull: true,
      comment: 'Daily price for basic insurance coverage'
    },
    standard_insurance_price: {
      type: DataTypes.DECIMAL(10, 2),
      allowNull: true,
      comment: 'Daily price for standard insurance coverage'
    },
    full_insurance_price: {
      type: DataTypes.DECIMAL(10, 2),
      allowNull: true,
      comment: 'Daily price for full insurance coverage'
    }
  }, {
    tableName: 'cars',
    timestamps: true,
    underscored: true,
    indexes: [
      {
        fields: ['tenant_id']
      },
      {
        fields: ['branch_id']
      },
      {
        fields: ['tenant_id', 'license_plate'],
        unique: true,
        name: 'unique_license_plate_per_tenant',
        where: {
          license_plate: { [sequelize.Sequelize.Op.ne]: null }
        }
      },
      {
        fields: ['vin'],
        unique: true,
        sparse: true
      },
      {
        fields: ['status']
      },
      {
        fields: ['category']
      }
    ]
  });

  Car.associate = (models) => {
    Car.belongsTo(models.Tenant, {
      foreignKey: 'tenant_id',
      as: 'tenant'
    });

    Car.belongsTo(models.Branch, {
      foreignKey: 'branch_id',
      as: 'branch'
    });
  };

  return Car;
};
