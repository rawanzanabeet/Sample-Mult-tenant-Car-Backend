const { Tenant, SubscriptionPlan, sequelize } = require('../models');

/**
 * Get all tenants with their subscription info (Admin only)
 * GET /api/admin/subscriptions
 */
const getAllTenantSubscriptions = async (req, res, next) => {
  try {
    const { page = 1, limit = 20, status } = req.query;
    const offset = (page - 1) * limit;

    const whereClause = {};
    if (status) {
      whereClause.status = status;
    }

    const { count, rows: tenants } = await Tenant.findAndCountAll({
      where: whereClause,
      include: [{
        model: SubscriptionPlan,
        as: 'subscriptionPlan',
        attributes: ['id', 'name', 'code', 'price', 'billing_cycle']
      }],
      attributes: [
        'id',
        'name',
        'subdomain',
        'company_name',
        'email',
        'status',
        'subscription_plan_id',
        'remaining_cars',
        'remaining_monthly_bookings',
        'remaining_users',
        'bookings_reset_date',
        'has_white_label_domain',
        'has_online_payments',
        'has_bulk_import',
        'has_ai_pricing',
        'has_tenant_export',
        'created_at'
      ],
      limit: parseInt(limit),
      offset: parseInt(offset),
      order: [['created_at', 'DESC']]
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
 * Get single tenant subscription info (Admin only)
 * GET /api/admin/subscriptions/:tenantId
 */
const getTenantSubscription = async (req, res, next) => {
  try {
    const { tenantId } = req.params;

    const tenant = await Tenant.findByPk(tenantId, {
      include: [{
        model: SubscriptionPlan,
        as: 'subscriptionPlan'
      }]
    });

    if (!tenant) {
      return res.status(404).json({
        success: false,
        message: 'Tenant not found'
      });
    }

    const plan = tenant.subscriptionPlan;

    res.status(200).json({
      success: true,
      data: {
        tenant: {
          id: tenant.id,
          name: tenant.name,
          subdomain: tenant.subdomain,
          companyName: tenant.company_name,
          email: tenant.email,
          status: tenant.status
        },
        subscription: {
          planId: tenant.subscription_plan_id,
          plan: plan ? {
            id: plan.id,
            name: plan.name,
            code: plan.code,
            price: plan.price,
            billingCycle: plan.billing_cycle,
            limits: {
              maxCars: plan.max_cars,
              maxMonthlyBookings: plan.max_monthly_bookings,
              maxUsers: plan.max_users
            }
          } : null,
          usage: {
            remainingCars: tenant.remaining_cars,
            remainingMonthlyBookings: tenant.remaining_monthly_bookings,
            remainingUsers: tenant.remaining_users,
            bookingsResetDate: tenant.bookings_reset_date
          },
          features: {
            hasWhiteLabelDomain: tenant.has_white_label_domain,
            hasOnlinePayments: tenant.has_online_payments,
            hasBulkImport: tenant.has_bulk_import,
            hasAiPricing: tenant.has_ai_pricing,
            hasTenantExport: tenant.has_tenant_export
          }
        }
      }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Update tenant subscription settings (Admin only)
 * PUT /api/admin/subscriptions/:tenantId
 *
 * Allowed fields:
 * - subscription_plan_id (changes the plan)
 * - has_white_label_domain
 * - has_online_payments
 * - has_bulk_import
 * - has_ai_pricing
 * - has_tenant_export
 * - bookings_reset_date
 *
 * NOT allowed (read-only):
 * - remaining_cars
 * - remaining_monthly_bookings
 * - remaining_users
 */
const updateTenantSubscription = async (req, res, next) => {
  const transaction = await sequelize.transaction();

  try {
    const { tenantId } = req.params;
    const {
      subscriptionPlanId,
      hasWhiteLabelDomain,
      hasOnlinePayments,
      hasBulkImport,
      hasAiPricing,
      hasTenantExport,
      bookingsResetDate
    } = req.body;

    // Find the tenant
    const tenant = await Tenant.findByPk(tenantId, {
      include: [{
        model: SubscriptionPlan,
        as: 'subscriptionPlan'
      }],
      transaction
    });

    if (!tenant) {
      await transaction.rollback();
      return res.status(404).json({
        success: false,
        message: 'Tenant not found'
      });
    }

    // Build update object with only allowed fields
    const updateData = {};

    // Handle plan change
    if (subscriptionPlanId !== undefined) {
      if (subscriptionPlanId === null) {
        // Remove subscription
        updateData.subscription_plan_id = null;
      } else {
        // Verify the plan exists
        const newPlan = await SubscriptionPlan.findByPk(subscriptionPlanId, { transaction });
        if (!newPlan) {
          await transaction.rollback();
          return res.status(404).json({
            success: false,
            message: 'Subscription plan not found'
          });
        }
        updateData.subscription_plan_id = subscriptionPlanId;
      }
    }

    // Handle feature flags
    if (hasWhiteLabelDomain !== undefined) {
      updateData.has_white_label_domain = hasWhiteLabelDomain;
    }
    if (hasOnlinePayments !== undefined) {
      updateData.has_online_payments = hasOnlinePayments;
    }
    if (hasBulkImport !== undefined) {
      updateData.has_bulk_import = hasBulkImport;
    }
    if (hasAiPricing !== undefined) {
      updateData.has_ai_pricing = hasAiPricing;
    }
    if (hasTenantExport !== undefined) {
      updateData.has_tenant_export = hasTenantExport;
    }

    // Handle bookings reset date
    if (bookingsResetDate !== undefined) {
      updateData.bookings_reset_date = bookingsResetDate ? new Date(bookingsResetDate) : null;
    }

    // Check if there's anything to update
    if (Object.keys(updateData).length === 0) {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        message: 'No valid fields provided for update'
      });
    }

    // Update the tenant
    await tenant.update(updateData, { transaction });

    await transaction.commit();

    // Fetch updated tenant with plan
    const updatedTenant = await Tenant.findByPk(tenantId, {
      include: [{
        model: SubscriptionPlan,
        as: 'subscriptionPlan'
      }]
    });

    res.status(200).json({
      success: true,
      message: 'Tenant subscription updated successfully',
      data: {
        tenant: {
          id: updatedTenant.id,
          name: updatedTenant.name,
          subdomain: updatedTenant.subdomain
        },
        subscription: {
          planId: updatedTenant.subscription_plan_id,
          plan: updatedTenant.subscriptionPlan ? {
            id: updatedTenant.subscriptionPlan.id,
            name: updatedTenant.subscriptionPlan.name,
            code: updatedTenant.subscriptionPlan.code
          } : null,
          features: {
            hasWhiteLabelDomain: updatedTenant.has_white_label_domain,
            hasOnlinePayments: updatedTenant.has_online_payments,
            hasBulkImport: updatedTenant.has_bulk_import,
            hasAiPricing: updatedTenant.has_ai_pricing,
            hasTenantExport: updatedTenant.has_tenant_export
          },
          bookingsResetDate: updatedTenant.bookings_reset_date
        }
      }
    });
  } catch (error) {
    await transaction.rollback();
    next(error);
  }
};

/**
 * Toggle a specific feature for a tenant (Admin only)
 * PATCH /api/admin/subscriptions/:tenantId/features/:feature
 */
const toggleTenantFeature = async (req, res, next) => {
  try {
    const { tenantId, feature } = req.params;
    const { enabled } = req.body;

    // Validate feature name
    const allowedFeatures = [
      'white_label_domain',
      'online_payments',
      'bulk_import',
      'ai_pricing',
      'tenant_export'
    ];

    if (!allowedFeatures.includes(feature)) {
      return res.status(400).json({
        success: false,
        message: `Invalid feature. Allowed features: ${allowedFeatures.join(', ')}`
      });
    }

    if (enabled === undefined) {
      return res.status(400).json({
        success: false,
        message: 'enabled field is required (true or false)'
      });
    }

    // Find the tenant
    const tenant = await Tenant.findByPk(tenantId);

    if (!tenant) {
      return res.status(404).json({
        success: false,
        message: 'Tenant not found'
      });
    }

    // Map feature name to column
    const featureColumn = `has_${feature}`;

    // Update the feature
    await tenant.update({ [featureColumn]: enabled });

    res.status(200).json({
      success: true,
      message: `Feature '${feature}' ${enabled ? 'enabled' : 'disabled'} successfully`,
      data: {
        tenantId: tenant.id,
        tenantName: tenant.name,
        feature: feature,
        enabled: enabled
      }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Assign a plan to a tenant (Admin only)
 * POST /api/admin/subscriptions/:tenantId/assign-plan
 */
const assignPlanToTenant = async (req, res, next) => {
  const transaction = await sequelize.transaction();

  try {
    const { tenantId } = req.params;
    const { planCode, resetQuotas = true } = req.body;

    if (!planCode) {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        message: 'Plan code is required'
      });
    }

    // Find the tenant
    const tenant = await Tenant.findByPk(tenantId, { transaction });

    if (!tenant) {
      await transaction.rollback();
      return res.status(404).json({
        success: false,
        message: 'Tenant not found'
      });
    }

    // Find the plan
    const plan = await SubscriptionPlan.findOne({
      where: { code: planCode.toLowerCase() },
      transaction
    });

    if (!plan) {
      await transaction.rollback();
      return res.status(404).json({
        success: false,
        message: 'Subscription plan not found'
      });
    }

    // Build update data
    const updateData = {
      subscription_plan_id: plan.id,
      has_white_label_domain: plan.has_white_label_domain,
      has_online_payments: plan.has_online_payments,
      has_bulk_import: plan.has_bulk_import,
      has_ai_pricing: plan.has_ai_pricing,
      has_tenant_export: plan.has_tenant_export
    };

    // Reset quotas if requested
    if (resetQuotas) {
      updateData.remaining_cars = plan.max_cars;
      updateData.remaining_monthly_bookings = plan.max_monthly_bookings;
      updateData.remaining_users = plan.max_users;
      updateData.bookings_reset_date = new Date(new Date().getFullYear(), new Date().getMonth() + 1, 1);
    }

    // Update the tenant
    await tenant.update(updateData, { transaction });

    await transaction.commit();

    res.status(200).json({
      success: true,
      message: `Plan '${plan.name}' assigned to tenant successfully`,
      data: {
        tenant: {
          id: tenant.id,
          name: tenant.name,
          subdomain: tenant.subdomain
        },
        plan: {
          id: plan.id,
          name: plan.name,
          code: plan.code,
          price: plan.price
        },
        quotasReset: resetQuotas,
        features: {
          hasWhiteLabelDomain: plan.has_white_label_domain,
          hasOnlinePayments: plan.has_online_payments,
          hasBulkImport: plan.has_bulk_import,
          hasAiPricing: plan.has_ai_pricing,
          hasTenantExport: plan.has_tenant_export
        }
      }
    });
  } catch (error) {
    await transaction.rollback();
    next(error);
  }
};

module.exports = {
  getAllTenantSubscriptions,
  getTenantSubscription,
  updateTenantSubscription,
  toggleTenantFeature,
  assignPlanToTenant
};
