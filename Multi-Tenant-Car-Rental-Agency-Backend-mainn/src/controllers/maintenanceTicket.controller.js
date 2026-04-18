const { MaintenanceTicket, Car, User, Branch } = require('../models');
const { logCreate, logUpdate } = require('../utils/activityLogger');
const { sendTicketAssignmentEmail } = require('../utils/emailService');
const { sendNotification, sendTenantNotification } = require('../utils/notificationService');

const createTicket = async (req, res, next) => {
  try {
    const { branchId, id: carId } = req.params;
    const tenantId = req.user.tenant_id;
    const { title, description, assignedTo, cost } = req.body;

    if (!title || !assignedTo) {
      return res.status(400).json({
        success: false,
        message: 'Title and assignedTo are required.'
      });
    }

    const car = await Car.findOne({
      where: { id: carId, branch_id: branchId, tenant_id: tenantId }
    });

    if (!car) {
      return res.status(404).json({
        success: false,
        message: 'Car not found in this branch.'
      });
    }

    const assignee = await User.findOne({
      where: { id: assignedTo, tenant_id: tenantId, role: 'operations_staff' }
    });

    if (!assignee) {
      return res.status(400).json({
        success: false,
        message: 'Assigned user must be an operations_staff member in your tenant.'
      });
    }

    const ticket = await MaintenanceTicket.create({
      tenant_id: tenantId,
      car_id: carId,
      branch_id: branchId,
      created_by: req.user.id,
      assigned_to: assignedTo,
      title,
      description: description || null,
      status: 'todo',
      cost: cost || 0
    });

    await logCreate(req, 'MaintenanceTicket', ticket.toJSON());

    // Send assignment email to operations staff
    try {
      const branch = await Branch.findByPk(branchId);
      const creatorName = `${req.user.first_name} ${req.user.last_name}`;
      await sendTicketAssignmentEmail(assignee.email, {
        staffName: `${assignee.first_name} ${assignee.last_name}`,
        assignerName: creatorName,
        ticketTitle: title,
        ticketStatus: 'TODO',
        ticketId: String(ticket.id),
        carMake: car.make,
        carModel: car.model,
        licensePlate: car.license_plate,
        branchName: branch ? branch.name : '',
        creatorName,
        createdAt: ticket.created_at ? new Date(ticket.created_at).toLocaleDateString() : new Date().toLocaleDateString(),
        ticketDescription: description || 'No description provided.',
        dashboardLink: process.env.FRONTEND_URL || 'http://localhost:3000'
      });
    } catch (emailError) {
      console.error('Failed to send ticket assignment email:', emailError.message);
    }

    // Real-time notification to assigned staff
    sendNotification(assignedTo, {
      type: 'MAINTENANCE_TICKET_CREATED',
      title: 'New Maintenance Ticket',
      message: `You have been assigned ticket "${title}" for ${car.make} ${car.model} (${car.license_plate}).`,
      data: {
        ticketId: ticket.id,
        carId: carId,
        branchId: branchId,
        status: 'todo'
      }
    });

    // Notify tenant-wide (managers/owners)
    sendTenantNotification(tenantId, {
      type: 'MAINTENANCE_TICKET_CREATED',
      title: 'New Maintenance Ticket',
      message: `Maintenance ticket "${title}" created for ${car.make} ${car.model}.`,
      data: {
        ticketId: ticket.id,
        carId: carId,
        branchId: branchId,
        status: 'todo'
      }
    });

    res.status(201).json({
      success: true,
      message: 'Maintenance ticket created successfully.',
      data: ticket
    });
  } catch (error) {
    next(error);
  }
};

