const cron = require('node-cron');
const { Op } = require('sequelize');
const { CarInsurance, Car, Branch, User } = require('../models');
const { sendInsuranceExpirationEmail } = require('./emailService');

const startInsuranceExpirationJob = () => {
  // Run every day at 8:00 AM
  cron.schedule('0 8 * * *', async () => {
    console.log('Running insurance expiration check job...');
    try {
      const today = new Date();

      // Calculate target dates for 30, 7, and 1 day warnings
      const targetDays = [30, 7, 1];

      for (const daysAhead of targetDays) {
        const targetDate = new Date(today);
        targetDate.setDate(targetDate.getDate() + daysAhead);
        const targetDateStr = targetDate.toISOString().split('T')[0];

        console.log(`Checking for insurance expiring on ${targetDateStr} (${daysAhead} day(s) from now)...`);

        const expiringInsurance = await CarInsurance.findAll({
          where: {
            end_date: targetDateStr
          },
          include: [
            {
              model: Car,
              as: 'car',
              attributes: ['id', 'make', 'model', 'year', 'license_plate', 'branch_id'],
              include: [
                {
                  model: Branch,
                  as: 'branch',
                  attributes: ['id', 'name', 'branch_manager_id'],
                  include: [
                    {
                      model: User,
                      as: 'branchManager',
                      attributes: ['id', 'first_name', 'last_name', 'email']
                    }
                  ]
                }
              ]
            }
          ]
        });

        console.log(`Found ${expiringInsurance.length} insurance record(s) expiring in ${daysAhead} day(s).`);

        for (const insurance of expiringInsurance) {
          if (!insurance.car || !insurance.car.branch || !insurance.car.branch.branchManager) {
            console.log(`Skipping insurance #${insurance.id}: No branch manager assigned.`);
            continue;
          }

          const manager = insurance.car.branch.branchManager;
          if (!manager.email) {
            console.log(`Skipping insurance #${insurance.id}: Branch manager has no email.`);
            continue;
          }

          try {
            await sendInsuranceExpirationEmail(manager.email, {
              managerName: `${manager.first_name} ${manager.last_name}`,
              companyName: insurance.company_name,
              documentNumber: insurance.document_number,
              coverageType: insurance.coverage_type,
              carMake: insurance.car.make,
              carModel: insurance.car.model,
              carYear: insurance.car.year,
              licensePlate: insurance.car.license_plate,
              branchName: insurance.car.branch.name,
              startDate: new Date(insurance.start_date).toLocaleDateString('en-US', {
                year: 'numeric', month: 'long', day: 'numeric'
              }),
              endDate: new Date(insurance.end_date).toLocaleDateString('en-US', {
                year: 'numeric', month: 'long', day: 'numeric'
              }),
              daysRemaining: daysAhead,
              dashboardLink: `${process.env.FRONTEND_URL || 'http://localhost:3000'}/cars/${insurance.car.id}`
            });
            console.log(`Insurance expiration alert sent to ${manager.email} for car ${insurance.car.license_plate} (${daysAhead} days remaining)`);
          } catch (emailError) {
            console.error(`Failed to send insurance expiration email for insurance #${insurance.id}:`, emailError.message);
          }
        }
      }

      console.log('Insurance expiration check job completed.');
    } catch (error) {
      console.error('Insurance expiration check job failed:', error.message);
    }
  });

  console.log('Insurance expiration cron job scheduled (daily at 8:00 AM).');
};

module.exports = { startInsuranceExpirationJob };
