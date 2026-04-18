const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const MaintenanceTicket = sequelize.define('MaintenanceTicket', {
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
    created_by: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: {
        model: 'users',
        key: 'id'
      },
      onUpdate: 'CASCADE',
      onDelete: 'CASCADE'
    },
    assigned_to: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: {
        model: 'users',
        key: 'id'
      },
      onUpdate: 'CASCADE',
      onDelete: 'CASCADE'
    },
    title: {
      type: DataTypes.STRING,
      allowNull: false
    },
    description: {
      type: DataTypes.TEXT,
      allowNull: true
    },
    status: {
      type: DataTypes.ENUM('todo', 'in_progress', 'done'),
      allowNull: false,
      defaultValue: 'todo'
    },
    expected_completion_date: {
      type: DataTypes.DATEONLY,
      allowNull: true
    },
    completed_at: {
      type: DataTypes.DATE,
      allowNull: true
    },
    cost: {
      type: DataTypes.DECIMAL(10, 2),
      allowNull: true,
      defaultValue: 0
    },
    notes: {
      type: DataTypes.TEXT,
      allowNull: true
    }
  }, {
    tableName: 'maintenance_tickets',
    timestamps: true,
    underscored: true,
    indexes: [
      { fields: ['car_id'] },
      { fields: ['branch_id'] },
      { fields: ['tenant_id'] },
      { fields: ['assigned_to'] },
      { fields: ['created_by'] },
      { fields: ['status'] }
    ]
  });

  MaintenanceTicket.associate = (models) => {
    MaintenanceTicket.belongsTo(models.Car, {
      foreignKey: 'car_id',
      as: 'car'
    });
    MaintenanceTicket.belongsTo(models.Branch, {
      foreignKey: 'branch_id',
      as: 'branch'
    });
    MaintenanceTicket.belongsTo(models.Tenant, {
      foreignKey: 'tenant_id',
      as: 'tenant'
    });
    MaintenanceTicket.belongsTo(models.User, {
      foreignKey: 'created_by',
      as: 'creator'
    });
    MaintenanceTicket.belongsTo(models.User, {
      foreignKey: 'assigned_to',
      as: 'assignee'
    });
  };

  return MaintenanceTicket;
};
