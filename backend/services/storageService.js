/**
 * MediWise Healthcare Platform
 * Private Medical Document Storage Service (Vercel Blob Primary + Local Dev Fallback)
 * Module: Phase 9
 *
 * Security Rules:
 * - Stores uploaded medical reports in Vercel Blob with `access: 'private'` (never public URLs).
 * - Validates file extension, MIME type, size (max 10 MB), and binary magic bytes.
 * - Authenticated downloads stream through backend ownership checks.
 * - No dependence on ephemeral serverless local disk in production.
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ALLOWED_EXTENSIONS = ['.pdf', '.jpg', '.jpeg', '.png', '.webp', '.txt', '.md', '.csv'];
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
  'text/csv',
];
const MAX_FILE_SIZE_BYTES = parseInt(process.env.MAX_FILE_SIZE_BYTES || String(10 * 1024 * 1024), 10);

function getBlobToken() {
  const token = (process.env.BLOB_READ_WRITE_TOKEN || '').trim();
  if (token && !token.includes('your_') && token.length > 10) {
    return token;
  }
  return null;
}

function isBlobConfigured() {
  return Boolean(getBlobToken());
}

function validateMagicBytes(buffer, ext) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 4) {
    return ['.txt', '.md', '.csv'].includes(ext) && Buffer.isBuffer(buffer) && buffer.length > 0;
  }
  if (ext === '.pdf') {
    return buffer.toString('ascii', 0, 4) === '%PDF';
  }
  if (ext === '.png') {
    return buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47;
  }
  if (ext === '.jpg' || ext === '.jpeg') {
    return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }
  if (ext === '.webp') {
    return (
      buffer.length >= 12 &&
      buffer.toString('ascii', 0, 4) === 'RIFF' &&
      buffer.toString('ascii', 8, 12) === 'WEBP'
    );
  }
  return true;
}

function validateUploadInput({ originalName, mimeType, sizeBytes, buffer }) {
  const ext = path.extname(originalName || '').toLowerCase();
  const mime = (mimeType || '').toLowerCase();

  if (!ALLOWED_EXTENSIONS.includes(ext)) {
    throw new Error('Invalid file type. Supported formats: PDF, JPG, JPEG, PNG, WebP, TXT, and MD.');
  }

  const isValidMime = ALLOWED_MIME_TYPES.includes(mime) || mime === 'application/octet-stream' || mime === '';
  if (!isValidMime) {
    throw new Error('Unsupported file MIME type. Supported formats: PDF, JPG, JPEG, PNG, WebP, TXT, and MD.');
  }

  if (!sizeBytes || sizeBytes <= 0) {
    throw new Error('Uploaded file is empty.');
  }

  if (sizeBytes > MAX_FILE_SIZE_BYTES) {
    throw new Error('File size exceeds maximum allowed limit of 10 MB.');
  }

  if (buffer && !validateMagicBytes(buffer, ext)) {
    throw new Error('The uploaded file appears corrupted or does not match a valid PDF/image format.');
  }

  return { ext, mime: mime || 'application/octet-stream' };
}

async function uploadPrivateFile({ userId, originalName, mimeType, buffer }) {
  const { ext, mime } = validateUploadInput({
    originalName,
    mimeType,
    sizeBytes: buffer.length,
    buffer,
  });

  const safeExt = ext || '.bin';
  const randId = crypto.randomBytes(12).toString('hex');
  const blobPathname = `reports/user-${userId}/${Date.now()}-${randId}${safeExt}`;

  if (isBlobConfigured()) {
    const { put } = require('@vercel/blob');
    const blob = await put(blobPathname, buffer, {
      access: 'private',
      contentType: mime,
      addRandomSuffix: true,
      token: getBlobToken(),
    });
    return {
      storageProvider: 'vercel_blob',
      storagePath: blob.pathname || blob.url,
    };
  }

  if (process.env.VERCEL === '1') {
    throw new Error(
      'Private file storage (Vercel Blob) is not connected. Add BLOB_READ_WRITE_TOKEN in Vercel Project Settings -> Storage.'
    );
  }

  // Local non-serverless development fallback only
  const localDir = path.resolve(__dirname, '../uploads/reports');
  if (!fs.existsSync(localDir)) {
    fs.mkdirSync(localDir, { recursive: true });
  }
  const localFile = path.join(localDir, `medreport-${Date.now()}-${randId}${safeExt}`);
  fs.writeFileSync(localFile, buffer);

  return {
    storageProvider: 'local_disk',
    storagePath: localFile,
  };
}

async function getPrivateFileBuffer(storagePath, storageProvider = null) {
  const isBlob =
    storageProvider === 'vercel_blob' ||
    String(storagePath || '').startsWith('https://') ||
    (isBlobConfigured() && !path.isAbsolute(String(storagePath || '')));

  if (isBlob) {
    const token = getBlobToken();
    if (!token) {
      throw new Error('Vercel Blob token missing (BLOB_READ_WRITE_TOKEN) while retrieving stored report.');
    }
    const { get } = require('@vercel/blob');
    const result = await get(storagePath, {
      access: 'private',
      token,
    });
    if (!result || result.statusCode !== 200 || !result.stream) {
      return null;
    }
    const arrayBuffer = await new Response(result.stream).arrayBuffer();
    return {
      buffer: Buffer.from(arrayBuffer),
      contentType: result.blob?.contentType || 'application/octet-stream',
    };
  }

  if (!storagePath || !fs.existsSync(storagePath)) {
    return null;
  }

  return {
    buffer: fs.readFileSync(storagePath),
    contentType: 'application/octet-stream',
  };
}

async function deletePrivateFile(storagePath, storageProvider = null) {
  if (!storagePath) return;

  const isBlob =
    storageProvider === 'vercel_blob' ||
    String(storagePath).startsWith('https://') ||
    (isBlobConfigured() && !path.isAbsolute(String(storagePath)));

  if (isBlob) {
    const token = getBlobToken();
    if (!token) return;
    try {
      const { del } = require('@vercel/blob');
      await del(storagePath, { token });
    } catch (err) {
      console.warn(`Could not delete Vercel Blob object ${storagePath}:`, err.message);
    }
    return;
  }

  if (fs.existsSync(storagePath)) {
    try {
      fs.unlinkSync(storagePath);
    } catch (err) {
      console.warn(`Could not unlink local file ${storagePath}:`, err.message);
    }
  }
}

module.exports = {
  ALLOWED_EXTENSIONS,
  ALLOWED_MIME_TYPES,
  MAX_FILE_SIZE_BYTES,
  isBlobConfigured,
  validateMagicBytes,
  validateUploadInput,
  uploadPrivateFile,
  getPrivateFileBuffer,
  deletePrivateFile,
};
