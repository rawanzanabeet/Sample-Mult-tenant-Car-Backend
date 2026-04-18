'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    // Add google_user_id column
    await queryInterface.addColumn('users', 'google_user_id', {
      type: Sequelize.STRING(255),
      allowNull: true,
      unique: true,
      comment: 'Google OAuth user ID'
    });

    // Make password nullable for Google OAuth users
    await queryInterface.changeColumn('users', 'password', {
      type: Sequelize.STRING(255),
      allowNull: true,
      comment: 'Nullable for Google OAuth users'
    });
  },

  async down(queryInterface, Sequelize) {
    // Remove google_user_id column
    await queryInterface.removeColumn('users', 'google_user_id');

    // Revert password to not nullable
    await queryInterface.changeColumn('users', 'password', {
      type: Sequelize.STRING(255),
      allowNull: false
    });
  }
};
