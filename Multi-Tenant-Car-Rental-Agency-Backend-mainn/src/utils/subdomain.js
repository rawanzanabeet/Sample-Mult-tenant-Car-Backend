const { Tenant } = require('../models');

/**
 * Generate a subdomain from a tenant name
 * Example: "Car 1 Agency" -> "car1agency"
 * @param {string} name - Tenant name
 * @returns {string} - Generated subdomain
 */
const generateSubdomain = (name) => {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '') // Remove special characters except spaces and hyphens
    .replace(/\s+/g, '') // Remove all spaces
    .replace(/-+/g, '-') // Replace multiple hyphens with single hyphen
    .replace(/^-|-$/g, ''); // Remove leading and trailing hyphens
};

/**
 * Generate a unique subdomain for a tenant
 * If subdomain exists, append a number (e.g., car1agency, car1agency2, car1agency3)
 * @param {string} name - Tenant name
 * @returns {Promise<string>} - Unique subdomain
 */
const generateUniqueSubdomain = async (name) => {
  let baseSubdomain = generateSubdomain(name);

  // Ensure minimum length
  if (baseSubdomain.length < 3) {
    baseSubdomain = 'tenant' + baseSubdomain;
  }

  let subdomain = baseSubdomain;
  let counter = 1;

  // Check if subdomain exists and find a unique one
  while (true) {
    const existingTenant = await Tenant.findOne({
      where: { subdomain }
    });

    if (!existingTenant) {
      return subdomain;
    }

    counter++;
    subdomain = `${baseSubdomain}${counter}`;
  }
};

/**
 * Validate subdomain format
 * @param {string} subdomain - Subdomain to validate
 * @returns {boolean} - True if valid
 */
const isValidSubdomain = (subdomain) => {
  const subdomainRegex = /^[a-z0-9-]{3,100}$/i;
  return subdomainRegex.test(subdomain);
};

/**
 * Check if subdomain is available
 * @param {string} subdomain - Subdomain to check
 * @param {string} excludeTenantId - Optional tenant ID to exclude from check (for updates)
 * @returns {Promise<boolean>} - True if available
 */
const isSubdomainAvailable = async (subdomain, excludeTenantId = null) => {
  const where = { subdomain };

  if (excludeTenantId) {
    const { Op } = require('sequelize');
    where.id = { [Op.ne]: excludeTenantId };
  }

  const existingTenant = await Tenant.findOne({ where });
  return !existingTenant;
};

module.exports = {
  generateSubdomain,
  generateUniqueSubdomain,
  isValidSubdomain,
  isSubdomainAvailable
};
