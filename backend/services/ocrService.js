/**
 * MediWise Healthcare Platform
 * Optical Character Recognition (OCR) & Document Text Extraction Service
 * Module: Phase 6
 *
 * Capabilities:
 * - Direct text extraction from digital laboratory PDF reports.
 * - OCR extraction for scanned images (PNG, JPEG, WebP) using Tesseract.js.
 * - Cleans and normalizes extracted clinical text for downstream Gemini analysis.
 * - Fault-tolerant: Gracefully handles corrupt or unreadable files without crashing.
 */

const fs = require('fs');
const path = require('path');
// Polyfill Node <22.16 / serverless globals required by pdfjs-dist inside pdf-parse v2
if (typeof process.getBuiltinModule !== 'function') {
  process.getBuiltinModule = (id) => {
    try {
      return require(id);
    } catch (_) {
      return undefined;
    }
  };
}
if (typeof globalThis.DOMMatrix === 'undefined') {
  globalThis.DOMMatrix = class DOMMatrix {
    constructor(init) {
      this.a = 1;
      this.b = 0;
      this.c = 0;
      this.d = 1;
      this.e = 0;
      this.f = 0;
      if (Array.isArray(init) && init.length >= 6) {
        [this.a, this.b, this.c, this.d, this.e, this.f] = init;
      }
    }
    multiplySelf() { return this; }
    preMultiplySelf() { return this; }
    translate() { return this; }
    scale() { return this; }
    rotate() { return this; }
    invertSelf() { return this; }
    transformPoint(p) { return p || { x: 0, y: 0 }; }
  };
}
if (typeof globalThis.ImageData === 'undefined') {
  globalThis.ImageData = class ImageData {
    constructor(w, h) {
      this.width = w;
      this.height = h;
      this.data = new Uint8ClampedArray(4);
    }
  };
}
if (typeof globalThis.Path2D === 'undefined') {
  globalThis.Path2D = class Path2D {
    addPath() {}
  };
}

let cachedPDFParse = null;
function getPDFParse() {
  if (cachedPDFParse !== null) return cachedPDFParse;
  try {
    const pdfModule = require('pdf-parse');
    cachedPDFParse = pdfModule.PDFParse || pdfModule;
  } catch (e) {
    console.warn('pdf-parse module warning:', e.message);
    cachedPDFParse = false;
  }
  return cachedPDFParse;
}

class OCRService {
  /**
   * Determines whether local Tesseract WASM OCR can run safely without serverless worker ENOENT/hangs
   */
  isTesseractAvailable() {
    if (process.env.VERCEL === '1' && process.env.ENABLE_VERCEL_TESSERACT !== '1') {
      return false;
    }
    try {
      const wasmPath = path.resolve(
        process.cwd(),
        'node_modules',
        'tesseract.js-core',
        'tesseract-core-relaxedsimd.wasm'
      );
      return fs.existsSync(wasmPath);
    } catch (_) {
      return false;
    }
  }
  /**
   * Validates magic bytes of uploaded PDF or image buffer to reject corrupted/disguised payloads
   */
  validateBufferSignature(buffer, ext) {
    try {
      if (!Buffer.isBuffer(buffer) || buffer.length < 4) return false;

      if (ext === '.pdf') {
        return buffer.toString('ascii', 0, 4) === '%PDF';
      }
      if (ext === '.png') {
        return buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4E && buffer[3] === 0x47;
      }
      if (ext === '.jpg' || ext === '.jpeg') {
        return buffer[0] === 0xFF && buffer[1] === 0xD8 && buffer[2] === 0xFF;
      }
      if (ext === '.webp') {
        return buffer.length >= 12 && buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP';
      }
      return true;
    } catch (_) {
      return false;
    }
  }

  /**
   * Validates magic bytes of uploaded PDF or image files on disk
   */
  validateSignature(filePath, ext) {
    try {
      const fd = fs.openSync(filePath, 'r');
      const buffer = Buffer.alloc(12);
      fs.readSync(fd, buffer, 0, 12, 0);
      fs.closeSync(fd);
      return this.validateBufferSignature(buffer, ext);
    } catch (_) {
      return false;
    }
  }

