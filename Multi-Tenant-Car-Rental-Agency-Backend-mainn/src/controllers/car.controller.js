const { Car, Branch, Tenant, sequelize } = require('../models');
const { Op } = require('sequelize');
const XLSX = require('xlsx');
const fs = require('fs');
const { logCreate, logUpdate, logDelete } = require('../utils/activityLogger');
const { getRelativePath, deleteCarImages } = require('../middleware/uploadCarImages');
const { sendTargetedNotification } = require('../utils/notificationService');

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
 * Get all cars in the tenant (Admin/Owner only)
 * GET /api/cars
 */
const getAllCars = async (req, res, next) => {
  try {
    const tenantId = req.tenantId;

    const cars = await Car.findAll({
      where: { tenant_id: tenantId },
      include: [
        {
          model: Branch,
          as: 'branch',
          attributes: ['id', 'name', 'code', 'city', 'address']
        }
      ],
      order: [['created_at', 'DESC']]
    });

    // Add mainImage to each car
    const carsWithMainImage = cars.map(car => {
      const carData = car.toJSON();
      carData.mainImage = getMainImage(carData.images);
      return carData;
    });

    res.status(200).json({
      success: true,
      count: carsWithMainImage.length,
      data: carsWithMainImage
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Get all cars in a specific branch
 * GET /api/branches/:branchId/cars
 */
const getCarsByBranch = async (req, res, next) => {
  try {
    const { branchId } = req.params;
    const tenantId = req.tenantId;

    const cars = await Car.findAll({
      where: {
        branch_id: branchId,
        tenant_id: tenantId
      },
      include: [
        {
          model: Branch,
          as: 'branch',
          attributes: ['id', 'name', 'code', 'city', 'address']
        }
      ],
      order: [['created_at', 'DESC']]
    });

    // Add mainImage to each car
    const carsWithMainImage = cars.map(car => {
      const carData = car.toJSON();
      carData.mainImage = getMainImage(carData.images);
      return carData;
    });

    res.status(200).json({
      success: true,
      count: carsWithMainImage.length,
      data: carsWithMainImage
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Get single car by ID in a specific branch
 * GET /api/branches/:branchId/cars/:id
 */
const getCarById = async (req, res, next) => {
  try {
    const { branchId, id } = req.params;
    const tenantId = req.tenantId;

    const car = await Car.findOne({
      where: {
        id: id,
        branch_id: branchId,
        tenant_id: tenantId
      },
      include: [
        {
          model: Branch,
          as: 'branch',
          attributes: ['id', 'name', 'code', 'city', 'address', 'phone', 'email']
        }
      ]
    });

    if (!car) {
      return res.status(404).json({
        success: false,
        message: 'Car not found in this branch'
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

/**
 * Create new car in a specific branch
 * POST /api/branches/:branchId/cars
 */
const createCar = async (req, res, next) => {
  const transaction = await sequelize.transaction();

  try {
    const { branchId } = req.params;
    const tenantId = req.tenantId;
    const branch = req.branch; // Attached by checkBranchAccess middleware

    const {
      make,
      model,
      year,
      trim,
      license_plate,
      vin,
      category,
      color,
      fuel_type,
      transmission,
      current_mileage,
      status,
      description,
      daily_rate,
      weekly_rate,
      monthly_rate,
      allowed_duration,
      grace_period,
      overtime_rule_type,
      overtime_rule_price_per_unit,
      full_fuel_charge_cost,
      basic_insurance_price,
      standard_insurance_price,
      full_insurance_price
    } = req.body;

    // Validate required fields
    if (!make || !model || !year) {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        message: 'Make, model, and year are required fields'
      });
    }

    // Check branch status
    if (branch.status !== 'active') {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        message: 'Cannot add cars to an inactive or temporarily closed branch',
        branchStatus: branch.status
      });
    }

    // Check tenant's remaining cars quota
    const tenant = await Tenant.findByPk(tenantId, { transaction });
    if (tenant && tenant.remaining_cars !== null) {
      if (tenant.remaining_cars <= 0) {
        await transaction.rollback();
        return res.status(403).json({
          success: false,
          message: 'Car limit reached. Please upgrade your subscription plan to add more cars.',
          code: 'CAR_LIMIT_REACHED'
        });
      }
    }

    // Check for duplicate license plate within tenant
    if (license_plate) {
      const existingCarWithPlate = await Car.findOne({
        where: {
          tenant_id: tenantId,
          license_plate: license_plate
        },
        transaction
      });

      if (existingCarWithPlate) {
        await transaction.rollback();
        return res.status(400).json({
          success: false,
          message: 'A car with this license plate already exists in your agency',
          existingCarId: existingCarWithPlate.id
        });
      }
    }

    // Check for duplicate VIN globally
    if (vin) {
      const existingCarWithVin = await Car.findOne({
        where: { vin: vin },
        transaction
      });

      if (existingCarWithVin) {
        await transaction.rollback();
        return res.status(400).json({
          success: false,
          message: 'A car with this VIN already exists',
          existingCarId: existingCarWithVin.id
        });
      }
    }

    // Create the car
    const car = await Car.create({
      tenant_id: tenantId,
      branch_id: branchId,
      make,
      model,
      year,
      trim,
      license_plate,
      vin,
      category,
      color,
      fuel_type,
      transmission,
      current_mileage: current_mileage || 0,
      status: status || 'Available',
      description,
      daily_rate,
      weekly_rate,
      monthly_rate,
      allowed_duration,
      grace_period,
      overtime_rule_type,
      overtime_rule_price_per_unit,
      full_fuel_charge_cost,
      basic_insurance_price,
      standard_insurance_price,
      full_insurance_price
    }, { transaction });

    // Decrement remaining cars quota
    if (tenant && tenant.remaining_cars !== null) {
      await tenant.decrement('remaining_cars', { by: 1, transaction });
    }

    await transaction.commit();

    // Fetch the created car with associations
    const createdCar = await Car.findByPk(car.id, {
      include: [
        {
          model: Branch,
          as: 'branch',
          attributes: ['id', 'name', 'code', 'city', 'address']
        }
      ]
    });

    // Log activity
    await logCreate(req, 'Car', createdCar.toJSON());

    // Notify owner and branch manager
    sendTargetedNotification(tenantId, {
      type: 'CAR_CREATED',
      title: 'New Car Added',
      message: `${make} ${model} (${year}) has been added to ${branch.name}.`,
      data: { carId: createdCar.id, branchId: parseInt(branchId), branchName: branch.name }
    }, { branchIds: parseInt(branchId), excludeUserId: req.user.id });

    res.status(201).json({
      success: true,
      message: 'Car created successfully',
      data: createdCar
    });
  } catch (error) {
    await transaction.rollback();
    next(error);
  }
};

/**
 * Update car in a specific branch
 * PUT /api/branches/:branchId/cars/:id
 */
const updateCar = async (req, res, next) => {
  try {
    const { branchId, id } = req.params;
    const tenantId = req.tenantId;

    const {
      make,
      model,
      year,
      trim,
      license_plate,
      vin,
      category,
      color,
      fuel_type,
      transmission,
      current_mileage,
      status,
      description,
      daily_rate,
      weekly_rate,
      monthly_rate,
      allowed_duration,
      grace_period,
      overtime_rule_type,
      overtime_rule_price_per_unit,
      full_fuel_charge_cost,
      basic_insurance_price,
      standard_insurance_price,
      full_insurance_price
    } = req.body;

    // Find the car
    const car = await Car.findOne({
      where: {
        id: id,
        branch_id: branchId,
        tenant_id: tenantId
      }
    });

    if (!car) {
      return res.status(404).json({
        success: false,
        message: 'Car not found in this branch'
      });
    }

    // Check for duplicate license plate within tenant (excluding current car)
    if (license_plate && license_plate !== car.license_plate) {
      const existingCarWithPlate = await Car.findOne({
        where: {
          tenant_id: tenantId,
          license_plate: license_plate,
          id: { [Op.ne]: id }
        }
      });

      if (existingCarWithPlate) {
        return res.status(400).json({
          success: false,
          message: 'A car with this license plate already exists in your agency',
          existingCarId: existingCarWithPlate.id
        });
      }
    }

    // Check for duplicate VIN globally (excluding current car)
    if (vin && vin !== car.vin) {
      const existingCarWithVin = await Car.findOne({
        where: {
          vin: vin,
          id: { [Op.ne]: id }
        }
      });

      if (existingCarWithVin) {
        return res.status(400).json({
          success: false,
          message: 'A car with this VIN already exists',
          existingCarId: existingCarWithVin.id
        });
      }
    }

    // Store original data for activity log
    const beforeData = car.toJSON();

    // Update the car with only provided fields
    const updateData = {};
    if (make !== undefined) updateData.make = make;
    if (model !== undefined) updateData.model = model;
    if (year !== undefined) updateData.year = year;
    if (trim !== undefined) updateData.trim = trim;
    if (license_plate !== undefined) updateData.license_plate = license_plate;
    if (vin !== undefined) updateData.vin = vin;
    if (category !== undefined) updateData.category = category;
    if (color !== undefined) updateData.color = color;
    if (fuel_type !== undefined) updateData.fuel_type = fuel_type;
    if (transmission !== undefined) updateData.transmission = transmission;
    if (current_mileage !== undefined) updateData.current_mileage = current_mileage;
    if (status !== undefined) updateData.status = status;
    if (description !== undefined) updateData.description = description;
    if (daily_rate !== undefined) updateData.daily_rate = daily_rate;
    if (weekly_rate !== undefined) updateData.weekly_rate = weekly_rate;
    if (monthly_rate !== undefined) updateData.monthly_rate = monthly_rate;
    if (allowed_duration !== undefined) updateData.allowed_duration = allowed_duration;
    if (grace_period !== undefined) updateData.grace_period = grace_period;
    if (overtime_rule_type !== undefined) updateData.overtime_rule_type = overtime_rule_type;
    if (overtime_rule_price_per_unit !== undefined) updateData.overtime_rule_price_per_unit = overtime_rule_price_per_unit;
    if (full_fuel_charge_cost !== undefined) updateData.full_fuel_charge_cost = full_fuel_charge_cost;
    if (basic_insurance_price !== undefined) updateData.basic_insurance_price = basic_insurance_price;
    if (standard_insurance_price !== undefined) updateData.standard_insurance_price = standard_insurance_price;
    if (full_insurance_price !== undefined) updateData.full_insurance_price = full_insurance_price;

    await car.update(updateData);

    // Fetch updated car with associations
    const updatedCar = await Car.findByPk(car.id, {
      include: [
        {
          model: Branch,
          as: 'branch',
          attributes: ['id', 'name', 'code', 'city', 'address']
        }
      ]
    });

    // Log activity
    await logUpdate(req, 'Car', beforeData, updatedCar.toJSON());

    // Notify owner and branch manager (especially important for status changes)
    const statusChanged = status !== undefined && status !== beforeData.status;
    sendTargetedNotification(tenantId, {
      type: 'CAR_UPDATED',
      title: statusChanged ? 'Car Status Changed' : 'Car Updated',
      message: statusChanged
        ? `${updatedCar.make} ${updatedCar.model} status changed to ${status}.`
        : `${updatedCar.make} ${updatedCar.model} has been updated.`,
      data: {
        carId: updatedCar.id,
        branchId: parseInt(branchId),
        ...(statusChanged && { oldStatus: beforeData.status, newStatus: status })
      }
    }, { branchIds: parseInt(branchId), excludeUserId: req.user.id });

    res.status(200).json({
      success: true,
      message: 'Car updated successfully',
      data: updatedCar
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Delete car from a specific branch
 * DELETE /api/branches/:branchId/cars/:id
 */
const deleteCar = async (req, res, next) => {
  const transaction = await sequelize.transaction();

  try {
    const { branchId, id } = req.params;
    const tenantId = req.tenantId;

    const car = await Car.findOne({
      where: {
        id: id,
        branch_id: branchId,
        tenant_id: tenantId
      },
      transaction
    });

    if (!car) {
      await transaction.rollback();
      return res.status(404).json({
        success: false,
        message: 'Car not found in this branch'
      });
    }

    // Prevent deletion of rented cars
    if (car.status === 'Rented') {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        message: 'Cannot delete a car that is currently rented',
        carStatus: car.status
      });
    }

    // Store car data before deletion for activity log
    const carData = car.toJSON();

    // Delete associated images from filesystem
    if (car.images && car.images.length > 0) {
      deleteCarImages(car.images);
    }

    await car.destroy({ transaction });

    // Restore remaining cars quota
    const tenant = await Tenant.findByPk(tenantId, { transaction });
    if (tenant && tenant.remaining_cars !== null) {
      await tenant.increment('remaining_cars', { by: 1, transaction });
    }

    await transaction.commit();

    // Log activity
    await logDelete(req, 'Car', carData);

    // Notify owner and branch manager
    sendTargetedNotification(tenantId, {
      type: 'CAR_DELETED',
      title: 'Car Removed',
      message: `${carData.make} ${carData.model} (${carData.license_plate || 'N/A'}) has been removed.`,
      data: { carId: carData.id, branchId: parseInt(branchId) }
    }, { branchIds: parseInt(branchId), excludeUserId: req.user.id });

    res.status(200).json({
      success: true,
      message: 'Car deleted successfully'
    });
  } catch (error) {
    await transaction.rollback();
    next(error);
  }
};

/**
 * Add images to a car
 * POST /api/branches/:branchId/cars/:id/images
 * Body: { mainIndex?: number } - optional index of the uploaded image to set as main (0-based)
 */
const addCarImages = async (req, res, next) => {
  try {
    const { branchId, id } = req.params;
    const tenantId = req.tenantId;
    const { mainIndex } = req.body;

    // Find the car
    const car = await Car.findOne({
      where: {
        id: id,
        branch_id: branchId,
        tenant_id: tenantId
      }
    });

    if (!car) {
      // Delete uploaded files if car not found
      if (req.files && req.files.length > 0) {
        const uploadedPaths = req.files.map(file => getRelativePath(file.path));
        deleteCarImages(uploadedPaths);
      }
      return res.status(404).json({
        success: false,
        message: 'Car not found in this branch'
      });
    }

    // Check if files were uploaded
    if (!req.files || req.files.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No images uploaded. Please provide at least one image.'
      });
    }

    // Get existing images
    const existingImages = car.images || [];
    const hasMainImage = existingImages.some(img => img.isMain);

    // Create new image objects
    const newImages = req.files.map((file, index) => {
      const path = getRelativePath(file.path);
      // Set as main if: mainIndex matches, OR no existing main and this is first image
      const isMain = mainIndex !== undefined
        ? index === parseInt(mainIndex, 10)
        : (!hasMainImage && existingImages.length === 0 && index === 0);

      return { path, isMain };
    });

    // If a new main image is set, unset existing main
    const newMainSet = newImages.some(img => img.isMain);
    let updatedExisting = existingImages;
    if (newMainSet) {
      updatedExisting = existingImages.map(img => ({ ...img, isMain: false }));
    }

    const updatedImages = [...updatedExisting, ...newImages];

    // Update car with new images
    await car.update({ images: updatedImages });

    res.status(200).json({
      success: true,
      message: `${newImages.length} image(s) added successfully`,
      data: {
        addedImages: newImages,
        totalImages: updatedImages.length,
        images: updatedImages
      }
    });
  } catch (error) {
    // Clean up uploaded files on error
    if (req.files && req.files.length > 0) {
      const uploadedPaths = req.files.map(file => getRelativePath(file.path));
      deleteCarImages(uploadedPaths);
    }
    next(error);
  }
};

/**
 * Delete a specific image from a car
 * DELETE /api/branches/:branchId/cars/:id/images/:imageIndex
 */
const deleteCarImage = async (req, res, next) => {
  try {
    const { branchId, id, imageIndex } = req.params;
    const tenantId = req.tenantId;
    const index = parseInt(imageIndex, 10);

    // Find the car
    const car = await Car.findOne({
      where: {
        id: id,
        branch_id: branchId,
        tenant_id: tenantId
      }
    });

    if (!car) {
      return res.status(404).json({
        success: false,
        message: 'Car not found in this branch'
      });
    }

    const images = car.images || [];

    // Validate index
    if (isNaN(index) || index < 0 || index >= images.length) {
      return res.status(400).json({
        success: false,
        message: `Invalid image index. Must be between 0 and ${images.length - 1}`
      });
    }

    // Get the image to delete
    const imageToDelete = images[index];
    const wasMain = imageToDelete.isMain;

    // Remove from array
    let updatedImages = images.filter((_, i) => i !== index);

    // If deleted image was main and there are remaining images, set first one as main
    if (wasMain && updatedImages.length > 0) {
      updatedImages = updatedImages.map((img, i) => ({
        ...img,
        isMain: i === 0
      }));
    }

    // Delete file from filesystem
    deleteCarImages([imageToDelete]);

    // Update car
    await car.update({ images: updatedImages });

    res.status(200).json({
      success: true,
      message: 'Image deleted successfully',
      data: {
        deletedImage: imageToDelete,
        remainingImages: updatedImages.length,
        images: updatedImages
      }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Set a specific image as the main image
 * PUT /api/branches/:branchId/cars/:id/images/:imageIndex/main
 */
const setMainImage = async (req, res, next) => {
  try {
    const { branchId, id, imageIndex } = req.params;
    const tenantId = req.tenantId;
    const index = parseInt(imageIndex, 10);

    // Find the car
    const car = await Car.findOne({
      where: {
        id: id,
        branch_id: branchId,
        tenant_id: tenantId
      }
    });

    if (!car) {
      return res.status(404).json({
        success: false,
        message: 'Car not found in this branch'
      });
    }

    const images = car.images || [];

    // Validate index
    if (isNaN(index) || index < 0 || index >= images.length) {
      return res.status(400).json({
        success: false,
        message: `Invalid image index. Must be between 0 and ${images.length - 1}`
      });
    }

    // Update isMain for all images
    const updatedImages = images.map((img, i) => ({
      ...img,
      isMain: i === index
    }));

    // Update car
    await car.update({ images: updatedImages });

    res.status(200).json({
      success: true,
      message: 'Main image updated successfully',
      data: {
        mainImage: updatedImages[index],
        images: updatedImages
      }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Move a car from one branch to another
 * PUT /api/branches/:branchId/cars/:id/move
 * Body: { targetBranchId: number }
 */
const moveCarToBranch = async (req, res, next) => {
  const transaction = await sequelize.transaction();

  try {
    const { branchId, id } = req.params;
    const { targetBranchId } = req.body;
    const tenantId = req.tenantId;

    // Validate targetBranchId is provided
    if (!targetBranchId) {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        message: 'targetBranchId is required'
      });
    }

    // Prevent moving to the same branch
    if (parseInt(targetBranchId) === parseInt(branchId)) {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        message: 'Car is already in this branch'
      });
    }

    // Find the car in the source branch
    const car = await Car.findOne({
      where: {
        id: id,
        branch_id: branchId,
        tenant_id: tenantId
      },
      transaction
    });

    if (!car) {
      await transaction.rollback();
      return res.status(404).json({
        success: false,
        message: 'Car not found in this branch'
      });
    }

    // Block move if car is currently rented or reserved
    if (car.status === 'Rented') {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        message: 'Cannot move a car that is currently rented'
      });
    }

    if (car.status === 'Reserved') {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        message: 'Cannot move a car that has a confirmed reservation'
      });
    }

    // Validate target branch exists and belongs to the same tenant
    const targetBranch = await Branch.findOne({
      where: {
        id: targetBranchId,
        tenant_id: tenantId
      },
      transaction
    });

    if (!targetBranch) {
      await transaction.rollback();
      return res.status(404).json({
        success: false,
        message: 'Target branch not found'
      });
    }

    if (targetBranch.status !== 'active') {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        message: 'Cannot move a car to an inactive or temporarily closed branch'
      });
    }

    // Store before data for activity log
    const beforeData = car.toJSON();

    // Move the car
    await car.update({ branch_id: targetBranchId }, { transaction });

    await transaction.commit();

    // Fetch updated car with associations
    const movedCar = await Car.findByPk(car.id, {
      include: [
        {
          model: Branch,
          as: 'branch',
          attributes: ['id', 'name', 'code', 'city', 'address']
        }
      ]
    });

    // Log activity
    await logUpdate(req, 'Car', beforeData, movedCar.toJSON());

    // Notify owner and both branch managers (source and target)
    sendTargetedNotification(tenantId, {
      type: 'CAR_MOVED',
      title: 'Car Transferred',
      message: `${car.make} ${car.model} moved to ${targetBranch.name}.`,
      data: {
        carId: car.id,
        sourceBranchId: parseInt(branchId),
        targetBranchId: parseInt(targetBranchId),
        targetBranchName: targetBranch.name
      }
    }, { branchIds: [parseInt(branchId), parseInt(targetBranchId)], excludeUserId: req.user.id });

    res.status(200).json({
      success: true,
      message: `Car moved successfully to ${targetBranch.name}`,
      data: movedCar
    });
  } catch (error) {
    await transaction.rollback();
    next(error);
  }
};

/**
 * Bulk import cars from an Excel file
 * POST /api/branches/:branchId/cars/bulk
 * Body: multipart/form-data with 'file' field (Excel .xlsx/.xls)
 */
const bulkImportCars = async (req, res, next) => {
  const transaction = await sequelize.transaction();
  const filePath = req.file.path;

  try {
    const { branchId } = req.params;
    const tenantId = req.tenantId;
    const branch = req.branch;

    // Check branch status
    if (branch.status !== 'active') {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        message: 'Cannot add cars to an inactive or temporarily closed branch'
      });
    }

    // Parse Excel file
    const workbook = XLSX.readFile(filePath);
    const sheetName = workbook.SheetNames[0];
    if (!sheetName) {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        message: 'Excel file contains no sheets'
      });
    }

    const rows = XLSX.utils.sheet_to_json(workbook.Sheets[sheetName]);

    if (rows.length === 0) {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        message: 'Excel file contains no data rows'
      });
    }

    // Check tenant car quota
    const tenant = await Tenant.findByPk(tenantId, { transaction });
    if (tenant && tenant.remaining_cars !== null && tenant.remaining_cars < rows.length) {
      await transaction.rollback();
      return res.status(403).json({
        success: false,
        message: `Car limit exceeded. You can add ${tenant.remaining_cars} more car(s) but the file contains ${rows.length} rows.`,
        code: 'CAR_LIMIT_REACHED'
      });
    }

    // Fetch existing license plates and VINs for duplicate checking
    const existingCars = await Car.findAll({
      where: { tenant_id: tenantId },
      attributes: ['license_plate', 'vin'],
      raw: true,
      transaction
    });
    const existingPlates = new Set(existingCars.map(c => c.license_plate).filter(Boolean));
    const existingVins = new Set(existingCars.map(c => c.vin).filter(Boolean));

    const errors = [];
    const validCars = [];
    const seenPlates = new Set();
    const seenVins = new Set();

    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      const rowNum = i + 2; // Excel row number (1-based header + 1-based data)
      const rowErrors = [];

      const make = row.make || row.Make;
      const model = row.model || row.Model;
      const year = row.year || row.Year;

      if (!make) rowErrors.push('make is required');
      if (!model) rowErrors.push('model is required');
      if (!year) rowErrors.push('year is required');

      const licensePlate = row.license_plate || row['License Plate'] || row.license_Plate || null;
      const vin = row.vin || row.VIN || row.Vin || null;

      if (licensePlate) {
        if (existingPlates.has(licensePlate) || seenPlates.has(licensePlate)) {
          rowErrors.push(`duplicate license plate: ${licensePlate}`);
        } else {
          seenPlates.add(licensePlate);
        }
      }

      if (vin) {
        if (existingVins.has(vin) || seenVins.has(vin)) {
          rowErrors.push(`duplicate VIN: ${vin}`);
        } else {
          seenVins.add(vin);
        }
      }

      if (rowErrors.length > 0) {
        errors.push({ row: rowNum, errors: rowErrors });
        continue;
      }

      validCars.push({
        tenant_id: tenantId,
        branch_id: branchId,
        make,
        model,
        year,
        trim: row.trim || row.Trim || null,
        license_plate: licensePlate,
        vin,
        category: row.category || row.Category || null,
        color: row.color || row.Color || null,
        fuel_type: row.fuel_type || row['Fuel Type'] || row.fuel_Type || null,
        transmission: row.transmission || row.Transmission || null,
        current_mileage: row.current_mileage || row['Current Mileage'] || row.current_Mileage || 0,
        status: row.status || row.Status || 'Available',
        description: row.description || row.Description || null,
        daily_rate: row.daily_rate || row['Daily Rate'] || row.daily_Rate || null,
        weekly_rate: row.weekly_rate || row['Weekly Rate'] || row.weekly_Rate || null,
        monthly_rate: row.monthly_rate || row['Monthly Rate'] || row.monthly_Rate || null,
        allowed_duration: row.allowed_duration || row['Allowed Duration'] || row.allowed_Duration || null,
        grace_period: row.grace_period || row['Grace Period'] || row.grace_Period || null,
        overtime_rule_type: row.overtime_rule_type || row['Overtime Rule Type'] || null,
        overtime_rule_price_per_unit: row.overtime_rule_price_per_unit || row['Overtime Rule Price Per Unit'] || null
      });
    }

    if (validCars.length === 0) {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        message: 'No valid cars found in the file',
        errors
      });
    }

    // Bulk create valid cars
    const createdCars = await Car.bulkCreate(validCars, { transaction });

    // Decrement remaining cars quota
    if (tenant && tenant.remaining_cars !== null) {
      await tenant.decrement('remaining_cars', { by: createdCars.length, transaction });
    }

    await transaction.commit();

    // Log activity for each created car
    for (const car of createdCars) {
      await logCreate(req, 'Car', car.toJSON());
    }

    // Notify owner and branch manager
    sendTargetedNotification(tenantId, {
      type: 'CAR_BULK_IMPORTED',
      title: 'Cars Imported',
      message: `${createdCars.length} car(s) imported to ${branch.name}.`,
      data: { branchId: parseInt(branchId), branchName: branch.name, count: createdCars.length }
    }, { branchIds: parseInt(branchId), excludeUserId: req.user.id });

    res.status(201).json({
      success: true,
      message: `${createdCars.length} car(s) imported successfully`,
      data: {
        totalRows: rows.length,
        imported: createdCars.length,
        failed: errors.length,
        errors: errors.length > 0 ? errors : undefined
      }
    });
  } catch (error) {
    await transaction.rollback();
    next(error);
  } finally {
    // Clean up uploaded file
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
  }
};

module.exports = {
  getAllCars,
  getCarsByBranch,
  getCarById,
  createCar,
  updateCar,
  deleteCar,
  addCarImages,
  deleteCarImage,
  setMainImage,
  moveCarToBranch,
  bulkImportCars
};
