const multer = require('multer');
const path = require('path');
const fs = require('fs');

// Base upload directory for car images
const baseUploadDir = path.join(__dirname, '../../assets/cars');

// Ensure base directory exists
if (!fs.existsSync(baseUploadDir)) {
  fs.mkdirSync(baseUploadDir, { recursive: true });
}

// Configure storage
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    // Create tenant-specific directory
    const tenantDir = path.join(baseUploadDir, req.tenantId);
    if (!fs.existsSync(tenantDir)) {
      fs.mkdirSync(tenantDir, { recursive: true });
    }
    cb(null, tenantDir);
  },
  filename: function (req, file, cb) {
    // Generate unique filename using timestamp and original extension
    const ext = path.extname(file.originalname);
    const filename = `car-${Date.now()}-${Math.round(Math.random() * 1E9)}${ext}`;
    cb(null, filename);
  }
});

// File filter to accept only images
const fileFilter = (req, file, cb) => {
  const allowedMimeTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp'];

  if (allowedMimeTypes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error('Invalid file type. Only JPEG, PNG, GIF, and WebP images are allowed.'), false);
  }
};

// Create multer upload instance for multiple files
const upload = multer({
  storage: storage,
  fileFilter: fileFilter,
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB max file size per image
    files: 10 // Maximum 10 images per upload
  }
});

// Middleware to handle multiple car image uploads
const uploadCarImages = upload.array('images', 10);

// Error handling wrapper
const handleCarImagesUpload = (req, res, next) => {
  uploadCarImages(req, res, function (err) {
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return res.status(400).json({
          success: false,
          message: 'File size is too large. Maximum size is 5MB per image.'
        });
      }
      if (err.code === 'LIMIT_FILE_COUNT') {
        return res.status(400).json({
          success: false,
          message: 'Too many files. Maximum 10 images allowed.'
        });
      }
      return res.status(400).json({
        success: false,
        message: `Upload error: ${err.message}`
      });
    } else if (err) {
      return res.status(400).json({
        success: false,
        message: err.message
      });
    }

    // Files are optional for car creation, so we don't require them
    next();
  });
};

// Helper function to get relative path for storing in database
const getRelativePath = (absolutePath) => {
  const assetsIndex = absolutePath.indexOf('assets');
  if (assetsIndex !== -1) {
    return absolutePath.substring(assetsIndex).replace(/\\/g, '/');
  }
  return absolutePath.replace(/\\/g, '/');
};

// Helper function to delete car images
// Handles both string paths and object paths { path, isMain }
const deleteCarImages = (images) => {
  if (!images || !Array.isArray(images)) return;

  images.forEach(image => {
    // Handle both string and object format
    const imagePath = typeof image === 'string' ? image : image.path;
    if (!imagePath) return;

    const absolutePath = path.join(__dirname, '../../', imagePath);
    if (fs.existsSync(absolutePath)) {
      fs.unlinkSync(absolutePath);
    }
  });
};

module.exports = {
  handleCarImagesUpload,
  getRelativePath,
  deleteCarImages
};