  /**
   * Extracts text directly from an in-memory Buffer (serverless-compatible, no disk I/O)
   */
  async extractTextFromBuffer(fileBuffer, mimeType = '', fileName = 'document') {
    if (!Buffer.isBuffer(fileBuffer) || fileBuffer.length === 0) {
      return {
        success: false,
        text: '',
        method: 'none',
        error: 'Uploaded file buffer is empty.'
      };
    }

    const ext = path.extname(fileName || '').toLowerCase();
    const isPdf = mimeType === 'application/pdf' || ext === '.pdf';
    const isImage = mimeType.startsWith('image/') || ['.png', '.jpg', '.jpeg', '.webp'].includes(ext);
    const isText = mimeType.startsWith('text/') || ['.txt', '.md', '.csv', '.tsv'].includes(ext);

    if ((isPdf || isImage) && !this.validateBufferSignature(fileBuffer, ext || (isPdf ? '.pdf' : '.png'))) {
      return {
        success: false,
        text: '',
        method: 'invalid-signature',
        error: 'The uploaded file appears corrupted or does not match a valid PDF/image format.'
      };
    }

    try {
      let result;
      if (isText) {
        result = {
          success: true,
          text: this.cleanText(fileBuffer.toString('utf8')),
          pages: 1,
          method: 'direct-text'
        };
      } else if (isPdf) {
        result = await this.extractFromPdfBuffer(fileBuffer);
      } else if (isImage) {
        result = await this.extractFromImageBuffer(fileBuffer);
      } else {
        return {
          success: false,
          text: '',
          method: 'unsupported',
          error: 'Unsupported document format. Please upload PDF, JPG, PNG, TXT, or MD.'
        };
      }

      if (!result.text || result.text.trim().length < 8) {
        return {
          success: false,
          text: '',
          method: result.method,
          error: 'Unable to read this report. Please upload a clearer document.'
        };
      }

      return result;
    } catch (err) {
      console.error(`OCR Buffer Extraction Error [${path.basename(fileName || 'buffer')}]:`, err.message);
      return {
        success: false,
        text: '',
        method: 'failed',
        error: 'Unable to read this report. Please upload a clearer document.'
      };
    }
  }

  /**
   * Extracts text from uploaded medical file on local disk
   * @param {string} filePath - Absolute path to uploaded document
   * @param {string} mimeType - Document MIME type
   * @returns {Promise<{ success: boolean, text: string, method: string, pages?: number, error?: string }>}
   */
  async extractText(filePath, mimeType = '') {
    if (!fs.existsSync(filePath)) {
      return {
        success: false,
        text: '',
        method: 'none',
        error: 'File does not exist on disk.'
      };
    }
    const fileBuffer = fs.readFileSync(filePath);
    return this.extractTextFromBuffer(fileBuffer, mimeType, filePath);
  }

  /**
   * Removes pdf-parse pagination boilerplates like "-- 1 of 1 --" when checking for real text
   */
  stripPdfPageMarkers(rawText) {
    if (!rawText) return '';
    return rawText
      .replace(/^--\s*\d+\s+of\s+\d+\s*--$/gim, '')
      .trim();
  }

