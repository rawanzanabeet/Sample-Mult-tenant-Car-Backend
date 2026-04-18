const { EmailClient } = require('@azure/communication-email');
const fs = require('fs');
const path = require('path');

const emailClient = new EmailClient(process.env.ACS_CONNECTION_STRING);

const sendStaffInvitationEmail = async (recipientEmail, token) => {
  const templatePath = path.join(__dirname, '..', 'staff-invitation.html');
  let html = fs.readFileSync(templatePath, 'utf-8');

  const setupUrl = `http://localhost:3000/setup?token=${token}`;
  html = html.replace(/http:\/\/localhost:3000\/setup/g, setupUrl);

  const message = {
    senderAddress: process.env.ACS_SENDER_EMAIL || 'DoNotReply@caragency.unitedstates.communication.azure.com',
    content: {
      subject: 'You have been invited to join RentCore',
      html
    },
    recipients: {
      to: [{ address: recipientEmail }]
    }
  };

  const poller = await emailClient.beginSend(message);
  const result = await poller.pollUntilDone();
  return result;
};

const sendBookingConfirmationEmail = async (recipientEmail, bookingData) => {
  const templatePath = path.join(__dirname, '..', 'booking-confirmation-email.html');
  let html = fs.readFileSync(templatePath, 'utf-8');

  const replacements = {
    '{{customerName}}': bookingData.customerName,
    '{{bookingId}}': bookingData.bookingId,
    '{{vehicleYear}}': bookingData.vehicleYear,
    '{{vehicleMake}}': bookingData.vehicleMake,
    '{{vehicleModel}}': bookingData.vehicleModel,
    '{{vehicleTrim}}': bookingData.vehicleTrim,
    '{{vehicleCategory}}': bookingData.vehicleCategory,
    '{{licensePlate}}': bookingData.licensePlate,
    '{{startDate}}': bookingData.startDate,
    '{{endDate}}': bookingData.endDate,
    '{{totalDays}}': bookingData.totalDays,
    '{{branchName}}': bookingData.branchName,
    '{{branchAddress}}': bookingData.branchAddress,
    '{{branchCity}}': bookingData.branchCity,
    '{{branchPhone}}': bookingData.branchPhone,
    '{{branchEmail}}': bookingData.branchEmail,
    '{{dailyRate}}': bookingData.dailyRate,
    '{{totalPrice}}': bookingData.totalPrice
  };

  for (const [placeholder, value] of Object.entries(replacements)) {
    html = html.replace(new RegExp(placeholder.replace(/[{}]/g, '\\$&'), 'g'), value || '');
  }

  const message = {
    senderAddress: process.env.ACS_SENDER_EMAIL || 'DoNotReply@caragency.unitedstates.communication.azure.com',
    content: {
      subject: `Booking Confirmation - #${bookingData.bookingId}`,
      html
    },
    recipients: {
      to: [{ address: recipientEmail }]
    }
  };

  const poller = await emailClient.beginSend(message);
  const result = await poller.pollUntilDone();
  return result;
};

const sendTicketAssignmentEmail = async (recipientEmail, ticketData) => {
  const templatePath = path.join(__dirname, '..', 'ticket-assignment.html');
  let html = fs.readFileSync(templatePath, 'utf-8');

  const replacements = {
    '{{staffName}}': ticketData.staffName,
    '{{assignerName}}': ticketData.assignerName,
    '{{ticketTitle}}': ticketData.ticketTitle,
    '{{ticketStatus}}': ticketData.ticketStatus,
    '{{ticketId}}': ticketData.ticketId,
    '{{carMake}}': ticketData.carMake,
    '{{carModel}}': ticketData.carModel,
    '{{licensePlate}}': ticketData.licensePlate,
    '{{branchName}}': ticketData.branchName,
    '{{creatorName}}': ticketData.creatorName,
    '{{createdAt}}': ticketData.createdAt,
    '{{ticketDescription}}': ticketData.ticketDescription,
    '{{dashboardLink}}': ticketData.dashboardLink
  };

  for (const [placeholder, value] of Object.entries(replacements)) {
    html = html.replace(new RegExp(placeholder.replace(/[{}]/g, '\\$&'), 'g'), value || '');
  }

  const message = {
    senderAddress: process.env.ACS_SENDER_EMAIL || 'DoNotReply@caragency.unitedstates.communication.azure.com',
    content: {
      subject: `Maintenance Ticket Assigned - #${ticketData.ticketId}`,
      html
    },
    recipients: {
      to: [{ address: recipientEmail }]
    }
  };

  const poller = await emailClient.beginSend(message);
  const result = await poller.pollUntilDone();
  return result;
};

const sendBookingReminderEmail = async (recipientEmail, reminderData) => {
  const templatePath = path.join(__dirname, '..', 'booking-reminder.html');
  let html = fs.readFileSync(templatePath, 'utf-8');

  const replacements = {
    '{{customerName}}': reminderData.customerName,
    '{{carMake}}': reminderData.carMake,
    '{{carModel}}': reminderData.carModel,
    '{{pickupDate}}': reminderData.pickupDate,
    '{{pickupTime}}': reminderData.pickupTime,
    '{{branchName}}': reminderData.branchName
  };

  for (const [placeholder, value] of Object.entries(replacements)) {
    html = html.replace(new RegExp(placeholder.replace(/[{}]/g, '\\$&'), 'g'), value || '');
  }

  const message = {
    senderAddress: process.env.ACS_SENDER_EMAIL || 'DoNotReply@caragency.unitedstates.communication.azure.com',
    content: {
      subject: 'Reminder: Your Car Rental Pickup is Tomorrow',
      html
    },
    recipients: {
      to: [{ address: recipientEmail }]
    }
  };

  const poller = await emailClient.beginSend(message);
  const result = await poller.pollUntilDone();
  return result;
};

