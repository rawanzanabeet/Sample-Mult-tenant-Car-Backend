const express = require('express');
const router = express.Router();
const {
  register,
  login,
  getProfile,
  updateProfile,
  changePassword,
  setupPassword
} = require('../controllers/auth.controller');
const {
  googleAuth,
  googleAuthBusiness
} = require('../controllers/google-auth.controller');
const authMiddleware = require('../middleware/auth');

// Public routes
router.post('/register', register);
router.post('/login', login);

// Google OAuth routes
router.post('/google', googleAuth);
router.post('/google/business', googleAuthBusiness);

// Protected routes (require authentication)
router.get('/profile', authMiddleware, getProfile);
router.put('/profile', authMiddleware, updateProfile);
router.put('/change-password', authMiddleware, changePassword);
router.put('/setup-password', authMiddleware, setupPassword);

module.exports = router;
