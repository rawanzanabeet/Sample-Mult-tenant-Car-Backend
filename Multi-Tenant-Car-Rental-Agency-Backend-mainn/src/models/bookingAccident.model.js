const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const BookingAccident = sequelize.define('BookingAccident', {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true
    },
    booking_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: {
        model: 'bookings',
        key: 'id'
      },
      onUpdate: 'CASCADE',
      onDelete: 'CASCADE',
      comment: 'The booking associated with this accident'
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
      onDelete: 'CASCADE',
      comment: 'The car involved in the accident'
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
      comment: 'The branch associated with this booking'
    },
    reported_by: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: {
        model: 'users',
        key: 'id'
      },
      onUpdate: 'CASCADE',
      onDelete: 'CASCADE',
      comment: 'User who reported the accident'
    },
    location_lat: {
      type: DataTypes.DECIMAL(10, 8),
      allowNull: true,
      comment: 'Latitude of accident location'
    },
    location_long: {
      type: DataTypes.DECIMAL(11, 8),
      allowNull: true,
      comment: 'Longitude of accident location'
    },
    description: {
      type: DataTypes.TEXT,
      allowNull: false,
      comment: 'Description of the accident'
    },
    photos: {
      type: DataTypes.JSON,
      allowNull: true,
      defaultValue: [],
      comment: 'Array of photo URLs stored in blob storage'
    },
    videos: {
      type: DataTypes.JSON,
      allowNull: true,
      defaultValue: [],
      comment: 'Array of video URLs stored in blob storage'
    },
    maintenance_ticket_id: {
      type: DataTypes.INTEGER,
      allowNull: true,
      references: {
        model: 'maintenance_tickets',
        key: 'id'
      },
      onUpdate: 'CASCADE',
      onDelete: 'SET NULL',
      comment: 'Auto-created maintenance ticket for this accident'
    }
  }, {
    tableName: 'booking_accidents',
    timestamps: true,
    underscored: true,
    indexes: [
      { fields: ['booking_id'] },
      { fields: ['tenant_id'] },
      { fields: ['car_id'] },
      { fields: ['branch_id'] },
      { fields: ['reported_by'] },
      { fields: ['maintenance_ticket_id'] }
    ]
  });

  BookingAccident.associate = (models) => {
    BookingAccident.belongsTo(models.Booking, {
      foreignKey: 'booking_id',
      as: 'booking'
    });
    BookingAccident.belongsTo(models.Tenant, {
      foreignKey: 'tenant_id',
      as: 'tenant'
    });
    BookingAccident.belongsTo(models.Car, {
      foreignKey: 'car_id',
      as: 'car'
    });
    BookingAccident.belongsTo(models.Branch, {
      foreignKey: 'branch_id',
      as: 'branch'
    });
    BookingAccident.belongsTo(models.User, {
      foreignKey: 'reported_by',
      as: 'reporter'
    });
    BookingAccident.belongsTo(models.MaintenanceTicket, {
      foreignKey: 'maintenance_ticket_id',
      as: 'maintenanceTicket'
    });
  };

  return BookingAccident;
};
