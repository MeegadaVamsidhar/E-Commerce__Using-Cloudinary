const asyncHandler = require('express-async-handler');
const cloudinary = require('../config/cloudinary');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const {
  isMediaReferenced,
  deleteUnreferencedMedia,
} = require('../utils/cloudinaryMedia');

const UPLOADS_DIRECTORY = path.join(__dirname, '../uploads');
const IMAGE_MAX_SIZE = 10 * 1024 * 1024;
const VIDEO_MAX_SIZE = 100 * 1024 * 1024;

function ensureUploadsDirectoryExists() {
  if (!fs.existsSync(UPLOADS_DIRECTORY)) {
    fs.mkdirSync(UPLOADS_DIRECTORY, { recursive: true });
  }
}

const diskStorage = multer.diskStorage({
  destination: (request, file, callback) => {
    ensureUploadsDirectoryExists();
    callback(null, UPLOADS_DIRECTORY);
  },
  filename: (request, file, callback) => {
    callback(
      null,
      `${Date.now()}-${crypto.randomUUID()}${path.extname(file.originalname).toLowerCase()}`,
    );
  },
});

const IMAGE_TYPES = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
};
const VIDEO_EXTENSIONS = new Set(['.mp4', '.mov', '.avi', '.webm', '.mkv']);

function createFileFilter(allowedTypes, errorMessage) {
  return (request, file, callback) => {
    const extension = path.extname(file.originalname).toLowerCase();
    const mimeTypeMatches = allowedTypes[extension] === file.mimetype;

    if (mimeTypeMatches) {
      callback(null, true);
    } else {
      callback(new Error(errorMessage), false);
    }
  };
}

const imageFileFilter = createFileFilter(
  IMAGE_TYPES,
  'Only image files (JPEG, JPG, PNG, WebP, GIF) are allowed',
);

const videoFileFilter = (request, file, callback) => {
  const extensionMatches = VIDEO_EXTENSIONS.has(
    path.extname(file.originalname).toLowerCase(),
  );
  const mimeTypeMatches = file.mimetype.startsWith('video/');

  if (extensionMatches && mimeTypeMatches) {
    callback(null, true);
  } else {
    callback(
      new Error('Only video files (MP4, MOV, AVI, WebM, MKV) are allowed'),
      false,
    );
  }
};

const uploadImage = multer({
  storage: diskStorage,
  limits: { fileSize: IMAGE_MAX_SIZE },
  fileFilter: imageFileFilter,
});

const uploadVideo = multer({
  storage: diskStorage,
  limits: { fileSize: VIDEO_MAX_SIZE },
  fileFilter: videoFileFilter,
});

function uploadToCloudinary(filePath, options = {}) {
  return new Promise((resolve, reject) => {
    cloudinary.uploader.upload(filePath, options, (error, result) => {
      if (error) reject(error);
      else resolve(result);
    });
  });
}

function uploadToCloudinaryVideo(filePath, options = {}) {
  return new Promise((resolve, reject) => {
    cloudinary.uploader.upload(
      filePath,
      { ...options, resource_type: 'video' },
      (error, result) => {
        if (error) reject(error);
        else resolve(result);
      },
    );
  });
}

function deleteLocalFile(filePath) {
  try {
    fs.unlinkSync(filePath);
  } catch (error) {
    console.error('Failed to clean up temporary file:', error.message);
  }
}

async function uploadLocalFile(file, upload) {
  try {
    return await upload(file.path);
  } finally {
    deleteLocalFile(file.path);
  }
}

const PRODUCT_IMAGE_OPTIONS = {
  folder: 'ecommerce/products',
  width: 800,
  crop: 'scale',
  quality: 'auto',
  fetch_format: 'auto',
};

const AVATAR_UPLOAD_OPTIONS = {
  folder: 'ecommerce/avatars',
  width: 200,
  height: 200,
  crop: 'fill',
  gravity: 'face',
  quality: 'auto',
};

const VIDEO_UPLOAD_OPTIONS = {
  folder: 'ecommerce/videos',
  resource_type: 'video',
};

const PRODUCT_MEDIA_PREFIX = 'ecommerce/products/';
const PRODUCT_MEDIA_PAGE_SIZE = 30;

const listProductMedia = asyncHandler(async (request, response) => {
  const options = {
    resource_type: 'image',
    type: 'upload',
    prefix: PRODUCT_MEDIA_PREFIX,
    max_results: PRODUCT_MEDIA_PAGE_SIZE,
  };

  if (typeof request.query.nextCursor === 'string') {
    options.next_cursor = request.query.nextCursor;
  }

  const result = await cloudinary.api.resources(options);
  response.json({
    assets: result.resources.map((resource) => ({
      public_id: resource.public_id,
      url: resource.secure_url,
    })),
    nextCursor: result.next_cursor || null,
  });
});

