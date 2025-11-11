const Image = require('../models/Image');
const cloudinary = require('../config/cloudinary');
const path = require('path');

// Note: replaced the old `datauri` dependency with a small helper that
// builds a base64 data URI from the uploaded buffer. This avoids the
// external dependency and the runtime "DataUri is not a constructor" issue.

// Upload single image
const uploadImage = async (req, res) => {
  try {
    console.log('Upload started...');
    console.log('File received:', req.file);

    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }

    // Build a base64 data URI from the buffer for Cloudinary upload
    const mimeType = req.file.mimetype || 'application/octet-stream';
    const base64 = req.file.buffer.toString('base64');
    const dataUri = `data:${mimeType};base64,${base64}`;
    console.log('Data URI created, length:', dataUri.length);

    // Upload to Cloudinary
    console.log('Uploading to Cloudinary...');
    const result = await cloudinary.uploader.upload(dataUri, {
      folder: 'image-uploads',
      allowed_formats: ['jpg', 'jpeg', 'png', 'gif', 'webp'],
      transformation: [
        { width: 1000, height: 1000, crop: 'limit' }
      ]
    });

    console.log('Cloudinary upload result:', result);

    // Check if Cloudinary returned all required fields
    if (!result.public_id || !result.secure_url || !result.format) {
      throw new Error('Cloudinary response missing required fields');
    }

    // Create image record in database
    const image = new Image({
      filename: result.public_id,
      originalName: req.file.originalname,
      url: result.secure_url,
      public_id: result.public_id,
      format: result.format,
      size: result.bytes,
    });

    await image.save();
    console.log('Image saved to database');

    res.status(201).json({
      message: 'Image uploaded successfully',
      image: {
        id: image._id,
        filename: image.filename,
        originalName: image.originalName,
        url: image.url,
        size: image.size,
        uploadedAt: image.uploadedAt,
      },
    });
  } catch (error) {
    console.error('Upload error details:', error);
    
    // More specific error messages
    if (error.message.includes('File size too large')) {
      return res.status(400).json({ error: 'File size too large' });
    }
    if (error.message.includes('Invalid image file')) {
      return res.status(400).json({ error: 'Invalid image file' });
    }
    if (error.message.includes('Cloudinary response')) {
      return res.status(500).json({ error: 'Cloudinary upload failed' });
    }

    res.status(500).json({ error: 'Failed to upload image: ' + error.message });
  }
};

// Upload multiple images
const uploadMultipleImages = async (req, res) => {
  try {
    if (!req.files || req.files.length === 0) {
      return res.status(400).json({ error: 'No files uploaded' });
    }

    const images = [];

    for (const file of req.files) {
      try {
        const mimeType = file.mimetype || 'application/octet-stream';
        const base64 = file.buffer.toString('base64');
        const dataUriFile = `data:${mimeType};base64,${base64}`;

        if (!dataUriFile) {
          console.error('Failed to build data URI for file:', file.originalname);
          continue; // Skip this file and continue with others
        }

        const result = await cloudinary.uploader.upload(dataUriFile, {
          folder: 'image-uploads',
          allowed_formats: ['jpg', 'jpeg', 'png', 'gif', 'webp'],
          transformation: [
            { width: 1000, height: 1000, crop: 'limit' }
          ]
        });

        const image = new Image({
          filename: result.public_id,
          originalName: file.originalname,
          url: result.secure_url,
          public_id: result.public_id,
          format: result.format,
          size: result.bytes,
        });

        await image.save();
        images.push(image);
      } catch (fileError) {
        console.error(`Error uploading file ${file.originalname}:`, fileError);
        // Continue with next file even if one fails
      }
    }

    if (images.length === 0) {
      return res.status(500).json({ error: 'All files failed to upload' });
    }

    res.status(201).json({
      message: `${images.length} images uploaded successfully`,
      images: images.map(img => ({
        id: img._id,
        filename: img.filename,
        originalName: img.originalName,
        url: img.url,
        size: img.size,
        uploadedAt: img.uploadedAt,
      })),
    });
  } catch (error) {
    console.error('Multiple upload error:', error);
    res.status(500).json({ error: 'Failed to upload images: ' + error.message });
  }
};

// Get all images
const getAllImages = async (req, res) => {
  try {
    const images = await Image.find().sort({ uploadedAt: -1 });
    res.json(images);
  } catch (error) {
    console.error('Get images error:', error);
    res.status(500).json({ error: 'Failed to fetch images' });
  }
};

// Get single image
const getImage = async (req, res) => {
  try {
    const image = await Image.findById(req.params.id);
    if (!image) {
      return res.status(404).json({ error: 'Image not found' });
    }
    res.json(image);
  } catch (error) {
    console.error('Get image error:', error);
    res.status(500).json({ error: 'Failed to fetch image' });
  }
};

// Delete image
const deleteImage = async (req, res) => {
  try {
    const image = await Image.findById(req.params.id);
    if (!image) {
      return res.status(404).json({ error: 'Image not found' });
    }

    // Delete from Cloudinary
    await cloudinary.uploader.destroy(image.public_id);

    // Delete from database
    await Image.findByIdAndDelete(req.params.id);

    res.json({ message: 'Image deleted successfully' });
  } catch (error) {
    console.error('Delete image error:', error);
    res.status(500).json({ error: 'Failed to delete image' });
  }
};

module.exports = {
  uploadImage,
  uploadMultipleImages,
  getAllImages,
  getImage,
  deleteImage,
};