  /**
   * Extracts text from digital or scanned PDF buffer using PDFParse + Tesseract OCR fallback
   */
  async extractFromPdfBuffer(fileBuffer) {
    const PDFParse = getPDFParse();
    if (typeof PDFParse === 'function') {
      let parser = null;
      try {
        parser = new PDFParse({ data: fileBuffer });
        const result = await parser.getText();
        const rawExtracted = typeof result === 'object' && result.text ? result.text : String(result || '');
        const pages = typeof result === 'object' && result.total ? result.total : 1;
        const cleanedText = this.cleanText(this.stripPdfPageMarkers(rawExtracted));

        if (cleanedText.length >= 25) {
          return {
            success: true,
            text: cleanedText,
            pages,
            method: 'pdf-parser'
          };
        }

        if (!this.isTesseractAvailable()) {
          return {
            success: false,
            text: cleanedText,
            pages,
            method: 'pdf-scanned-deferred'
          };
        }

        // Scanned / image-only PDF: render pages to PNG and run Tesseract OCR across pages
        const pageChunks = [];
        try {
          const maxScanPages = Math.min(pages || 1, 10);
          const pageList = Array.from({ length: maxScanPages }, (_, idx) => idx + 1);
          const shot = await parser.getScreenshot({ scale: 2, partial: pageList });
          if (shot && Array.isArray(shot.pages)) {
            for (const pg of shot.pages) {
              if (pg && pg.data) {
                const imgRes = await this.extractFromImageBuffer(Buffer.from(pg.data));
                if (imgRes.text && imgRes.text.trim().length > 0) {
                  pageChunks.push(`[Page ${pg.pageNumber || pageChunks.length + 1}]\n${imgRes.text.trim()}`);
                }
              }
            }
          }
        } catch (scanErr) {
          console.warn('Scanned PDF screenshot OCR warning:', scanErr.message);
        }

        if (pageChunks.length === 0) {
          try {
            const embedded = await parser.getImage({ imageThreshold: 0 });
            if (embedded && Array.isArray(embedded.pages)) {
              for (const pg of embedded.pages) {
                for (const img of pg.images || []) {
                  if (img && img.data) {
                    const imgRes = await this.extractFromImageBuffer(Buffer.from(img.data));
                    if (imgRes.text && imgRes.text.trim().length > 0) {
                      pageChunks.push(`[Page ${pg.pageNumber || pageChunks.length + 1}]\n${imgRes.text.trim()}`);
                    }
                  }
                }
              }
            }
          } catch (embErr) {
            console.warn('Scanned PDF embedded-image OCR warning:', embErr.message);
          }
        }

        const scannedText = this.cleanText(pageChunks.join('\n\n'));
        return {
          success: scannedText.length >= 8,
          text: scannedText || cleanedText,
          pages,
          method: scannedText.length >= 8 ? 'pdf-scanned-ocr' : 'pdf-parser'
        };
      } catch (classErr) {
        try {
          const res = await PDFParse(fileBuffer);
          const cleaned = this.cleanText(this.stripPdfPageMarkers(res.text || ''));
          return {
            success: cleaned.length >= 8,
            text: cleaned,
            pages: res.numpages || 1,
            method: 'pdf-parser-functional'
          };
        } catch (funcErr) {
          throw new Error(`PDF parse failed: ${classErr.message}`);
        }
      } finally {
        if (parser && parser.destroy) {
          try { await parser.destroy(); } catch (_) {}
        }
      }
    }

    throw new Error('PDFParse engine is not available');
  }

  async extractFromPdf(filePath) {
    const fileBuffer = fs.readFileSync(filePath);
    return this.extractFromPdfBuffer(fileBuffer);
  }

  /**
   * Performs optical character recognition on scanned images from Buffer using Tesseract
   */
  async extractFromImageBuffer(input) {
    if (!this.isTesseractAvailable()) {
      return {
        success: false,
        text: '',
        pages: 1,
        method: 'deferred-to-vision',
        error: 'Serverless Tesseract skipped; delegating image reading to AI vision.'
      };
    }

    const { createWorker } = require('tesseract.js');
    let worker = null;
    try {
      worker = await Promise.race([
        createWorker('eng', 1, { logger: () => {} }),
        new Promise((_, reject) =>
          setTimeout(() => reject(new Error('OCR worker initialization timed out')), 15000)
        ),
      ]);
      const result = await Promise.race([
        worker.recognize(input),
        new Promise((_, reject) =>
          setTimeout(() => reject(new Error('OCR recognition timed out')), 20000)
        ),
      ]);
      const recognizedText = result?.data?.text || '';

      return {
        success: true,
        text: this.cleanText(recognizedText),
        pages: 1,
        method: 'tesseract-ocr'
      };
    } finally {
      if (worker && typeof worker.terminate === 'function') {
        try { await worker.terminate(); } catch (_) {}
      }
    }
  }

  async extractFromImage(filePath) {
    return this.extractFromImageBuffer(filePath);
  }

  /**
   * Normalizes whitespace and removes unprintable control characters from OCR output
   */
  cleanText(rawText) {
    if (!rawText) return '';
    return rawText
      .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '') // Remove ASCII control codes
      .replace(/\r\n/g, '\n')
      .replace(/[ \t]+/g, ' ')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
  }
}

module.exports = new OCRService();
