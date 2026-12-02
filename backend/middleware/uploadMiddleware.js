/**
 * MediWise Healthcare Platform
 * Secure File Upload Middleware (Multer)
 * Module: Phase 6
 *
 * Security Requirements:
 * - Stores files in private directory (outside web root).
 * - Enforces 10MB maximum file size limit.
 * - Restricts file formats to PDF and laboratory image scans (PNG, JPEG, WebP).
 * - Generates unique non-guessable storage filenames.
 */

const multer = require('multer');
const path = require('path');
const fs = require('fs');

const uploadDir = path.resolve(__dirname, '../uploads/reports');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

// Storage engine configuration
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, uploadDir);
  },
  filename: function (req, file, cb) {
    const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1E9)}`;
    const sanitizedExt = path.extname(file.originalname).toLowerCase();
    cb(null, `medreport-${uniqueSuffix}${sanitizedExt}`);
  }
});

// Allowed file types: PDFs, image scans, and plain/markdown lab text files
const ALLOWED_MIME_TYPES = [
  'application/pdf',
  'image/jpeg',
  'image/pjpeg',
  'image/jpg',
  'image/png',
  'image/x-png',
  'image/webp',
  'text/plain',
  'text/markdown',
  'text/x-markdown',
  'text/csv'
];

const ALLOWED_EXTENSIONS = ['.pdf', '.jpg', '.jpeg', '.png', '.webp', '.txt', '.md', '.csv'];

function fileFilter(req, file, cb) {
  const mime = (file.mimetype || '').toLowerCase();
  const ext = path.extname(file.originalname || '').toLowerCase();

  // Accept if extension is allowed AND (mime is in whitelist OR browser sent generic octet-stream for valid document)
  const isValidExt = ALLOWED_EXTENSIONS.includes(ext);
  const isValidMime = ALLOWED_MIME_TYPES.includes(mime) || mime === 'application/octet-stream';

  if (isValidExt && isValidMime) {
    cb(null, true);
  } else {
    cb(new Error('Invalid file type. Supported formats: PDF, JPG, JPEG, PNG, WebP, TXT, and MD.'), false);
  }
}

// 10 MB file size limit
const upload = multer({
  storage,
  limits: {
    fileSize: 10 * 1024 * 1024
  },
  fileFilter
});

/**
 * Express middleware wrapper to capture Multer upload errors gracefully
 */
function handleUpload(req, res, next) {
  const uploadSingle = upload.single('report');

  uploadSingle(req, res, function (err) {
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return res.status(400).json({
          success: false,
          message: 'File size exceeds maximum allowed limit of 10 MB.'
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
}

module.exports = {
  upload,
  handleUpload,
  uploadDir
};
