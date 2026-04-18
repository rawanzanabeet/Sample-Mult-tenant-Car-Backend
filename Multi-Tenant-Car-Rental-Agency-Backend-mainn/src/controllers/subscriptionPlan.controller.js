const { SubscriptionPlan } = require('../models');

/**
 * Get all active subscription plans (Public API)
 * GET /api/public/subscription-plans
 */
const getAllPlans = async (req, res, next) => {
  try {
    const plans = await SubscriptionPlan.findAll({
      where: {
        is_active: true
      },
      attributes: [
        'id',
        'name',
        'code',
        'description',
        'max_cars',
        'max_monthly_bookings',
        'max_users',
        'has_cars_management',
        'has_white_label_domain',
        'has_online_payments',
        'has_bulk_import',
        'has_ai_pricing',
        'has_tenant_export',
        'price',
        'billing_cycle'
      ],
      order: [['sort_order', 'ASC']]
    });

    // Transform plans to include "Unlimited" for null values
    const transformedPlans = plans.map(plan => {
      const planData = plan.toJSON();
      return {
        ...planData,
        max_cars: planData.max_cars === null ? 'Unlimited' : planData.max_cars,
        max_monthly_bookings: planData.max_monthly_bookings === null ? 'Unlimited' : planData.max_monthly_bookings,
        max_users: planData.max_users === null ? 'Unlimited' : planData.max_users
      };
    });

    res.status(200).json({
      success: true,
      data: transformedPlans
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Get a single subscription plan by code (Public API)
 * GET /api/public/subscription-plans/:code
 */
const getPlanByCode = async (req, res, next) => {
  try {
    const { code } = req.params;

    const plan = await SubscriptionPlan.findOne({
      where: {
        code: code.toLowerCase(),
        is_active: true
      },
      attributes: [
        'id',
        'name',
        'code',
        'description',
        'max_cars',
        'max_monthly_bookings',
        'max_users',
        'has_cars_management',
        'has_white_label_domain',
        'has_online_payments',
        'has_bulk_import',
        'has_ai_pricing',
        'has_tenant_export',
        'price',
        'billing_cycle'
      ]
    });

    if (!plan) {
      return res.status(404).json({
        success: false,
        message: 'Subscription plan not found'
      });
    }

    // Transform plan to include "Unlimited" for null values
    const planData = plan.toJSON();
    const transformedPlan = {
      ...planData,
      max_cars: planData.max_cars === null ? 'Unlimited' : planData.max_cars,
      max_monthly_bookings: planData.max_monthly_bookings === null ? 'Unlimited' : planData.max_monthly_bookings,
      max_users: planData.max_users === null ? 'Unlimited' : planData.max_users
    };

    res.status(200).json({
      success: true,
      data: transformedPlan
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getAllPlans,
  getPlanByCode
};
