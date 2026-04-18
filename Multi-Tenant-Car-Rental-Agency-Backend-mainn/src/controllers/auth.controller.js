const jwt = require('jsonwebtoken');
const { User, Tenant, SubscriptionPlan, sequelize } = require('../models');
const { generateUniqueSubdomain } = require('../utils/subdomain');

const generateToken = (userId, tenantId, email) => {
  return jwt.sign(
    {
      userId,
      tenantId,
      email
    },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRATION || '7d' }
  );
};

const register = async (req, res, next) => {
  const transaction = await sequelize.transaction();

  try {
    const { email, password, firstName, lastName, phone, companyName, type } = req.body;

    if (!email || !password || !firstName || !lastName) {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        message: 'Email, password, first name, and last name are required.'
      });
    }

    // Validate type field
    const userType = type?.toUpperCase();
    if (userType && !['BUSINESS', 'CUSTOMER'].includes(userType)) {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        message: 'Type must be either BUSINESS or CUSTOMER.'
      });
    }

    const existingUser = await User.findOne({ where: { email } });
    if (existingUser) {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        message: 'User with this email already exists.'
      });
    }

    let tenant = null;
    let user = null;

    if (userType === 'CUSTOMER' || !userType) {
      // Customer registration - no tenant creation, tenant_id is null
      user = await User.create({
        tenant_id: null,
        email,
        password,
        first_name: firstName,
        last_name: lastName,
        phone: phone || null,
        role: 'user',
        type: 'CUSTOMER',
        status: 'active'
      }, { transaction });

      await transaction.commit();

      const token = generateToken(user.id, null, user.email);

      const userResponse = user.toJSON();
      delete userResponse.password;

      return res.status(201).json({
        success: true,
        message: 'Customer registered successfully.',
        data: {
          user: userResponse,
          tenant: null,
          token
        }
      });
    } else {
      // Business registration - create tenant
      if (!companyName) {
        await transaction.rollback();
        return res.status(400).json({
          success: false,
          message: 'Company name is required for business registration.'
        });
      }

      // Generate tenant name and subdomain
      const tenantName = companyName;
      const subdomain = await generateUniqueSubdomain(tenantName);

      tenant = await Tenant.create({
        name: tenantName,
        subdomain: subdomain,
        company_name: companyName,
        email: email,
        status: 'active'
      }, { transaction });

      user = await User.create({
        tenant_id: tenant.id,
        email,
        password,
        first_name: firstName,
        last_name: lastName,
        phone: phone || null,
        role: 'owner',
        type: 'BUSINESS',
        status: 'active'
      }, { transaction });

      await transaction.commit();

      const token = generateToken(user.id, tenant.id, user.email);

      const userResponse = user.toJSON();
      delete userResponse.password;

      return res.status(201).json({
        success: true,
        message: 'Business user and tenant registered successfully.',
        data: {
          user: userResponse,
          tenant: {
            id: tenant.id,
            name: tenant.name,
            subdomain: tenant.subdomain,
            company_name: tenant.company_name
          },
          token
        }
      });
    }
  } catch (error) {
    await transaction.rollback();
    next(error);
  }
};

const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Email and password are required.'
      });
    }

    const user = await User.findOne({
      where: { email },
      include: [{
        model: Tenant,
        as: 'tenant',
        attributes: ['id', 'name', 'subdomain', 'company_name', 'status']
      }]
    });

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.'
      });
    }

    const isPasswordValid = await user.comparePassword(password);
    if (!isPasswordValid) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.'
      });
    }

    if (user.status !== 'active') {
      return res.status(403).json({
        success: false,
        message: 'User account is not active. Please contact support.'
      });
    }

    // Only check tenant status if user has a tenant (BUSINESS users)
    if (user.tenant && user.tenant.status !== 'active') {
      return res.status(403).json({
        success: false,
        message: 'Tenant account is not active. Please contact support.'
      });
    }

    await user.update({ last_login: new Date() });

    const token = generateToken(user.id, user.tenant_id, user.email);

    const userResponse = user.toJSON();

    res.status(200).json({
      success: true,
      message: 'Login successful.',
      data: {
        user: userResponse,
        tenant: user.tenant,
        token
      }
    });
  } catch (error) {
    next(error);
  }
};

