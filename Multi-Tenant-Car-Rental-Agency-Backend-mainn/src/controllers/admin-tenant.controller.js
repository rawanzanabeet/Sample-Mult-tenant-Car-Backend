const { Tenant, Branch, Car, User, Booking, SubscriptionPlan, sequelize } = require('../models');
const { Op } = require('sequelize');

/**
 * List all tenants (Admin only)
 * GET /api/admin/tenants
 */
const getAllTenants = async (req, res, next) => {
  try {
    const { page = 1, limit = 20, status, search } = req.query;
    const offset = (page - 1) * limit;

    const whereClause = {};
    if (status) {
      whereClause.status = status;
    }
    if (search) {
      whereClause[Op.or] = [
        { name: { [Op.like]: `%${search}%` } },
        { company_name: { [Op.like]: `%${search}%` } },
        { email: { [Op.like]: `%${search}%` } },
        { subdomain: { [Op.like]: `%${search}%` } }
      ];
    }

    const { count, rows: tenants } = await Tenant.findAndCountAll({
      where: whereClause,
      attributes: {
        include: [
          [sequelize.literal('(SELECT COUNT(*) FROM users WHERE users.tenant_id = Tenant.id)'), 'usersCount'],
          [sequelize.literal('(SELECT COUNT(*) FROM branches WHERE branches.tenant_id = Tenant.id)'), 'branchesCount'],
          [sequelize.literal('(SELECT COUNT(*) FROM cars WHERE cars.tenant_id = Tenant.id)'), 'carsCount']
        ]
      },
      include: [{
        model: SubscriptionPlan,
        as: 'subscriptionPlan',
        attributes: ['id', 'name', 'code', 'price', 'billing_cycle']
      }],
      limit: parseInt(limit),
      offset: parseInt(offset),
      order: [['created_at', 'DESC']],
      subQuery: false
    });

    res.status(200).json({
      success: true,
      data: {
        tenants,
        pagination: {
          total: count,
          page: parseInt(page),
          limit: parseInt(limit),
          totalPages: Math.ceil(count / limit)
        }
      }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Get a single tenant (Admin only)
 * GET /api/admin/tenants/:tenantId
 */
const getTenant = async (req, res, next) => {
  try {
    const { tenantId } = req.params;

    const tenant = await Tenant.findByPk(tenantId, {
      include: [
        {
          model: SubscriptionPlan,
          as: 'subscriptionPlan'
        },
        {
          model: Branch,
          as: 'branches',
          attributes: ['id', 'name', 'code', 'city', 'status', 'is_main_branch']
        }
      ]
    });

    if (!tenant) {
      return res.status(404).json({
        success: false,
        message: 'Tenant not found.'
      });
    }

    res.status(200).json({
      success: true,
      data: tenant
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Create a new tenant (Admin only)
 * POST /api/admin/tenants
 */
const createTenant = async (req, res, next) => {
  try {
    const {
      name, subdomain, company_name, email, phone, address,
      currency, subscription_plan_id, settings
    } = req.body;

    if (!name || !subdomain || !email) {
      return res.status(400).json({
        success: false,
        message: 'name, subdomain, and email are required.'
      });
    }

    const existing = await Tenant.findOne({ where: { subdomain } });
    if (existing) {
      return res.status(409).json({
        success: false,
        message: 'A tenant with this subdomain already exists.'
      });
    }

    const tenantData = {
      name, subdomain, company_name, email, phone, address,
      currency: currency || 'USD',
      subscription_plan_id: subscription_plan_id || null,
      settings: settings || null,
      status: 'active'
    };

    // If a plan is assigned, copy its quotas
    if (subscription_plan_id) {
      const plan = await SubscriptionPlan.findByPk(subscription_plan_id);
      if (plan) {
        tenantData.remaining_cars = plan.max_cars;
        tenantData.remaining_monthly_bookings = plan.max_monthly_bookings;
        tenantData.remaining_users = plan.max_users;
        tenantData.has_white_label_domain = plan.has_white_label_domain;
        tenantData.has_online_payments = plan.has_online_payments;
        tenantData.has_bulk_import = plan.has_bulk_import;
        tenantData.has_ai_pricing = plan.has_ai_pricing;
        tenantData.has_tenant_export = plan.has_tenant_export;
        tenantData.bookings_reset_date = new Date(new Date().getFullYear(), new Date().getMonth() + 1, 1);
      }
    }

    const tenant = await Tenant.create(tenantData);

    res.status(201).json({
      success: true,
      message: 'Tenant created successfully.',
      data: tenant
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Update a tenant (Admin only)
 * PUT /api/admin/tenants/:tenantId
 */
const updateTenant = async (req, res, next) => {
  try {
    const { tenantId } = req.params;

    const tenant = await Tenant.findByPk(tenantId);
    if (!tenant) {
      return res.status(404).json({
        success: false,
        message: 'Tenant not found.'
      });
    }

    const allowedFields = [
      'name', 'company_name', 'email', 'phone', 'address',
      'currency', 'primary_color', 'secondary_color', 'tertiary_color',
      'settings'
    ];

    const updateData = {};
    for (const field of allowedFields) {
      if (req.body[field] !== undefined) {
        updateData[field] = req.body[field];
      }
    }

    if (Object.keys(updateData).length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No valid fields provided for update.'
      });
    }

    await tenant.update(updateData);

    res.status(200).json({
      success: true,
      message: 'Tenant updated successfully.',
      data: tenant
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Soft-delete a tenant (Admin only)
 * DELETE /api/admin/tenants/:tenantId
 */
const deleteTenant = async (req, res, next) => {
  try {
    const { tenantId } = req.params;

    const tenant = await Tenant.findByPk(tenantId);
    if (!tenant) {
      return res.status(404).json({
        success: false,
        message: 'Tenant not found.'
      });
    }

    if (tenant.status === 'inactive') {
      return res.status(400).json({
        success: false,
        message: 'Tenant is already inactive.'
      });
    }

    await tenant.update({ status: 'inactive' });

    res.status(200).json({
      success: true,
      message: 'Tenant deactivated successfully.',
      data: {
        id: tenant.id,
        name: tenant.name,
        status: tenant.status
      }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Suspend a tenant
 * PATCH /api/admin/tenants/:tenantId/suspend
 */
const suspendTenant = async (req, res, next) => {
  try {
    const { tenantId } = req.params;

    const tenant = await Tenant.findByPk(tenantId);

    if (!tenant) {
      return res.status(404).json({
        success: false,
        message: 'Tenant not found.'
      });
    }

    if (tenant.status === 'suspended') {
      return res.status(400).json({
        success: false,
        message: 'Tenant is already suspended.'
      });
    }

    await tenant.update({ status: 'suspended' });

    res.status(200).json({
      success: true,
      message: 'Tenant suspended successfully.',
      data: {
        id: tenant.id,
        name: tenant.name,
        company_name: tenant.company_name,
        subdomain: tenant.subdomain,
        status: tenant.status
      }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Unsuspend a tenant (restore to active)
 * PATCH /api/admin/tenants/:tenantId/unsuspend
 */
const unsuspendTenant = async (req, res, next) => {
  try {
    const { tenantId } = req.params;

    const tenant = await Tenant.findByPk(tenantId);

    if (!tenant) {
      return res.status(404).json({
        success: false,
        message: 'Tenant not found.'
      });
    }

    if (tenant.status !== 'suspended') {
      return res.status(400).json({
        success: false,
        message: 'Tenant is not suspended.'
      });
    }

    await tenant.update({ status: 'active' });

    res.status(200).json({
      success: true,
      message: 'Tenant unsuspended successfully.',
      data: {
        id: tenant.id,
        name: tenant.name,
        company_name: tenant.company_name,
        subdomain: tenant.subdomain,
        status: tenant.status
      }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Suspend own tenant (Owner only)
 * PATCH /api/tenant/suspend
 */
const suspendOwnTenant = async (req, res, next) => {
  try {
    const tenantId = req.tenantId;

    const tenant = await Tenant.findByPk(tenantId);

    if (!tenant) {
      return res.status(404).json({
        success: false,
        message: 'Tenant not found.'
      });
    }

    if (tenant.status === 'suspended') {
      return res.status(400).json({
        success: false,
        message: 'Tenant is already suspended.'
      });
    }

    await tenant.update({ status: 'suspended' });

    res.status(200).json({
      success: true,
      message: 'Tenant suspended successfully.',
      data: {
        id: tenant.id,
        name: tenant.name,
        company_name: tenant.company_name,
        subdomain: tenant.subdomain,
        status: tenant.status
      }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Unsuspend own tenant (Owner only)
 * PATCH /api/tenant/unsuspend
 */
const unsuspendOwnTenant = async (req, res, next) => {
  try {
    const tenantId = req.tenantId;

    const tenant = await Tenant.findByPk(tenantId);

    if (!tenant) {
      return res.status(404).json({
        success: false,
        message: 'Tenant not found.'
      });
    }

    if (tenant.status !== 'suspended') {
      return res.status(400).json({
        success: false,
        message: 'Tenant is not suspended.'
      });
    }

    await tenant.update({ status: 'active' });

    res.status(200).json({
      success: true,
      message: 'Tenant unsuspended successfully.',
      data: {
        id: tenant.id,
        name: tenant.name,
        company_name: tenant.company_name,
        subdomain: tenant.subdomain,
        status: tenant.status
      }
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getAllTenants,
  getTenant,
  createTenant,
  updateTenant,
  deleteTenant,
  suspendTenant,
  unsuspendTenant,
  suspendOwnTenant,
  unsuspendOwnTenant
};
