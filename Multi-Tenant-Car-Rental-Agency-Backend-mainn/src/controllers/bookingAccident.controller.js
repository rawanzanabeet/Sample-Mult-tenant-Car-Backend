const { BookingAccident, Booking, Car, User, Branch, MaintenanceTicket, Tenant } = require('../models');
const { logCreate, logUpdate } = require('../utils/activityLogger');
const { uploadAccidentMediaToBlob, deleteAccidentMedia } = require('../middleware/uploadAccidentMedia');
const { sendTicketAssignmentEmail } = require('../utils/emailService');
const { sendNotification, sendTenantNotification } = require('../utils/notificationService');

/**
 * Report an accident for a booking
 * Creates an accident record and automatically opens a maintenance ticket
 */
const reportAccident = async (req, res, next) => {
  try {
    const { id: bookingId } = req.params;
    const userId = req.user.id;
    const tenantId = req.user.tenant_id;
    const { description, locationLat, locationLong, assignedTo } = req.body;

    if (!description) {
      return res.status(400).json({
        success: false,
        message: 'Description is required.'
      });
    }

    // Find the booking
    const booking = await Booking.findOne({
      where: { id: bookingId, tenant_id: tenantId },
      include: [
        { model: Car, as: 'car' },
        { model: Branch, as: 'branch' },
        { model: User, as: 'customer' }
      ]
    });

    if (!booking) {
      return res.status(404).json({
        success: false,
        message: 'Booking not found.'
      });
    }

    // Only active bookings can have accidents reported
    if (booking.status !== 'active') {
      return res.status(400).json({
        success: false,
        message: 'Accidents can only be reported for active bookings.'
      });
    }

    // Create the accident record first (without media URLs)
    const accident = await BookingAccident.create({
      booking_id: bookingId,
      tenant_id: tenantId,
      car_id: booking.car_id,
      branch_id: booking.branch_id,
      reported_by: userId,
      location_lat: locationLat || null,
      location_long: locationLong || null,
      description,
      photos: [],
      videos: []
    });

    // Upload media files to Azure Blob Storage if any
    let photoUrls = [];
    let videoUrls = [];

    if (req.files && (req.files.photos || req.files.videos)) {
      try {
        const mediaResult = await uploadAccidentMediaToBlob(req.files, tenantId, accident.id);
        photoUrls = mediaResult.photoUrls;
        videoUrls = mediaResult.videoUrls;

        // Update accident with media URLs
        await accident.update({
          photos: photoUrls,
          videos: videoUrls
        });
      } catch (uploadError) {
        console.error('Failed to upload accident media:', uploadError.message);
        // Continue without failing - accident is still recorded
      }
    }

    // Find an operations staff member to assign the ticket
    let assigneeId = assignedTo;

    if (!assigneeId) {
      // Auto-assign to first available operations staff in the branch's tenant
      const operationsStaff = await User.findOne({
        where: {
          tenant_id: tenantId,
          role: 'operations_staff',
          type: 'BUSINESS'
        }
      });

      if (operationsStaff) {
        assigneeId = operationsStaff.id;
      }
    }

    // Validate assignee if provided
    if (assigneeId) {
      const assignee = await User.findOne({
        where: { id: assigneeId, tenant_id: tenantId, role: 'operations_staff' }
      });

      if (!assignee) {
        return res.status(400).json({
          success: false,
          message: 'Assigned user must be an operations_staff member in your tenant.'
        });
      }
    }

    // Create maintenance ticket if we have an assignee
    let maintenanceTicket = null;
    if (assigneeId) {
      maintenanceTicket = await MaintenanceTicket.create({
        tenant_id: tenantId,
        car_id: booking.car_id,
        branch_id: booking.branch_id,
        created_by: userId,
        assigned_to: assigneeId,
        title: `Accident Report - Booking #${bookingId}`,
        description: `Accident reported for booking #${bookingId}.\n\nDescription: ${description}\n\nLocation: ${locationLat && locationLong ? `${locationLat}, ${locationLong}` : 'Not provided'}`,
        status: 'todo',
        cost: 0
      });

      // Update accident with maintenance ticket reference
      await accident.update({
        maintenance_ticket_id: maintenanceTicket.id
      });

      // Send email notification to assigned staff
      try {
        const assignee = await User.findByPk(assigneeId);
        const reporter = await User.findByPk(userId);
        const reporterName = `${reporter.first_name} ${reporter.last_name}`;

        await sendTicketAssignmentEmail(assignee.email, {
          staffName: `${assignee.first_name} ${assignee.last_name}`,
          assignerName: reporterName,
          ticketTitle: maintenanceTicket.title,
          ticketStatus: 'TODO',
          ticketId: String(maintenanceTicket.id),
          carMake: booking.car.make,
          carModel: booking.car.model,
          licensePlate: booking.car.license_plate,
          branchName: booking.branch ? booking.branch.name : '',
          creatorName: reporterName,
          createdAt: new Date().toLocaleDateString(),
          ticketDescription: maintenanceTicket.description,
          dashboardLink: process.env.FRONTEND_URL || 'http://localhost:3000'
        });
      } catch (emailError) {
        console.error('Failed to send ticket assignment email:', emailError.message);
      }

      await logCreate(req, 'MaintenanceTicket', maintenanceTicket.toJSON());
    }

    await logCreate(req, 'BookingAccident', accident.toJSON());

    // Notify all tenant staff about the accident
    sendTenantNotification(tenantId, {
      type: 'ACCIDENT_REPORTED',
      title: 'Accident Reported',
      message: `An accident has been reported for booking #${bookingId} - ${booking.car.make} ${booking.car.model} (${booking.car.license_plate}).`,
      data: {
        accidentId: accident.id,
        bookingId: parseInt(bookingId),
        carId: booking.car_id,
        branchId: booking.branch_id,
        maintenanceTicketId: maintenanceTicket ? maintenanceTicket.id : null
      }
    });

    // If a maintenance ticket was created and assigned, notify the assignee specifically
    if (maintenanceTicket && assigneeId) {
      sendNotification(assigneeId, {
        type: 'ACCIDENT_REPORTED',
        title: 'Accident - Maintenance Ticket Assigned',
        message: `An accident has been reported for ${booking.car.make} ${booking.car.model}. A maintenance ticket has been assigned to you.`,
        data: {
          accidentId: accident.id,
          ticketId: maintenanceTicket.id,
          bookingId: parseInt(bookingId),
          carId: booking.car_id
        }
      });
    }

    // Reload accident with associations
    const fullAccident = await BookingAccident.findByPk(accident.id, {
      include: [
        { model: Booking, as: 'booking' },
        { model: Car, as: 'car', attributes: ['id', 'make', 'model', 'license_plate'] },
        { model: Branch, as: 'branch', attributes: ['id', 'name', 'code'] },
        { model: User, as: 'reporter', attributes: ['id', 'first_name', 'last_name', 'email'] },
        { model: MaintenanceTicket, as: 'maintenanceTicket' }
      ]
    });

    res.status(201).json({
      success: true,
      message: 'Accident reported successfully.' + (maintenanceTicket ? ' Maintenance ticket created.' : ' No operations staff available to assign ticket.'),
      data: fullAccident
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Get all accidents for a booking
 */
const getAccidentsByBooking = async (req, res, next) => {
  try {
    const { id: bookingId } = req.params;
    const tenantId = req.user.tenant_id;
    const { page = 1, limit = 10 } = req.query;

    const pageNum = parseInt(page, 10);
    const limitNum = parseInt(limit, 10);
    const offset = (pageNum - 1) * limitNum;

    // Verify booking exists and belongs to tenant
    const booking = await Booking.findOne({
      where: { id: bookingId, tenant_id: tenantId }
    });

    if (!booking) {
      return res.status(404).json({
        success: false,
        message: 'Booking not found.'
      });
    }

    const { count: total, rows: accidents } = await BookingAccident.findAndCountAll({
      where: { booking_id: bookingId, tenant_id: tenantId },
      include: [
        { model: Car, as: 'car', attributes: ['id', 'make', 'model', 'license_plate'] },
        { model: Branch, as: 'branch', attributes: ['id', 'name', 'code'] },
        { model: User, as: 'reporter', attributes: ['id', 'first_name', 'last_name', 'email'] },
        { model: MaintenanceTicket, as: 'maintenanceTicket', attributes: ['id', 'title', 'status'] }
      ],
      order: [['created_at', 'DESC']],
      limit: limitNum,
      offset
    });

    res.status(200).json({
      success: true,
      data: accidents,
      pagination: {
        total,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.ceil(total / limitNum)
      }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Get a specific accident by ID
 */
const getAccidentById = async (req, res, next) => {
  try {
    const { id: bookingId, accidentId } = req.params;
    const tenantId = req.user.tenant_id;

    const accident = await BookingAccident.findOne({
      where: { id: accidentId, booking_id: bookingId, tenant_id: tenantId },
      include: [
        { model: Booking, as: 'booking' },
        { model: Car, as: 'car', attributes: ['id', 'make', 'model', 'license_plate', 'year'] },
        { model: Branch, as: 'branch', attributes: ['id', 'name', 'code', 'address'] },
        { model: User, as: 'reporter', attributes: ['id', 'first_name', 'last_name', 'email', 'phone'] },
        {
          model: MaintenanceTicket,
          as: 'maintenanceTicket',
          include: [
            { model: User, as: 'assignee', attributes: ['id', 'first_name', 'last_name', 'email'] }
          ]
        }
      ]
    });

    if (!accident) {
      return res.status(404).json({
        success: false,
        message: 'Accident not found.'
      });
    }

    res.status(200).json({
      success: true,
      data: accident
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Update an accident (add more media or update description)
 */
const updateAccident = async (req, res, next) => {
  try {
    const { id: bookingId, accidentId } = req.params;
    const tenantId = req.user.tenant_id;
    const { description, locationLat, locationLong } = req.body;

    const accident = await BookingAccident.findOne({
      where: { id: accidentId, booking_id: bookingId, tenant_id: tenantId }
    });

    if (!accident) {
      return res.status(404).json({
        success: false,
        message: 'Accident not found.'
      });
    }

    const oldData = accident.toJSON();
    const updates = {};

    if (description !== undefined) {
      updates.description = description;
    }
    if (locationLat !== undefined) {
      updates.location_lat = locationLat;
    }
    if (locationLong !== undefined) {
      updates.location_long = locationLong;
    }

    // Handle new media uploads - append to existing
    if (req.files && (req.files.photos || req.files.videos)) {
      try {
        const mediaResult = await uploadAccidentMediaToBlob(req.files, tenantId, accident.id);

        if (mediaResult.photoUrls.length > 0) {
          updates.photos = [...(accident.photos || []), ...mediaResult.photoUrls];
        }
        if (mediaResult.videoUrls.length > 0) {
          updates.videos = [...(accident.videos || []), ...mediaResult.videoUrls];
        }
      } catch (uploadError) {
        console.error('Failed to upload accident media:', uploadError.message);
      }
    }

    await accident.update(updates);
    await logUpdate(req, 'BookingAccident', oldData, accident.toJSON());

    // Reload with associations
    const fullAccident = await BookingAccident.findByPk(accident.id, {
      include: [
        { model: Car, as: 'car', attributes: ['id', 'make', 'model', 'license_plate'] },
        { model: Branch, as: 'branch', attributes: ['id', 'name', 'code'] },
        { model: User, as: 'reporter', attributes: ['id', 'first_name', 'last_name', 'email'] },
        { model: MaintenanceTicket, as: 'maintenanceTicket', attributes: ['id', 'title', 'status'] }
      ]
    });

    res.status(200).json({
      success: true,
      message: 'Accident updated successfully.',
      data: fullAccident
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Delete media from an accident
 */
const deleteAccidentMediaItem = async (req, res, next) => {
  try {
    const { id: bookingId, accidentId } = req.params;
    const tenantId = req.user.tenant_id;
    const { mediaType, mediaUrl } = req.body;

    if (!mediaType || !mediaUrl) {
      return res.status(400).json({
        success: false,
        message: 'mediaType (photos/videos) and mediaUrl are required.'
      });
    }

    if (!['photos', 'videos'].includes(mediaType)) {
      return res.status(400).json({
        success: false,
        message: 'mediaType must be either "photos" or "videos".'
      });
    }

    const accident = await BookingAccident.findOne({
      where: { id: accidentId, booking_id: bookingId, tenant_id: tenantId }
    });

    if (!accident) {
      return res.status(404).json({
        success: false,
        message: 'Accident not found.'
      });
    }

    const oldData = accident.toJSON();
    const mediaArray = accident[mediaType] || [];
    const updatedMedia = mediaArray.filter(url => url !== mediaUrl);

    if (mediaArray.length === updatedMedia.length) {
      return res.status(404).json({
        success: false,
        message: 'Media item not found.'
      });
    }

    // Delete from blob storage
    if (mediaType === 'photos') {
      await deleteAccidentMedia([mediaUrl], []);
    } else {
      await deleteAccidentMedia([], [mediaUrl]);
    }

    // Update accident
    await accident.update({ [mediaType]: updatedMedia });
    await logUpdate(req, 'BookingAccident', oldData, accident.toJSON());

    res.status(200).json({
      success: true,
      message: 'Media deleted successfully.',
      data: accident
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  reportAccident,
  getAccidentsByBooking,
  getAccidentById,
  updateAccident,
  deleteAccidentMediaItem
};
