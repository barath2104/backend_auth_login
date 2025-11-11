const express = require('express');
const router = express.Router();
const upload = require('../middleware/upload');
const {
  uploadImage,
  uploadMultipleImages,
  getAllImages,
  getImage,
  deleteImage,
} = require('../controllers/uploadController');

// Upload single image
router.post('/upload', upload.single('image'), uploadImage);

// Upload multiple images
router.post('/upload/multiple', upload.array('images', 10), uploadMultipleImages);

// Get all images
router.get('/images', getAllImages);

// Get single image
router.get('/images/:id', getImage);

// Delete image
router.delete('/images/:id', deleteImage);

module.exports = router;