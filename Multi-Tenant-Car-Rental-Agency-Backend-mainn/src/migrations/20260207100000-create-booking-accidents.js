'use strict';

module.exports = {
  up: async (queryInterface, Sequelize) => {
    await queryInterface.createTable('booking_accidents', {
      id: {
        type: Sequelize.INTEGER,
        primaryKey: true,
        autoIncrement: true,
        allowNull: false
      },
      booking_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: {
          model: 'bookings',
          key: 'id'
        },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE'
      },
      tenant_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: {
          model: 'tenants',
          key: 'id'
        },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE'
      },
      car_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: {
          model: 'cars',
          key: 'id'
        },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE'
      },
      branch_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: {
          model: 'branches',
          key: 'id'
        },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE'
      },
      reported_by: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: {
          model: 'users',
          key: 'id'
        },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE'
      },
      location_lat: {
        type: Sequelize.DECIMAL(10, 8),
        allowNull: true
      },
      location_long: {
        type: Sequelize.DECIMAL(11, 8),
        allowNull: true
      },
      description: {
        type: Sequelize.TEXT,
        allowNull: false
      },
      photos: {
        type: Sequelize.JSON,
        allowNull: true,
        defaultValue: '[]'
      },
      videos: {
        type: Sequelize.JSON,
        allowNull: true,
        defaultValue: '[]'
      },
      maintenance_ticket_id: {
        type: Sequelize.INTEGER,
        allowNull: true,
        references: {
          model: 'maintenance_tickets',
          key: 'id'
        },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL'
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

    await queryInterface.addIndex('booking_accidents', ['booking_id']);
    await queryInterface.addIndex('booking_accidents', ['tenant_id']);
    await queryInterface.addIndex('booking_accidents', ['car_id']);
    await queryInterface.addIndex('booking_accidents', ['branch_id']);
    await queryInterface.addIndex('booking_accidents', ['reported_by']);
    await queryInterface.addIndex('booking_accidents', ['maintenance_ticket_id']);
  },

  down: async (queryInterface, Sequelize) => {
    await queryInterface.dropTable('booking_accidents');
  }
};