const sendInsuranceExpirationEmail = async (recipientEmail, insuranceData) => {
  const templatePath = path.join(__dirname, '..', 'insurance-expiration.html');
  let html = fs.readFileSync(templatePath, 'utf-8');

  // Determine alert class based on days remaining
  let alertClass = 'alert-info';
  let alertMessage = 'Insurance Expiring in 30 Days';
  if (insuranceData.daysRemaining <= 1) {
    alertClass = 'alert-urgent';
    alertMessage = 'URGENT: Insurance Expires Tomorrow!';
  } else if (insuranceData.daysRemaining <= 7) {
    alertClass = 'alert-warning';
    alertMessage = `Insurance Expiring in ${insuranceData.daysRemaining} Days`;
  }

  // Determine coverage class
  const coverageClass = insuranceData.coverageType === 'full' ? 'coverage-full' : 'coverage-third-party';
  const coverageDisplay = insuranceData.coverageType === 'full' ? 'Full Coverage' : '3rd Party';

  const replacements = {
    '{{managerName}}': insuranceData.managerName,
    '{{alertClass}}': alertClass,
    '{{alertMessage}}': alertMessage,
    '{{companyName}}': insuranceData.companyName,
    '{{coverageClass}}': coverageClass,
    '{{coverageType}}': coverageDisplay,
    '{{documentNumber}}': insuranceData.documentNumber,
    '{{carMake}}': insuranceData.carMake,
    '{{carModel}}': insuranceData.carModel,
    '{{carYear}}': insuranceData.carYear,
    '{{licensePlate}}': insuranceData.licensePlate,
    '{{branchName}}': insuranceData.branchName,
    '{{startDate}}': insuranceData.startDate,
    '{{endDate}}': insuranceData.endDate,
    '{{daysRemaining}}': insuranceData.daysRemaining,
    '{{dashboardLink}}': insuranceData.dashboardLink
  };

  for (const [placeholder, value] of Object.entries(replacements)) {
    html = html.replace(new RegExp(placeholder.replace(/[{}]/g, '\\$&'), 'g'), value || '');
  }

  const message = {
    senderAddress: process.env.ACS_SENDER_EMAIL || 'DoNotReply@caragency.unitedstates.communication.azure.com',
    content: {
      subject: `${alertMessage} - ${insuranceData.carMake} ${insuranceData.carModel} (${insuranceData.licensePlate})`,
      html
    },
    recipients: {
      to: [{ address: recipientEmail }]
    }
  };

  const poller = await emailClient.beginSend(message);
  const result = await poller.pollUntilDone();
  return result;
};

/**
 * Derive a human-readable entity name from a notification type string.
 * e.g. MAINTENANCE_TICKET_CREATED -> "Maintenance Ticket"
 */
const deriveEntityName = (type) => {
  if (!type) return 'System';
  const actions = ['_BULK_IMPORTED', '_STATUS_CHANGED', '_CREATED', '_UPDATED', '_DELETED', '_REPORTED', '_COMPLETED', '_CANCELLED', '_ACTIVATED', '_MOVED'];
  let entity = type;
  for (const action of actions) {
    if (entity.endsWith(action)) {
      entity = entity.slice(0, -action.length);
      break;
    }
  }
  return entity.split('_').map(w => w.charAt(0) + w.slice(1).toLowerCase()).join(' ');
};

/**
 * Send a generic notification email using the notification.html template.
 *
 * @param {string} recipientEmail - Recipient email address
 * @param {object} notificationData - { recipientName, title, message, type, timestamp }
 */
const sendNotificationEmail = async (recipientEmail, notificationData) => {
  const templatePath = path.join(__dirname, '..', 'notification.html');
  let html = fs.readFileSync(templatePath, 'utf-8');

  const timestamp = notificationData.timestamp
    ? new Date(notificationData.timestamp).toLocaleString('en-US', { year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' })
    : new Date().toLocaleString('en-US', { year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' });

  const replacements = {
    '{{recipientName}}': notificationData.recipientName || 'Team Member',
    '{{actorInitials}}': 'RC',
    '{{actionTitle}}': notificationData.title || 'Notification',
    '{{actorName}}': 'RentCore',
    '{{actionMessage}}': notificationData.message || '',
    '{{timestamp}}': timestamp,
    '{{entityName}}': deriveEntityName(notificationData.type),
    '{{dashboardUrl}}': process.env.FRONTEND_URL || 'http://localhost:3000'
  };

  for (const [placeholder, value] of Object.entries(replacements)) {
    html = html.replace(new RegExp(placeholder.replace(/[{}]/g, '\\$&'), 'g'), value || '');
  }

  const message = {
    senderAddress: process.env.ACS_SENDER_EMAIL || 'DoNotReply@caragency.unitedstates.communication.azure.com',
    content: {
      subject: notificationData.title || 'RentCore Notification',
      html
    },
    recipients: {
      to: [{ address: recipientEmail }]
    }
  };

  const poller = await emailClient.beginSend(message);
  const result = await poller.pollUntilDone();
  return result;
};

module.exports = { sendStaffInvitationEmail, sendBookingConfirmationEmail, sendTicketAssignmentEmail, sendBookingReminderEmail, sendInsuranceExpirationEmail, sendNotificationEmail };
