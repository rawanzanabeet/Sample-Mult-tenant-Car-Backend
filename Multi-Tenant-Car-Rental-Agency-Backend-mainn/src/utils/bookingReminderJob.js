const cron = require('node-cron');
const { Op } = require('sequelize');
const { Booking, User, Car, Branch } = require('../models');
const { sendBookingReminderEmail } = require('./emailService');

const startBookingReminderJob = () => {
  // Run every day at 9:00 AM
  cron.schedule('0 9 * * *', async () => {
    console.log('Running booking reminder job...');
    try {
      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);
      const tomorrowStr = tomorrow.toISOString().split('T')[0];

      const bookings = await Booking.findAll({
        where: {
          start_date: tomorrowStr,
          status: { [Op.in]: ['pending', 'confirmed'] }
        },
        include: [
          { model: User, as: 'customer', attributes: ['id', 'first_name', 'last_name', 'email'] },
          { model: Car, as: 'car', attributes: ['id', 'make', 'model'] },
          { model: Branch, as: 'branch', attributes: ['id', 'name', 'opening_hours'] }
        ]
      });

      console.log(`Found ${bookings.length} bookings starting tomorrow (${tomorrowStr}).`);

      for (const booking of bookings) {
        if (!booking.customer || !booking.customer.email) continue;

        let pickupTime = 'See branch opening hours';
        if (booking.branch && booking.branch.opening_hours) {
          try {
            const hours = typeof booking.branch.opening_hours === 'string'
              ? JSON.parse(booking.branch.opening_hours)
              : booking.branch.opening_hours;
            const dayName = tomorrow.toLocaleDateString('en-US', { weekday: 'long' }).toLowerCase();
            if (hours[dayName] && hours[dayName].open) {
              pickupTime = hours[dayName].open;
            }
          } catch (e) {
            // keep default
          }
        }

        try {
          await sendBookingReminderEmail(booking.customer.email, {
            customerName: `${booking.customer.first_name} ${booking.customer.last_name}`,
            carMake: booking.car ? booking.car.make : '',
            carModel: booking.car ? booking.car.model : '',
            pickupDate: new Date(tomorrowStr).toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }),
            pickupTime,
            branchName: booking.branch ? booking.branch.name : ''
          });
          console.log(`Reminder sent to ${booking.customer.email} for booking #${booking.id}`);
        } catch (emailError) {
          console.error(`Failed to send reminder for booking #${booking.id}:`, emailError.message);
        }
      }

      console.log('Booking reminder job completed.');
    } catch (error) {
      console.error('Booking reminder job failed:', error.message);
    }
  });

  console.log('Booking reminder cron job scheduled (daily at 9:00 AM).');
};

module.exports = { startBookingReminderJob };
