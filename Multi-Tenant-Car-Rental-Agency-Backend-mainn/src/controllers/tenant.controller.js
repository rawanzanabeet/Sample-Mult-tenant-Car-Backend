const { Tenant } = require('../models');
const { generateUniqueSubdomain } = require('../utils/subdomain');
const path = require('path');
const fs = require('fs');
const { logUpdate } = require('../utils/activityLogger');

/**
 * Get tenant information
 * GET /api/tenant
 */
const getTenantInfo = async (req, res, next) => {
  try {
    const tenantId = req.tenantId;

    const tenant = await Tenant.findByPk(tenantId, {
      attributes: [
        'id',
        'name',
        'subdomain',
        'company_name',
        'email',
        'phone',
        'address',
        'status',
        'currency',
        'logo',
        'primary_color',
        'secondary_color',
        'tertiary_color',
        'created_at',
        'updated_at'
      ]
    });

    if (!tenant) {
      return res.status(404).json({
        success: false,
        message: 'Tenant not found'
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
 * Update tenant information (Owner only)
 * PUT /api/tenant
 */
const updateTenantInfo = async (req, res, next) => {
  try {
    const tenantId = req.tenantId;
    const { name, subdomain, currency, primary_color, secondary_color, tertiary_color, address } = req.body;

    const tenant = await Tenant.findByPk(tenantId);

    if (!tenant) {
      return res.status(404).json({
        success: false,
        message: 'Tenant not found'
      });
    }

    // Prepare update data
    const updateData = {};

    // Update name if provided
    if (name !== undefined) {
      if (!name || name.trim().length === 0) {
        return res.status(400).json({
          success: false,
          message: 'Tenant name cannot be empty'
        });
      }
      updateData.name = name.trim();
    }

    // Update subdomain if provided
    if (subdomain !== undefined) {
      if (!subdomain || subdomain.trim().length === 0) {
        return res.status(400).json({
          success: false,
          message: 'Subdomain cannot be empty'
        });
      }

      const cleanSubdomain = subdomain.trim().toLowerCase();

      // Validate subdomain format
      if (!/^[a-z0-9-]+$/.test(cleanSubdomain)) {
        return res.status(400).json({
          success: false,
          message: 'Subdomain can only contain lowercase letters, numbers, and hyphens'
        });
      }

      if (cleanSubdomain.length < 3 || cleanSubdomain.length > 100) {
        return res.status(400).json({
          success: false,
          message: 'Subdomain must be between 3 and 100 characters'
        });
      }

      // Check if subdomain is already taken by another tenant
      if (cleanSubdomain !== tenant.subdomain) {
        const existingTenant = await Tenant.findOne({
          where: { subdomain: cleanSubdomain }
        });

        if (existingTenant) {
          return res.status(400).json({
            success: false,
            message: 'Subdomain is already taken. Please choose another one.'
          });
        }

        updateData.subdomain = cleanSubdomain;
      }
    }

    // Update currency if provided
    if (currency !== undefined) {
      if (currency === null || currency === '') {
        // Allow clearing the currency
        updateData.currency = null;
      } else {
        const currencyUpper = currency.trim().toUpperCase();

        // Validate currency format (ISO 4217: 3-letter code)
        if (!/^[A-Z]{3}$/.test(currencyUpper)) {
          return res.status(400).json({
            success: false,
            message: 'Currency must be a valid 3-letter ISO 4217 code (e.g., USD, EUR, GBP)'
          });
        }

        updateData.currency = currencyUpper;
      }
    }

    if (address !== undefined) {
      if (address === null || address.trim().length === 0) {
        updateData.address = null;
      } else {
        updateData.address = address.trim();
      }
    }

    // Helper function to validate hex color
    const validateHexColor = (color) => {
      return /^#[0-9A-Fa-f]{6}$/.test(color);
    };

    // Update primary_color if provided
    if (primary_color !== undefined) {
      if (primary_color === null || primary_color === '') {
        updateData.primary_color = null;
      } else {
        const colorTrimmed = primary_color.trim();
        if (!validateHexColor(colorTrimmed)) {
          return res.status(400).json({
            success: false,
            message: 'Primary color must be a valid hex color (e.g., #FF5733)'
          });
        }
        updateData.primary_color = colorTrimmed.toUpperCase();
      }
    }

    // Update secondary_color if provided
    if (secondary_color !== undefined) {
      if (secondary_color === null || secondary_color === '') {
        updateData.secondary_color = null;
      } else {
        const colorTrimmed = secondary_color.trim();
        if (!validateHexColor(colorTrimmed)) {
          return res.status(400).json({
            success: false,
            message: 'Secondary color must be a valid hex color (e.g., #33FF57)'
          });
        }
        updateData.secondary_color = colorTrimmed.toUpperCase();
      }
    }

    // Update tertiary_color if provided
    if (tertiary_color !== undefined) {
      if (tertiary_color === null || tertiary_color === '') {
        updateData.tertiary_color = null;
      } else {
        const colorTrimmed = tertiary_color.trim();
        if (!validateHexColor(colorTrimmed)) {
          return res.status(400).json({
            success: false,
            message: 'Tertiary color must be a valid hex color (e.g., #3357FF)'
          });
        }
        updateData.tertiary_color = colorTrimmed.toUpperCase();
      }
    }

    // Check if there's anything to update
    if (Object.keys(updateData).length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No valid fields provided for update'
      });
    }

    // Store original data for activity log
    const beforeData = tenant.toJSON();

    // Update the tenant
    await tenant.update(updateData);

    // Fetch updated tenant
    const updatedTenant = await Tenant.findByPk(tenantId, {
      attributes: [
        'id',
        'name',
        'subdomain',
        'company_name',
        'email',
        'phone',
        'address',
        'status',
        'currency',
        'logo',
        'primary_color',
        'secondary_color',
        'tertiary_color',
        'created_at',
        'updated_at'
      ]
    });

    // Log activity
    await logUpdate(req, 'Tenant', beforeData, updatedTenant.toJSON());

    res.status(200).json({
      success: true,
      message: 'Tenant information updated successfully',
      data: updatedTenant
    });
  } catch (error) {
    // Handle unique constraint violation
    if (error.name === 'SequelizeUniqueConstraintError') {
      return res.status(400).json({
        success: false,
        message: 'Subdomain is already taken. Please choose another one.'
      });
    }

    next(error);
  }
};

/**
 * Upload tenant logo (Owner only)
 * PUT /api/tenant/logo
 */
const uploadTenantLogo = async (req, res, next) => {
  try {
    const tenantId = req.tenantId;
    const file = req.file; // File uploaded via multer middleware

    const tenant = await Tenant.findByPk(tenantId);

    if (!tenant) {
      // Delete uploaded file if tenant not found
      if (file) {
        fs.unlinkSync(file.path);
      }
      return res.status(404).json({
        success: false,
        message: 'Tenant not found'
      });
    }

    // Store original data for activity log
    const beforeData = tenant.toJSON();

    // Delete old logo file if exists
    if (tenant.logo) {
      const oldLogoPath = path.join(__dirname, '../../', tenant.logo);
      if (fs.existsSync(oldLogoPath)) {
        try {
          fs.unlinkSync(oldLogoPath);
        } catch (err) {
          console.error('Error deleting old logo:', err);
        }
      }
    }

    // Update tenant with new logo path
    const logoPath = `/assets/logos/${file.filename}`;
    await tenant.update({ logo: logoPath });

    // Fetch updated tenant
    const updatedTenant = await Tenant.findByPk(tenantId, {
      attributes: [
        'id',
        'name',
        'subdomain',
        'company_name',
        'email',
        'phone',
        'address',
        'status',
        'currency',
        'logo',
        'primary_color',
        'secondary_color',
        'tertiary_color',
        'created_at',
        'updated_at'
      ]
    });

    // Log activity
    await logUpdate(req, 'Tenant', beforeData, updatedTenant.toJSON());

    res.status(200).json({
      success: true,
      message: 'Logo uploaded successfully',
      data: updatedTenant
    });
  } catch (error) {
    // Delete uploaded file on error
    if (req.file) {
      try {
        fs.unlinkSync(req.file.path);
      } catch (err) {
        console.error('Error deleting uploaded file:', err);
      }
    }
    next(error);
  }
};

module.exports = {
  getTenantInfo,
  updateTenantInfo,
  uploadTenantLogo
};
