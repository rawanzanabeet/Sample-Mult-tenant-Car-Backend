const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const CarInsurance = sequelize.define('CarInsurance', {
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
    company_name: {
      type: DataTypes.STRING(255),
      allowNull: false
    },
    document_number: {
      type: DataTypes.STRING(100),
      allowNull: false
    },
    start_date: {
      type: DataTypes.DATEONLY,
      allowNull: false
    },
    end_date: {
      type: DataTypes.DATEONLY,
      allowNull: false
    },
    coverage_type: {
      type: DataTypes.ENUM('full', 'third_party'),
      allowNull: false
    }
  }, {
    tableName: 'car_insurance',
    timestamps: true,
    underscored: true,
    indexes: [
      { fields: ['tenant_id'] },
      { fields: ['car_id'] },
      { fields: ['coverage_type'] },
      { fields: ['end_date'] }
    ]
  });

  CarInsurance.associate = (models) => {
    CarInsurance.belongsTo(models.Tenant, {
      foreignKey: 'tenant_id',
      as: 'tenant'
    });
    CarInsurance.belongsTo(models.Car, {
      foreignKey: 'car_id',
      as: 'car'
    });
  };

  return CarInsurance;
};