const getTickets = async (req, res, next) => {
  try {
    const { branchId, id: carId } = req.params;
    const tenantId = req.user.tenant_id;
    const { page = 1, limit = 10, status } = req.query;

    const pageNum = parseInt(page, 10);
    const limitNum = parseInt(limit, 10);
    const offset = (pageNum - 1) * limitNum;

    const where = { car_id: carId, branch_id: branchId, tenant_id: tenantId };
    if (status) {
      where.status = status;
    }

    const { count: total, rows: tickets } = await MaintenanceTicket.findAndCountAll({
      where,
      include: [
        { model: User, as: 'creator', attributes: ['id', 'first_name', 'last_name', 'email'] },
        { model: User, as: 'assignee', attributes: ['id', 'first_name', 'last_name', 'email'] },
        { model: Car, as: 'car', attributes: ['id', 'make', 'model', 'license_plate'] }
      ],
      order: [['created_at', 'DESC']],
      limit: limitNum,
      offset
    });

    res.status(200).json({
      success: true,
      data: tickets,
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

const getTicketById = async (req, res, next) => {
  try {
    const { branchId, id: carId, ticketId } = req.params;
    const tenantId = req.user.tenant_id;

    const ticket = await MaintenanceTicket.findOne({
      where: { id: ticketId, car_id: carId, branch_id: branchId, tenant_id: tenantId },
      include: [
        { model: User, as: 'creator', attributes: ['id', 'first_name', 'last_name', 'email'] },
        { model: User, as: 'assignee', attributes: ['id', 'first_name', 'last_name', 'email'] },
        { model: Car, as: 'car', attributes: ['id', 'make', 'model', 'license_plate'] },
        { model: Branch, as: 'branch', attributes: ['id', 'name', 'code'] }
      ]
    });

    if (!ticket) {
      return res.status(404).json({
        success: false,
        message: 'Maintenance ticket not found.'
      });
    }

    res.status(200).json({
      success: true,
      data: ticket
    });
  } catch (error) {
    next(error);
  }
};

const updateTicket = async (req, res, next) => {
  try {
    const { branchId, id: carId, ticketId } = req.params;
    const tenantId = req.user.tenant_id;
    const { title, description, assignedTo, cost } = req.body;

    const ticket = await MaintenanceTicket.findOne({
      where: { id: ticketId, car_id: carId, branch_id: branchId, tenant_id: tenantId }
    });

    if (!ticket) {
      return res.status(404).json({
        success: false,
        message: 'Maintenance ticket not found.'
      });
    }

    const oldData = ticket.toJSON();
    const updates = {};

    if (title !== undefined) updates.title = title;
    if (description !== undefined) updates.description = description;
    if (cost !== undefined) updates.cost = cost;

    if (assignedTo !== undefined) {
      const assignee = await User.findOne({
        where: { id: assignedTo, tenant_id: tenantId, role: 'operations_staff' }
      });
      if (!assignee) {
        return res.status(400).json({
          success: false,
          message: 'Assigned user must be an operations_staff member in your tenant.'
        });
      }
      updates.assigned_to = assignedTo;
    }

    await ticket.update(updates);

    await logUpdate(req, 'MaintenanceTicket', oldData, ticket.toJSON());

    res.status(200).json({
      success: true,
      message: 'Maintenance ticket updated successfully.',
      data: ticket
    });
  } catch (error) {
    next(error);
  }
};

const updateTicketStatus = async (req, res, next) => {
  try {
    const { branchId, id: carId, ticketId } = req.params;
    const tenantId = req.user.tenant_id;
    const { status, expectedCompletionDate, notes, cost } = req.body;

    if (!status) {
      return res.status(400).json({
        success: false,
        message: 'Status is required.'
      });
    }

    const validStatuses = ['todo', 'in_progress', 'done'];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'Status must be one of: todo, in_progress, done.'
      });
    }

    const ticket = await MaintenanceTicket.findOne({
      where: { id: ticketId, car_id: carId, branch_id: branchId, tenant_id: tenantId }
    });

    if (!ticket) {
      return res.status(404).json({
        success: false,
        message: 'Maintenance ticket not found.'
      });
    }

    // Operations staff can only update tickets assigned to them
    if (req.user.role === 'operations_staff' && ticket.assigned_to !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: 'You can only update tickets assigned to you.'
      });
    }

    const oldData = ticket.toJSON();
    const updates = { status };

    if (status === 'in_progress' && expectedCompletionDate) {
      updates.expected_completion_date = expectedCompletionDate;
    }

    if (status === 'done') {
      updates.completed_at = new Date();
    }

    if (notes !== undefined) {
      updates.notes = notes;
    }

    if (cost !== undefined) {
      updates.cost = cost;
    }

    await ticket.update(updates);

    await logUpdate(req, 'MaintenanceTicket', oldData, ticket.toJSON());

    // Notify ticket creator about status change
    sendNotification(ticket.created_by, {
      type: 'MAINTENANCE_TICKET_STATUS_CHANGED',
      title: 'Ticket Status Updated',
      message: `Maintenance ticket #${ticketId} status changed to ${status}.`,
      data: {
        ticketId: parseInt(ticketId),
        carId: parseInt(carId),
        branchId: parseInt(branchId),
        oldStatus: oldData.status,
        newStatus: status
      }
    });

    // If the updater is not the assignee, also notify the assignee
    if (ticket.assigned_to !== req.user.id) {
      sendNotification(ticket.assigned_to, {
        type: 'MAINTENANCE_TICKET_STATUS_CHANGED',
        title: 'Ticket Status Updated',
        message: `Maintenance ticket #${ticketId} status changed to ${status}.`,
        data: {
          ticketId: parseInt(ticketId),
          carId: parseInt(carId),
          branchId: parseInt(branchId),
          oldStatus: oldData.status,
          newStatus: status
        }
      });
    }

    res.status(200).json({
      success: true,
      message: `Ticket status updated to ${status}.`,
      data: ticket
    });
  } catch (error) {
    next(error);
  }
};

const getMyTickets = async (req, res, next) => {
  try {
    const tenantId = req.user.tenant_id;
    const userId = req.user.id;
    const { page = 1, limit = 10, status } = req.query;

    const pageNum = parseInt(page, 10);
    const limitNum = parseInt(limit, 10);
    const offset = (pageNum - 1) * limitNum;

    const where = { assigned_to: userId, tenant_id: tenantId };
    if (status) {
      where.status = status;
    }

    const { count: total, rows: tickets } = await MaintenanceTicket.findAndCountAll({
      where,
      include: [
        { model: User, as: 'creator', attributes: ['id', 'first_name', 'last_name', 'email'] },
        { model: Car, as: 'car', attributes: ['id', 'make', 'model', 'license_plate'] },
        { model: Branch, as: 'branch', attributes: ['id', 'name', 'code'] }
      ],
      order: [['created_at', 'DESC']],
      limit: limitNum,
      offset
    });

    res.status(200).json({
      success: true,
      data: tickets,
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

module.exports = {
  createTicket,
  getTickets,
  getTicketById,
  updateTicket,
  updateTicketStatus,
  getMyTickets
};