const getProfile = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const tenantId = req.tenantId;

    // Fetch user with tenant and subscription plan
    const user = await User.findByPk(userId, {
      attributes: { exclude: ['password'] },
      include: [{
        model: Tenant,
        as: 'tenant',
        include: [{
          model: SubscriptionPlan,
          as: 'subscriptionPlan',
          attributes: [
            'id',
            'name',
            'code',
            'max_cars',
            'max_monthly_bookings',
            'max_users',
            'has_cars_management',
            'has_white_label_domain',
            'has_online_payments',
            'has_bulk_import',
            'has_ai_pricing',
            'has_tenant_export'
          ]
        }]
      }]
    });

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found.'
      });
    }

    // Build response
    const response = {
      user: user.toJSON(),
      tenantId: tenantId
    };

    // Add subscription info for business users
    if (user.tenant) {
      const tenant = user.tenant;
      const plan = tenant.subscriptionPlan;

      response.subscription = {
        // Current usage/remaining quotas
        remaining: {
          cars: tenant.remaining_cars,
          monthlyBookings: tenant.remaining_monthly_bookings,
          users: tenant.remaining_users
        },
        // Feature flags
        features: {
          hasWhiteLabelDomain: tenant.has_white_label_domain,
          hasOnlinePayments: tenant.has_online_payments,
          hasBulkImport: tenant.has_bulk_import,
          hasAiPricing: tenant.has_ai_pricing,
          hasTenantExport: tenant.has_tenant_export
        },
        // Reset date for monthly bookings
        bookingsResetDate: tenant.bookings_reset_date,
        // Current plan info (limits)
        plan: plan ? {
          id: plan.id,
          name: plan.name,
          code: plan.code,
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
        } : null
      };
    }

    res.status(200).json({
      success: true,
      data: response
    });
  } catch (error) {
    next(error);
  }
};

const updateProfile = async (req, res, next) => {
  try {
    const { firstName, lastName, phone } = req.body;
    const userId = req.user.id;

    const user = await User.findByPk(userId);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found.'
      });
    }

    const updateData = {};
    if (firstName) updateData.first_name = firstName;
    if (lastName) updateData.last_name = lastName;
    if (phone !== undefined) updateData.phone = phone;

    await user.update(updateData);

    const updatedUser = await User.findByPk(userId, {
      include: [{
        model: Tenant,
        as: 'tenant',
        attributes: ['id', 'name', 'status']
      }],
      attributes: { exclude: ['password'] }
    });

    res.status(200).json({
      success: true,
      message: 'Profile updated successfully.',
      data: updatedUser
    });
  } catch (error) {
    next(error);
  }
};

const changePassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body;
    const userId = req.user.id;

    if (!currentPassword || !newPassword) {
      return res.status(400).json({
        success: false,
        message: 'Current password and new password are required.'
      });
    }

    if (newPassword.length < 6) {
      return res.status(400).json({
        success: false,
        message: 'New password must be at least 6 characters long.'
      });
    }

    const user = await User.findByPk(userId);

    const isPasswordValid = await user.comparePassword(currentPassword);
    if (!isPasswordValid) {
      return res.status(401).json({
        success: false,
        message: 'Current password is incorrect.'
      });
    }

    await user.update({ password: newPassword });

    res.status(200).json({
      success: true,
      message: 'Password changed successfully.'
    });
  } catch (error) {
    next(error);
  }
};

const setupPassword = async (req, res, next) => {
  try {
    const { newPassword } = req.body;
    const userId = req.user.id;

    if (!newPassword) {
      return res.status(400).json({
        success: false,
        message: 'New password is required.'
      });
    }

    if (newPassword.length < 6) {
      return res.status(400).json({
        success: false,
        message: 'Password must be at least 6 characters long.'
      });
    }

    const user = await User.findByPk(userId);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found.'
      });
    }

    await user.update({ password: newPassword });

    const token = generateToken(user.id, user.tenant_id, user.email);

    res.status(200).json({
      success: true,
      message: 'Password set successfully.',
      data: { token }
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  register,
  login,
  getProfile,
  updateProfile,
  changePassword,
  setupPassword
};
