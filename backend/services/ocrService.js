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

    try {
      if (isPdf) {
        return await this.extractFromPdf(filePath);
      } else if (isImage) {
        return await this.extractFromImage(filePath);
      } else {
        // Attempt text read fallback
        const rawContent = fs.readFileSync(filePath, 'utf8');
        return {
          success: true,
          text: this.cleanText(rawContent),
          method: 'raw-text'
        };
      }
    } catch (err) {
      console.error(`OCR Extraction Error [${filePath}]:`, err.message);
      return {
        success: false,
        text: '',
        method: 'failed',
        error: err.message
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
