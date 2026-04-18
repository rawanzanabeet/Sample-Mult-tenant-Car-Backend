const multer = require('multer');
const { uploadToBlob, deleteBlob } = require('../utils/azureBlobService');

// Use memory storage since we'll upload to Azure Blob Storage
const storage = multer.memoryStorage();

// File filter to accept images and videos
const fileFilter = (req, file, cb) => {
  const allowedImageTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp'];
  const allowedVideoTypes = ['video/mp4', 'video/mpeg', 'video/quicktime', 'video/x-msvideo', 'video/webm'];
  const allowedMimeTypes = [...allowedImageTypes, ...allowedVideoTypes];

  if (allowedMimeTypes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error('Invalid file type. Only images (JPEG, PNG, GIF, WebP) and videos (MP4, MPEG, MOV, AVI, WebM) are allowed.'), false);
  }
};

// Create multer upload instance
const upload = multer({
  storage: storage,
  fileFilter: fileFilter,
  limits: {
    fileSize: 100 * 1024 * 1024, // 100MB max file size (for videos)
    files: 20 // Maximum 20 files per upload (photos + videos combined)
  }
});

// Define fields for photos and videos
const uploadFields = upload.fields([
  { name: 'photos', maxCount: 10 },
  { name: 'videos', maxCount: 10 }
]);

// Error handling wrapper
const handleAccidentMediaUpload = (req, res, next) => {
  uploadFields(req, res, function (err) {
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return res.status(400).json({
          success: false,
          message: 'File size is too large. Maximum size is 100MB per file.'
        });
      }
      if (err.code === 'LIMIT_FILE_COUNT') {
        return res.status(400).json({
          success: false,
          message: 'Too many files. Maximum 10 photos and 10 videos allowed.'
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
    next();
  });
};

/**
 * Upload accident media files to Azure Blob Storage
 * @param {Object} files - The files object from multer (req.files)
 * @param {string} tenantId - The tenant ID for organizing files
 * @param {number} accidentId - The accident ID for organizing files
 * @returns {Object} Object containing arrays of photo and video URLs
 */
const uploadAccidentMediaToBlob = async (files, tenantId, accidentId) => {
  const photoUrls = [];
  const videoUrls = [];
  const containerName = 'accident-media';

  // Upload photos
  if (files.photos && files.photos.length > 0) {
    for (const file of files.photos) {
      const blobName = `${tenantId}/${accidentId}/photos/${Date.now()}-${file.originalname}`;
      const url = await uploadToBlob(containerName, blobName, file.buffer, file.mimetype);
      photoUrls.push(url);
    }
  }

  // Upload videos
  if (files.videos && files.videos.length > 0) {
    for (const file of files.videos) {
      const blobName = `${tenantId}/${accidentId}/videos/${Date.now()}-${file.originalname}`;
      const url = await uploadToBlob(containerName, blobName, file.buffer, file.mimetype);
      videoUrls.push(url);
    }
  }

  return { photoUrls, videoUrls };
};

/**
 * Delete accident media files from Azure Blob Storage
 * @param {Array} photoUrls - Array of photo URLs to delete
 * @param {Array} videoUrls - Array of video URLs to delete
 */
const deleteAccidentMedia = async (photoUrls = [], videoUrls = []) => {
  const containerName = 'accident-media';

  for (const url of photoUrls) {
    try {
      // Extract blob name from URL
      const urlParts = new URL(url);
      const blobName = urlParts.pathname.split(`/${containerName}/`)[1];
      if (blobName) {
        await deleteBlob(containerName, blobName);
      }
    } catch (error) {
      console.error(`Failed to delete photo: ${url}`, error.message);
    }
  }

  for (const url of videoUrls) {
    try {
      const urlParts = new URL(url);
      const blobName = urlParts.pathname.split(`/${containerName}/`)[1];
      if (blobName) {
        await deleteBlob(containerName, blobName);
      }
    } catch (error) {
      console.error(`Failed to delete video: ${url}`, error.message);
    }
  }
};

module.exports = {
  handleAccidentMediaUpload,
  uploadAccidentMediaToBlob,
  deleteAccidentMedia
};
