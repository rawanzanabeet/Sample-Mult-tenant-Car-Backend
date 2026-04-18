const { Tenant, SubscriptionPlan, Car, User, sequelize } = require('../models');

/**
 * Get current subscription for the tenant
 * GET /api/tenant/subscription
 */
const getCurrentSubscription = async (req, res, next) => {
  try {
    const tenantId = req.tenantId;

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
        currentPlan: plan ? {
          id: plan.id,
          name: plan.name,
          code: plan.code,
          description: plan.description,
          price: plan.price,
          billingCycle: plan.billing_cycle,
          limits: {
            maxCars: plan.max_cars,
            maxMonthlyBookings: plan.max_monthly_bookings,
            maxUsers: plan.max_users
          },
          features: {
            hasCarsManagement: plan.has_cars_management,
            hasWhiteLabelDomain: plan.has_white_label_domain,
            hasOnlinePayments: plan.has_online_payments,
            hasBulkImport: plan.has_bulk_import,
            hasAiPricing: plan.has_ai_pricing,
            hasTenantExport: plan.has_tenant_export
          }
        } : null,
        usage: {
          remaining: {
            cars: tenant.remaining_cars,
            monthlyBookings: tenant.remaining_monthly_bookings,
            users: tenant.remaining_users
          },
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
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Subscribe to a plan (for new tenants without a plan)
 * POST /api/tenant/subscription
 */
const subscribeToPlan = async (req, res, next) => {
  const transaction = await sequelize.transaction();

  try {
    const tenantId = req.tenantId;
    const { planCode } = req.body;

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

    // Check if tenant already has a subscription
    if (tenant.subscription_plan_id) {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        message: 'Tenant already has a subscription. Use PUT to change plan.'
      });
    }

    // Find the plan
    const plan = await SubscriptionPlan.findOne({
      where: {
        code: planCode.toLowerCase(),
        is_active: true
      },
      transaction
    });

    if (!plan) {
      await transaction.rollback();
      return res.status(404).json({
        success: false,
        message: 'Subscription plan not found'
      });
    }

    // Calculate next month's reset date
    const now = new Date();
    const nextMonth = new Date(now.getFullYear(), now.getMonth() + 1, 1);

    // Update tenant with subscription
    await tenant.update({
      subscription_plan_id: plan.id,
      remaining_cars: plan.max_cars,
      remaining_monthly_bookings: plan.max_monthly_bookings,
      remaining_users: plan.max_users,
      bookings_reset_date: nextMonth,
      has_white_label_domain: plan.has_white_label_domain,
      has_online_payments: plan.has_online_payments,
      has_bulk_import: plan.has_bulk_import,
      has_ai_pricing: plan.has_ai_pricing,
      has_tenant_export: plan.has_tenant_export
    }, { transaction });

    await transaction.commit();

    res.status(200).json({
      success: true,
      message: `Successfully subscribed to ${plan.name} plan`,
      data: {
        plan: {
          id: plan.id,
          name: plan.name,
          code: plan.code,
          price: plan.price,
          billingCycle: plan.billing_cycle
        },
        quotas: {
          remainingCars: plan.max_cars,
          remainingMonthlyBookings: plan.max_monthly_bookings,
          remainingUsers: plan.max_users,
          bookingsResetDate: nextMonth
        },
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

/**
 * Change subscription plan (upgrade/downgrade)
 * PUT /api/tenant/subscription
 */
const changePlan = async (req, res, next) => {
  const transaction = await sequelize.transaction();

  try {
    const tenantId = req.tenantId;
    const { planCode } = req.body;

    if (!planCode) {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        message: 'Plan code is required'
      });
    }

    // Find the tenant with current plan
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

    // Find the new plan
    const newPlan = await SubscriptionPlan.findOne({
      where: {
        code: planCode.toLowerCase(),
        is_active: true
      },
      transaction
    });

    if (!newPlan) {
      await transaction.rollback();
      return res.status(404).json({
        success: false,
        message: 'Subscription plan not found'
      });
    }

    // Check if it's the same plan
    if (tenant.subscription_plan_id === newPlan.id) {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        message: 'You are already subscribed to this plan'
      });
    }

    const oldPlan = tenant.subscriptionPlan;

    // Get current usage
    const currentCarCount = await Car.count({
      where: { tenant_id: tenantId },
      transaction
    });

    const currentUserCount = await User.count({
      where: { tenant_id: tenantId },
      transaction
    });

    // Check if downgrade is possible (current usage doesn't exceed new plan limits)
    if (newPlan.max_cars !== null && currentCarCount > newPlan.max_cars) {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        message: `Cannot downgrade: You have ${currentCarCount} cars but the ${newPlan.name} plan only allows ${newPlan.max_cars} cars`,
        currentUsage: { cars: currentCarCount },
        planLimit: { maxCars: newPlan.max_cars }
      });
    }

    if (newPlan.max_users !== null && currentUserCount > newPlan.max_users) {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        message: `Cannot downgrade: You have ${currentUserCount} users but the ${newPlan.name} plan only allows ${newPlan.max_users} users`,
        currentUsage: { users: currentUserCount },
        planLimit: { maxUsers: newPlan.max_users }
      });
    }

    // Calculate new remaining quotas
    const newRemainingCars = newPlan.max_cars === null ? null : newPlan.max_cars - currentCarCount;
    const newRemainingUsers = newPlan.max_users === null ? null : newPlan.max_users - currentUserCount;

    // For monthly bookings, reset to new plan limit (or keep proportional if preferred)
    const bookingsResetDate = tenant.bookings_reset_date || new Date(new Date().getFullYear(), new Date().getMonth() + 1, 1);

    // Update tenant with new subscription
    await tenant.update({
      subscription_plan_id: newPlan.id,
      remaining_cars: newRemainingCars,
      remaining_monthly_bookings: newPlan.max_monthly_bookings,
      remaining_users: newRemainingUsers,
      bookings_reset_date: bookingsResetDate,
      has_white_label_domain: newPlan.has_white_label_domain,
      has_online_payments: newPlan.has_online_payments,
      has_bulk_import: newPlan.has_bulk_import,
      has_ai_pricing: newPlan.has_ai_pricing,
      has_tenant_export: newPlan.has_tenant_export
    }, { transaction });

    await transaction.commit();

    const isUpgrade = oldPlan ? newPlan.price > oldPlan.price : true;

    res.status(200).json({
      success: true,
      message: `Successfully ${isUpgrade ? 'upgraded' : 'downgraded'} to ${newPlan.name} plan`,
      data: {
        previousPlan: oldPlan ? {
          id: oldPlan.id,
          name: oldPlan.name,
          code: oldPlan.code
        } : null,
        newPlan: {
          id: newPlan.id,
          name: newPlan.name,
          code: newPlan.code,
          price: newPlan.price,
          billingCycle: newPlan.billing_cycle
        },
        quotas: {
          remainingCars: newRemainingCars,
          remainingMonthlyBookings: newPlan.max_monthly_bookings,
          remainingUsers: newRemainingUsers,
          bookingsResetDate: bookingsResetDate
        },
        features: {
          hasWhiteLabelDomain: newPlan.has_white_label_domain,
          hasOnlinePayments: newPlan.has_online_payments,
          hasBulkImport: newPlan.has_bulk_import,
          hasAiPricing: newPlan.has_ai_pricing,
          hasTenantExport: newPlan.has_tenant_export
        },
        currentUsage: {
          cars: currentCarCount,
          users: currentUserCount
        }
      }
    });
  } catch (error) {
    await transaction.rollback();
    next(error);
  }
};

module.exports = {
  getCurrentSubscription,
  subscribeToPlan,
  changePlan
};
