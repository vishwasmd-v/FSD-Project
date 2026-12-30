import { NextRequest } from 'next/server';
import { runControllerChain } from '@/lib/server/controllerRunner';
import { protect } from '@backend/middleware/authMiddleware';
import ocrService from '@backend/services/ocrService';
import geminiService from '@backend/services/geminiService';

export const dynamic = 'force-dynamic';
export const maxDuration = 120;

async function analyzeReportAuthenticated(req: any, res: any) {
  try {
    let reportText = typeof req.body?.reportText === 'string' ? req.body.reportText : '';
    let fileName =
      typeof req.body?.fileName === 'string' && req.body.fileName.trim()
        ? req.body.fileName.trim()
        : 'Medical_Report';
    let mimeType = 'text/plain';
    let fileBuffer: Buffer | null = null;

    const consentVal = req.body?.user_consent ?? req.body?.userConsent;
    const userConsent =
      consentVal === true || consentVal === 'true' || consentVal === '1' || consentVal === 1;

    if (!userConsent) {
      return res.status(400).json({
        success: false,
        message: 'Patient consent is required before analyzing a medical report.',
      });
    }

    if (req.file && Buffer.isBuffer(req.file.buffer)) {
      fileName = req.file.originalname || 'Uploaded_Report';
      mimeType = req.file.mimetype || 'application/octet-stream';
      fileBuffer = req.file.buffer;

      const ocrResult = await ocrService.extractTextFromBuffer(fileBuffer, mimeType, fileName);
      reportText = ocrResult.text || '';

      const hasUsableText = ocrResult.success && reportText.trim().length >= 8;
      if (!hasUsableText && !geminiService.canUseMultimodal()) {
        return res.status(422).json({
          success: false,
          message:
            ('error' in ocrResult && ocrResult.error) ||
            'Unable to read this document. Please upload a clearer PDF, JPG, JPEG, or PNG report.',
        });
      }
    }

    if ((!reportText || !reportText.trim()) && !fileBuffer) {
      return res.status(400).json({
        success: false,
        message: 'Please provide a medical report file (PDF, PNG, JPG) or text.',
      });
    }

    const analysis: Record<string, any> = await geminiService.analyzeReport(reportText, {
      patientName: req.user?.full_name || 'Patient',
      reportType: 'Medical Report',
      fileName,
      fileBuffer,
      mimeType,
    });

    const finalExtractedText =
      (reportText && reportText.trim()) ||
      (typeof analysis.extractedText === 'string' ? analysis.extractedText.trim() : '');

    const formatted = {
      id: `rep-${Date.now()}`,
      fileName,
      fileType: mimeType,
      uploadDate: new Date().toISOString().split('T')[0],
      patientName: req.user?.full_name || 'Patient',
      reportType: analysis.reportType || 'Medical Report',
      aiAvailable: Boolean(analysis.aiAvailable),
      aiStatusMessage: analysis.aiStatusMessage,
      overallHealthSummary: analysis.overallHealthSummary,
      riskAssessment: analysis.riskAssessment,
      biomarkers: analysis.biomarkers || [],
      normalCount: analysis.normalCount || 0,
      abnormalCount: analysis.abnormalCount || 0,
      nutritionalInsights: analysis.nutritionalInsights || [],
      recommendedSpecialist: analysis.recommendedSpecialist || 'General Physician',
      suggestedQuestionsForDoctor: analysis.suggestedQuestionsForDoctor || [],
      actionableFollowUps: analysis.actionableFollowUps || [],
      medicalDisclaimer: analysis.medicalDisclaimer,
      geminiModelUsed: analysis.geminiModelUsed,
      extractedText: finalExtractedText,
      extracted_text_preview: finalExtractedText,
    };

    return res.status(200).json({ success: true, report: formatted });
  } catch (err: any) {
    console.error('Report Analyzer Error:', err);
    return res.status(500).json({
      success: false,
      message: err?.message || 'Error analyzing medical document.',
    });
  }
}

export async function POST(req: NextRequest) {
  return runControllerChain([protect, analyzeReportAuthenticated], req);
}
