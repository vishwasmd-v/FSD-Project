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
const Tesseract = require('tesseract.js');
let PDFParse;
try {
  const pdfModule = require('pdf-parse');
  PDFParse = pdfModule.PDFParse || pdfModule;
} catch (e) {
  console.warn('pdf-parse module warning:', e.message);
}

class OCRService {
  /**
   * Validates magic bytes of uploaded PDF or image files to reject corrupted/disguised payloads
   */
  validateSignature(filePath, ext) {
    try {
      const fd = fs.openSync(filePath, 'r');
      const buffer = Buffer.alloc(12);
      const bytesRead = fs.readSync(fd, buffer, 0, 12, 0);
      fs.closeSync(fd);

      if (bytesRead < 4) return false;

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
        return buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP';
      }
      return true;
    } catch (_) {
      return false;
    }
  }

  /**
   * Extracts text from uploaded medical file based on MIME type or extension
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

    const ext = path.extname(filePath).toLowerCase();
    const isPdf = mimeType === 'application/pdf' || ext === '.pdf';
    const isImage = mimeType.startsWith('image/') || ['.png', '.jpg', '.jpeg', '.webp'].includes(ext);
    const isText = mimeType.startsWith('text/') || ['.txt', '.md', '.csv', '.tsv'].includes(ext);

    if ((isPdf || isImage) && !this.validateSignature(filePath, ext)) {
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
        const rawContent = fs.readFileSync(filePath, 'utf8');
        result = {
          success: true,
          text: this.cleanText(rawContent),
          pages: 1,
          method: 'direct-text'
        };
      } else if (isPdf) {
        result = await this.extractFromPdf(filePath);
      } else if (isImage) {
        result = await this.extractFromImage(filePath);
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
      console.error(`OCR Extraction Error [${path.basename(filePath)}]:`, err.message);
      return {
        success: false,
        text: '',
        method: 'failed',
        error: 'Unable to read this report. Please upload a clearer document.'
      };
    }
  }

  /**
   * Extracts text from digital PDF reports using PDFParse
   */
  async extractFromPdf(filePath) {
    const fileBuffer = fs.readFileSync(filePath);

    if (typeof PDFParse === 'function') {
      try {
        // Class-based instance API (pdf-parse v2+)
        const parser = new PDFParse({ data: fileBuffer });
        const result = await parser.getText();
        const extracted = typeof result === 'object' && result.text ? result.text : String(result || '');
        const pages = typeof result === 'object' && result.total ? result.total : 1;

        if (parser.destroy) {
          try { await parser.destroy(); } catch (_) {}
        }

        return {
          success: true,
          text: this.cleanText(extracted),
          pages,
          method: 'pdf-parser'
        };
      } catch (classErr) {
        // If functional call fallback is possible
        try {
          const res = await PDFParse(fileBuffer);
          return {
            success: true,
            text: this.cleanText(res.text || ''),
            pages: res.numpages || 1,
            method: 'pdf-parser-functional'
          };
        } catch (funcErr) {
          throw new Error(`PDF parse failed: ${classErr.message}`);
        }
      }
    }

    throw new Error('PDFParse engine is not available');
  }

  /**
   * Performs optical character recognition on scanned images using Tesseract
   */
  async extractFromImage(filePath) {
    const result = await Tesseract.recognize(filePath, 'eng', {
      logger: () => {} // Suppress verbose progress logs in production
    });

    const recognizedText = result?.data?.text || '';

    return {
      success: true,
      text: this.cleanText(recognizedText),
      pages: 1,
      method: 'tesseract-ocr'
    };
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
