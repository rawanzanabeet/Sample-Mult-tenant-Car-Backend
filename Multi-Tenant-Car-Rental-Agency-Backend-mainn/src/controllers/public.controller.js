const { Tenant, Branch, Car } = require('../models');
const { Op } = require('sequelize');

/**
 * Helper function to extract main image from images array
 */
const getMainImage = (images) => {
  if (!images || !Array.isArray(images) || images.length === 0) {
    return null;
  }
  const mainImg = images.find(img => img.isMain);
  return mainImg ? mainImg.path : images[0].path;
};

/**
 * Get all active businesses (tenants)
 * Public endpoint - accessible to all customers
 */
const getAllBusinesses = async (req, res, next) => {
  try {
    const { search, page = 1, limit = 10 } = req.query;

    const whereClause = {
      status: 'active'
    };

    // Add search filter if provided
    if (search) {
      whereClause[Op.or] = [
        { name: { [Op.like]: `%${search}%` } },
        { company_name: { [Op.like]: `%${search}%` } },
        { subdomain: { [Op.like]: `%${search}%` } }
      ];
    }

    const offset = (page - 1) * limit;

    const { count, rows: businesses } = await Tenant.findAndCountAll({
      where: whereClause,
      attributes: [
        'id',
        'name',
        'subdomain',
        'company_name',
        'email',
        'phone',
        'address',
        'currency',
        'logo',
        'primary_color',
        'secondary_color',
        'tertiary_color',
        'status'
      ],
      limit: parseInt(limit),
      offset: parseInt(offset),
      order: [['created_at', 'DESC']]
    });

    res.status(200).json({
      success: true,
      data: {
        businesses,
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
 * Get a single business by ID or subdomain
 * Public endpoint - accessible to all customers
 */
const getBusinessById = async (req, res, next) => {
  try {
    const { id } = req.params;

    const whereClause = {
      status: 'active',
      [Op.or]: [
        { id: id },
        { subdomain: id }
      ]
    };

    const business = await Tenant.findOne({
      where: whereClause,
      attributes: [
        'id',
        'name',
        'subdomain',
        'company_name',
        'email',
        'phone',
        'address',
        'currency',
        'logo',
        'primary_color',
        'secondary_color',
        'tertiary_color',
        'status'
      ]
    });

    if (!business) {
      return res.status(404).json({
        success: false,
        message: 'Business not found.'
      });
    }

    res.status(200).json({
      success: true,
      data: business
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Get all branches for a specific business
 * Public endpoint - accessible to all customers
 */
const getBranchesByBusiness = async (req, res, next) => {
  try {
    const { businessId } = req.params;
    const { page = 1, limit = 10, status = 'active' } = req.query;

    // First verify the business exists and is active
    const business = await Tenant.findOne({
      where: {
        [Op.or]: [{ id: businessId }, { subdomain: businessId }],
        status: 'active'
      }
    });

    if (!business) {
      return res.status(404).json({
        success: false,
        message: 'Business not found.'
      });
    }

    const whereClause = {
      tenant_id: business.id
    };

    if (status) {
      whereClause.status = status;
    }

    const offset = (page - 1) * limit;

    const { count, rows: branches } = await Branch.findAndCountAll({
      where: whereClause,
      attributes: [
        'id',
        'name',
        'code',
        'address',
        'city',
        'state',
        'country',
        'postal_code',
        'phone',
        'email',
        'opening_hours',
        'status',
        'is_main_branch',
        'latitude',
        'longitude',
        'description'
      ],
      include: [
        {
          model: Tenant,
          as: 'tenant',
          attributes: ['id', 'name', 'subdomain', 'company_name']
        }
      ],
      limit: parseInt(limit),
      offset: parseInt(offset),
      order: [
        ['is_main_branch', 'DESC'],
        ['name', 'ASC']
      ]
    });

    res.status(200).json({
      success: true,
      data: {
        branches,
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
 * Get a single branch by ID (within a business context)
 * Public endpoint - accessible to all customers
 */
const getBranchById = async (req, res, next) => {
  try {
    const { businessId, branchId } = req.params;

    // Verify the business exists and is active
    const business = await Tenant.findOne({
      where: {
        [Op.or]: [{ id: businessId }, { subdomain: businessId }],
        status: 'active'
      }
    });

    if (!business) {
      return res.status(404).json({
        success: false,
        message: 'Business not found.'
      });
    }

    const branch = await Branch.findOne({
      where: {
        id: branchId,
        tenant_id: business.id
      },
      attributes: [
        'id',
        'name',
        'code',
        'address',
        'city',
        'state',
        'country',
        'postal_code',
        'phone',
        'email',
        'opening_hours',
        'status',
        'is_main_branch',
        'latitude',
        'longitude',
        'description'
      ],
      include: [
        {
          model: Tenant,
          as: 'tenant',
          attributes: ['id', 'name', 'subdomain', 'company_name', 'logo', 'primary_color', 'secondary_color', 'tertiary_color']
        }
      ]
    });

    if (!branch) {
      return res.status(404).json({
        success: false,
        message: 'Branch not found in this business.'
      });
    }

    res.status(200).json({
      success: true,
      data: branch
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Get all cars for a specific branch
 * Public endpoint - accessible to all customers
 */
const getCarsByBranch = async (req, res, next) => {
  try {
    const { businessId, branchId } = req.params;
    const {
      page = 1,
      limit = 10,
      status,
      category,
      fuelType,
      transmission,
      minYear,
      maxYear
    } = req.query;

    // Verify the business exists and is active
    const business = await Tenant.findOne({
      where: {
        [Op.or]: [{ id: businessId }, { subdomain: businessId }],
        status: 'active'
      }
    });

    if (!business) {
      return res.status(404).json({
        success: false,
        message: 'Business not found.'
      });
    }

    // Verify the branch exists and belongs to this business
    const branch = await Branch.findOne({
      where: {
        id: branchId,
        tenant_id: business.id
      },
      include: [
        {
          model: Tenant,
          as: 'tenant',
          where: { status: 'active' }
        }
      ]
    });

    if (!branch) {
      return res.status(404).json({
        success: false,
        message: 'Branch not found in this business.'
      });
    }

    const whereClause = {
      branch_id: branchId
    };

    // Apply filters
    if (status) {
      whereClause.status = status;
    }

    if (category) {
      whereClause.category = category;
    }

    if (fuelType) {
      whereClause.fuel_type = fuelType;
    }

    if (transmission) {
      whereClause.transmission = transmission;
    }

    if (minYear) {
      whereClause.year = { ...whereClause.year, [Op.gte]: parseInt(minYear) };
    }

    if (maxYear) {
      whereClause.year = { ...whereClause.year, [Op.lte]: parseInt(maxYear) };
    }

    const offset = (page - 1) * limit;

    const { count, rows: cars } = await Car.findAndCountAll({
      where: whereClause,
      attributes: [
        'id',
        'make',
        'model',
        'year',
        'trim',
        'license_plate',
        'category',
        'color',
        'fuel_type',
        'transmission',
        'current_mileage',
        'status',
        'description',
        'daily_rate',
        'weekly_rate',
        'monthly_rate',
        'images'
      ],
      include: [
        {
          model: Branch,
          as: 'branch',
          attributes: ['id', 'name', 'city', 'state']
        },
        {
          model: Tenant,
          as: 'tenant',
          attributes: ['id', 'name', 'subdomain', 'company_name']
        }
      ],
      limit: parseInt(limit),
      offset: parseInt(offset),
      order: [['created_at', 'DESC']]
    });

    // Add mainImage to each car
    const carsWithMainImage = cars.map(car => {
      const carData = car.toJSON();
      carData.mainImage = getMainImage(carData.images);
      delete carData.images; // Remove full images array from list view
      return carData;
    });

    res.status(200).json({
      success: true,
      data: {
        cars: carsWithMainImage,
        branch: {
          id: branch.id,
          name: branch.name,
          address: branch.address,
          city: branch.city,
          state: branch.state
        },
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
 * Get all cars for a specific business (all branches)
 * Public endpoint - accessible to all customers
 */
const getCarsByBusiness = async (req, res, next) => {
  try {
    const { businessId } = req.params;
    const {
      page = 1,
      limit = 10,
      status,
      category,
      fuelType,
      transmission,
      minYear,
      maxYear,
      branchId
    } = req.query;

    // Verify the business exists and is active
    const business = await Tenant.findOne({
      where: {
        [Op.or]: [{ id: businessId }, { subdomain: businessId }],
        status: 'active'
      }
    });

    if (!business) {
      return res.status(404).json({
        success: false,
        message: 'Business not found.'
      });
    }

    const whereClause = {
      tenant_id: business.id
    };

    // Apply filters
    if (status) {
      whereClause.status = status;
    }

    if (category) {
      whereClause.category = category;
    }

    if (fuelType) {
      whereClause.fuel_type = fuelType;
    }

    if (transmission) {
      whereClause.transmission = transmission;
    }

    if (branchId) {
      whereClause.branch_id = branchId;
    }

    if (minYear) {
      whereClause.year = { ...whereClause.year, [Op.gte]: parseInt(minYear) };
    }

    if (maxYear) {
      whereClause.year = { ...whereClause.year, [Op.lte]: parseInt(maxYear) };
    }

    const offset = (page - 1) * limit;

    const { count, rows: cars } = await Car.findAndCountAll({
      where: whereClause,
      attributes: [
        'id',
        'make',
        'model',
        'year',
        'trim',
        'license_plate',
        'category',
        'color',
        'fuel_type',
        'transmission',
        'current_mileage',
        'status',
        'description',
        'daily_rate',
        'weekly_rate',
        'monthly_rate',
        'images'
      ],
      include: [
        {
          model: Branch,
          as: 'branch',
          attributes: ['id', 'name', 'city', 'state', 'address']
        },
        {
          model: Tenant,
          as: 'tenant',
          attributes: ['id', 'name', 'subdomain', 'company_name']
        }
      ],
      limit: parseInt(limit),
      offset: parseInt(offset),
      order: [['created_at', 'DESC']]
    });

    // Add mainImage to each car
    const carsWithMainImage = cars.map(car => {
      const carData = car.toJSON();
      carData.mainImage = getMainImage(carData.images);
      delete carData.images; // Remove full images array from list view
      return carData;
    });

    res.status(200).json({
      success: true,
      data: {
        cars: carsWithMainImage,
        business: {
          id: business.id,
          name: business.name,
          company_name: business.company_name,
          subdomain: business.subdomain
        },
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
 * Get a single car by ID (within business/branch context)
 * Public endpoint - accessible to all customers
 */
const getCarById = async (req, res, next) => {
  try {
    const { businessId, branchId, carId } = req.params;

    // Verify the business exists and is active
    const business = await Tenant.findOne({
      where: {
        [Op.or]: [{ id: businessId }, { subdomain: businessId }],
        status: 'active'
      }
    });

    if (!business) {
      return res.status(404).json({
        success: false,
        message: 'Business not found.'
      });
    }

    // Verify the branch exists and belongs to this business
    const branch = await Branch.findOne({
      where: {
        id: branchId,
        tenant_id: business.id
      }
    });

    if (!branch) {
      return res.status(404).json({
        success: false,
        message: 'Branch not found in this business.'
      });
    }

    const car = await Car.findOne({
      where: {
        id: carId,
        branch_id: branchId,
        tenant_id: business.id
      },
      attributes: [
        'id',
        'make',
        'model',
        'year',
        'trim',
        'license_plate',
        'category',
        'color',
        'fuel_type',
        'transmission',
        'current_mileage',
        'status',
        'description',
        'daily_rate',
        'weekly_rate',
        'monthly_rate',
        'images'
      ],
      include: [
        {
          model: Branch,
          as: 'branch',
          attributes: ['id', 'name', 'address', 'city', 'state', 'country', 'phone', 'email', 'opening_hours']
        },
        {
          model: Tenant,
          as: 'tenant',
          attributes: ['id', 'name', 'subdomain', 'company_name', 'logo', 'primary_color', 'secondary_color', 'tertiary_color']
        }
      ]
    });

    if (!car) {
      return res.status(404).json({
        success: false,
        message: 'Car not found in this branch.'
      });
    }

    // Add mainImage to the response
    const carData = car.toJSON();
    carData.mainImage = getMainImage(carData.images);

    res.status(200).json({
      success: true,
      data: carData
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getAllBusinesses,
  getBusinessById,
  getBranchesByBusiness,
  getBranchById,
  getCarsByBranch,
  getCarsByBusiness,
  getCarById
};
