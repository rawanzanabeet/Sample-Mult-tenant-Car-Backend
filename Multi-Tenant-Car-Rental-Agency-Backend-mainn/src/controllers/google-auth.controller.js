const { OAuth2Client } = require('google-auth-library');
const jwt = require('jsonwebtoken');
const { User, Tenant, sequelize } = require('../models');
const { generateUniqueSubdomain } = require('../utils/subdomain');

const client = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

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

/**
 * Verify Google ID token and extract user info
 */
const verifyGoogleToken = async (idToken) => {
  const ticket = await client.verifyIdToken({
    idToken,
    audience: process.env.GOOGLE_CLIENT_ID
  });
  const payload = ticket.getPayload();
  return {
    googleUserId: payload.sub,
    email: payload.email,
    emailVerified: payload.email_verified,
    firstName: payload.given_name || '',
    lastName: payload.family_name || '',
    picture: payload.picture
  };
};

/**
 * Google Sign-In / Sign-Up for CUSTOMER users
 * Creates a new user if they don't exist, or logs them in if they do
 */
const googleAuth = async (req, res, next) => {
  const transaction = await sequelize.transaction();

  try {
    const { idToken } = req.body;

    if (!idToken) {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        message: 'Google ID token is required.'
      });
    }

    // Verify the Google ID token
    let googleUser;
    try {
      googleUser = await verifyGoogleToken(idToken);
    } catch (error) {
      await transaction.rollback();
      return res.status(401).json({
        success: false,
        message: 'Invalid Google token.'
      });
    }

    if (!googleUser.emailVerified) {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        message: 'Google email is not verified.'
      });
    }

    // Check if user exists by google_user_id
    let user = await User.findOne({
      where: { google_user_id: googleUser.googleUserId },
      include: [{
        model: Tenant,
        as: 'tenant',
        attributes: ['id', 'name', 'subdomain', 'company_name', 'status']
      }]
    });

    let isNewUser = false;

    if (!user) {
      // Check if user exists by email (might have registered with email/password)
      user = await User.findOne({
        where: { email: googleUser.email },
        include: [{
          model: Tenant,
          as: 'tenant',
          attributes: ['id', 'name', 'subdomain', 'company_name', 'status']
        }]
      });

      if (user) {
        // Link Google account to existing user
        await user.update({ google_user_id: googleUser.googleUserId }, { transaction });
      } else {
        // Create new CUSTOMER user
        user = await User.create({
          tenant_id: null,
          email: googleUser.email,
          password: null,
          google_user_id: googleUser.googleUserId,
          first_name: googleUser.firstName || 'User',
          last_name: googleUser.lastName || '',
          role: 'user',
          type: 'CUSTOMER',
          status: 'active'
        }, { transaction });

        isNewUser = true;
      }
    }

    // Check user status
    if (user.status !== 'active') {
      await transaction.rollback();
      return res.status(403).json({
        success: false,
        message: 'User account is not active. Please contact support.'
      });
    }

    // Check tenant status if business user
    if (user.tenant && user.tenant.status !== 'active') {
      await transaction.rollback();
      return res.status(403).json({
        success: false,
        message: 'Tenant account is not active. Please contact support.'
      });
    }

    // Update last login
    await user.update({ last_login: new Date() }, { transaction });

    await transaction.commit();

    // Reload user to get fresh data with tenant
    user = await User.findByPk(user.id, {
      include: [{
        model: Tenant,
        as: 'tenant',
        attributes: ['id', 'name', 'subdomain', 'company_name', 'status']
      }]
    });

    const token = generateToken(user.id, user.tenant_id, user.email);

    const userResponse = user.toJSON();

    res.status(isNewUser ? 201 : 200).json({
      success: true,
      message: isNewUser ? 'Account created successfully.' : 'Login successful.',
      data: {
        user: userResponse,
        tenant: user.tenant,
        token,
        isNewUser
      }
    });
  } catch (error) {
    await transaction.rollback();
    next(error);
  }
};

/**
 * Google Sign-Up for BUSINESS users
 * Creates a new business with tenant
 */
const googleAuthBusiness = async (req, res, next) => {
  const transaction = await sequelize.transaction();

  try {
    const { idToken, companyName } = req.body;

    if (!idToken) {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        message: 'Google ID token is required.'
      });
    }

    if (!companyName) {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        message: 'Company name is required for business registration.'
      });
    }

    // Verify the Google ID token
    let googleUser;
    try {
      googleUser = await verifyGoogleToken(idToken);
    } catch (error) {
      await transaction.rollback();
      return res.status(401).json({
        success: false,
        message: 'Invalid Google token.'
      });
    }

    if (!googleUser.emailVerified) {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        message: 'Google email is not verified.'
      });
    }

    // Check if user already exists
    const existingUser = await User.findOne({
      where: {
        [sequelize.Sequelize.Op.or]: [
          { google_user_id: googleUser.googleUserId },
          { email: googleUser.email }
        ]
      }
    });

    if (existingUser) {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        message: 'User with this Google account or email already exists. Please use regular sign-in.'
      });
    }

    // Generate tenant name and subdomain
    const tenantName = companyName;
    const subdomain = await generateUniqueSubdomain(tenantName);

    // Create tenant
    const tenant = await Tenant.create({
      name: tenantName,
      subdomain: subdomain,
      company_name: companyName,
      email: googleUser.email,
      status: 'active'
    }, { transaction });

    // Create business user
    const user = await User.create({
      tenant_id: tenant.id,
      email: googleUser.email,
      password: null,
      google_user_id: googleUser.googleUserId,
      first_name: googleUser.firstName || 'User',
      last_name: googleUser.lastName || '',
      role: 'owner',
      type: 'BUSINESS',
      status: 'active'
    }, { transaction });

    await transaction.commit();

    const token = generateToken(user.id, tenant.id, user.email);

    const userResponse = user.toJSON();

    res.status(201).json({
      success: true,
      message: 'Business account created successfully.',
      data: {
        user: userResponse,
        tenant: {
          id: tenant.id,
          name: tenant.name,
          subdomain: tenant.subdomain,
          company_name: tenant.company_name
        },
        token,
        isNewUser: true
      }
    });
  } catch (error) {
    await transaction.rollback();
    next(error);
  }
};

module.exports = {
  googleAuth,
  googleAuthBusiness
};