const uploadSingleImage = asyncHandler(async (request, response) => {
  if (!request.file) {
    response.status(400);
    throw new Error('No image file was provided for upload');
  }

  const result = await uploadLocalFile(request.file, (filePath) =>
    uploadToCloudinary(filePath, PRODUCT_IMAGE_OPTIONS),
  );

  response.json({
    success: true,
    public_id: result.public_id,
    url: result.secure_url,
  });
});

const uploadMultipleImages = asyncHandler(async (request, response) => {
  if (!request.files || request.files.length === 0) {
    response.status(400);
    throw new Error('No image files were provided for upload');
  }

  const uploadedFiles = [];
  try {
    for (const file of request.files) {
      const result = await uploadLocalFile(file, (filePath) =>
        uploadToCloudinary(filePath, PRODUCT_IMAGE_OPTIONS),
      );
      uploadedFiles.push({
        public_id: result.public_id,
        url: result.secure_url,
      });
    }
  } catch (error) {
    await deleteUnreferencedMedia(
      uploadedFiles.map((file) => ({
        publicId: file.public_id,
        resourceType: 'image',
      })),
    );
    throw error;
  } finally {
    request.files.forEach((file) => deleteLocalFile(file.path));
  }

  response.json({ success: true, images: uploadedFiles });
});

const uploadVideoFile = asyncHandler(async (request, response) => {
  if (!request.file) {
    response.status(400);
    throw new Error('No video file was provided for upload');
  }

  const result = await uploadLocalFile(request.file, (filePath) =>
    uploadToCloudinaryVideo(filePath, VIDEO_UPLOAD_OPTIONS),
  );

  const videoThumbnailUrl = cloudinary.url(result.public_id, {
    resource_type: 'video',
    transformation: [{ width: 400, crop: 'scale' }],
    format: 'jpg',
  });

  response.json({
    success: true,
    public_id: result.public_id,
    url: result.secure_url,
    duration: result.duration,
    format: result.format,
    thumbnail: videoThumbnailUrl,
  });
});

const uploadAvatar = asyncHandler(async (request, response) => {
  if (!request.file) {
    response.status(400);
    throw new Error('No avatar file was provided for upload');
  }

  const result = await uploadLocalFile(request.file, (filePath) =>
    uploadToCloudinary(filePath, AVATAR_UPLOAD_OPTIONS),
  );

  const User = require('../models/User');
  const currentUser = await User.findById(request.user._id);
  if (!currentUser) {
    await deleteUnreferencedMedia([
      { publicId: result.public_id, resourceType: 'image' },
    ]);
    response.status(404);
    throw new Error('User account not found.');
  }
  const previousAvatar = currentUser.avatar?.public_id;
  currentUser.avatar = { public_id: result.public_id, url: result.secure_url };
  try {
    await currentUser.save();
  } catch (error) {
    await deleteUnreferencedMedia([
      { publicId: result.public_id, resourceType: 'image' },
    ]);
    throw error;
  }
  if (previousAvatar) {
    await deleteUnreferencedMedia([
      { publicId: previousAvatar, resourceType: 'image' },
    ]);
  }

  response.json({ success: true, avatar: currentUser.avatar });
});

const deleteFile = asyncHandler(async (request, response) => {
  const { public_id } = request.params;
  const resourceType = request.query.resource_type || 'image';
  if (!['image', 'video'].includes(resourceType)) {
    response.status(400);
    throw new Error('Unsupported Cloudinary resource type.');
  }
  if (await isMediaReferenced(public_id)) {
    response.status(409);
    throw new Error(
      'This media is still used by a product, category, or account.',
    );
  }

  const deletionResult = await cloudinary.uploader.destroy(public_id, {
    resource_type: resourceType,
  });

  if (deletionResult.result === 'not found') {
    response.status(404);
    throw new Error('The requested file was not found on Cloudinary');
  }
  if (deletionResult.result !== 'ok') {
    response.status(502);
    throw new Error('Cloudinary could not delete the requested file.');
  }

  response.json({ success: true, message: 'File deleted successfully' });
});

module.exports = {
  uploadImage,
  uploadVideo,
  listProductMedia,
  uploadSingleImage,
  uploadMultipleImages,
  uploadVideoFile,
  uploadAvatar,
  deleteFile,
};
