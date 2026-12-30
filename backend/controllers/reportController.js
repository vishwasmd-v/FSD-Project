/**
 * MediWise Healthcare Platform
 * Medical Report Upload, OCR & AI Analysis Controller
 * Module: Phase 6
 *
 * Responsibilities:
 * - Handles secure file uploads via Multer.
 * - Extracts digital and scanned text via OCR Service.
 * - Analyzes clinical markers via Google Gemini GenAI Service.
 * - Persists documents and structured analyses in MySQL.
 * - Enforces strict tenant isolation and secure file downloads.
 */

const fs = require('fs');
const path = require('path');
const { query, isPostgres } = require('../config/db');
const ocrService = require('../services/ocrService');
const geminiService = require('../services/geminiService');
const storageService = require('../services/storageService');

async function upsertReportAnalysis(reportId, analysisOutput) {
  const params = [
    reportId,
    analysisOutput.overallHealthSummary,
    analysisOutput.riskAssessment,
    JSON.stringify(analysisOutput.biomarkers || []),
    JSON.stringify(analysisOutput.nutritionalInsights || []),
    analysisOutput.recommendedSpecialist,
    JSON.stringify(analysisOutput.suggestedQuestionsForDoctor || []),
    JSON.stringify(analysisOutput.actionableFollowUps || []),
    analysisOutput.medicalDisclaimer,
    analysisOutput.geminiModelUsed
  ];

  if (isPostgres()) {
    await query(
      `INSERT INTO report_analyses (
        report_id, overall_health_summary, risk_assessment, extracted_biomarkers,
        nutritional_deficiencies, recommended_specialist, suggested_doctor_questions,
        actionable_next_steps, educational_disclaimer, gemini_model_used
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT (report_id) DO UPDATE SET
        overall_health_summary = EXCLUDED.overall_health_summary,
        risk_assessment = EXCLUDED.risk_assessment,
        extracted_biomarkers = EXCLUDED.extracted_biomarkers,
        nutritional_deficiencies = EXCLUDED.nutritional_deficiencies,
        recommended_specialist = EXCLUDED.recommended_specialist,
        suggested_doctor_questions = EXCLUDED.suggested_doctor_questions,
        actionable_next_steps = EXCLUDED.actionable_next_steps,
        educational_disclaimer = EXCLUDED.educational_disclaimer,
        gemini_model_used = EXCLUDED.gemini_model_used`,
      params
    );
    return;
  }

  await query(
    `INSERT INTO report_analyses (
      report_id, overall_health_summary, risk_assessment, extracted_biomarkers,
      nutritional_deficiencies, recommended_specialist, suggested_doctor_questions,
      actionable_next_steps, educational_disclaimer, gemini_model_used
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON DUPLICATE KEY UPDATE
      overall_health_summary = VALUES(overall_health_summary),
      risk_assessment = VALUES(risk_assessment),
      extracted_biomarkers = VALUES(extracted_biomarkers),
      nutritional_deficiencies = VALUES(nutritional_deficiencies),
      recommended_specialist = VALUES(recommended_specialist),
      suggested_doctor_questions = VALUES(suggested_doctor_questions),
      actionable_next_steps = VALUES(actionable_next_steps),
      educational_disclaimer = VALUES(educational_disclaimer),
      gemini_model_used = VALUES(gemini_model_used)`,
    params
  );
}

/**
 * Helper to format file size in human-readable units (KB, MB)
 */
function formatFileSize(bytes) {
  if (!bytes || bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
}

/**
 * Normalizes analysis row into full ReportAnalysisResult object
 */
function formatReportResult(report, analysis = null, member = null) {
  const uploadDateStr = report.uploaded_at 
    ? (typeof report.uploaded_at === 'string' ? report.uploaded_at.substring(0, 10) : new Date(report.uploaded_at).toISOString().substring(0, 10))
    : new Date().toISOString().substring(0, 10);

  let biomarkers = [];
  let nutritionalInsights = [];
  let suggestedQuestions = [];
  let actionableFollowUps = [];

  if (analysis) {
    try {
      biomarkers = typeof analysis.extracted_biomarkers === 'string' 
        ? JSON.parse(analysis.extracted_biomarkers) 
        : (analysis.extracted_biomarkers || []);
    } catch (_) { biomarkers = []; }

    try {
      nutritionalInsights = typeof analysis.nutritional_deficiencies === 'string'
        ? JSON.parse(analysis.nutritional_deficiencies)
        : (analysis.nutritional_deficiencies || []);
    } catch (_) { nutritionalInsights = []; }

    try {
      suggestedQuestions = typeof analysis.suggested_doctor_questions === 'string'
        ? JSON.parse(analysis.suggested_doctor_questions)
        : (analysis.suggested_doctor_questions || []);
    } catch (_) { suggestedQuestions = []; }

    try {
      actionableFollowUps = typeof analysis.actionable_next_steps === 'string'
        ? JSON.parse(analysis.actionable_next_steps)
        : (analysis.actionable_next_steps || []);
    } catch (_) { actionableFollowUps = []; }
  }

  const normalCount = biomarkers.filter(b => b.status === 'Normal').length;
  const abnormalCount = biomarkers.filter(b => b.status === 'Low' || b.status === 'High' || b.status === 'Critical').length;
  const modelLabel = analysis?.gemini_model_used || 'MediWise Clinical Parser (AI Unavailable)';
  const aiAvailable =
    report.ai_status === 'completed' &&
    !modelLabel.includes('Unavailable') &&
    !modelLabel.includes('Clinical Parser') &&
    !modelLabel.includes('Diagnostics Engine');

  return {
    id: String(report.id),
    reportId: report.id,
    fileName: report.file_name,
    file_name: report.file_name,
    fileSize: formatFileSize(report.file_size_bytes),
    file_size_bytes: report.file_size_bytes,
    fileType: report.file_type,
    file_type: report.file_type,
    uploadDate: uploadDateStr,
    uploaded_at: report.uploaded_at,
    memberId: report.member_id,
    member_id: report.member_id,
    patientName: member?.full_name || report.member_name || 'Patient',
    patient_name: member?.full_name || report.member_name || 'Patient',
    patientAge: member?.age || report.member_age || null,
    reportType: report.report_type,
    report_type: report.report_type,
    ocrStatus: report.ocr_status,
    ocr_status: report.ocr_status,
    aiStatus: report.ai_status,
    ai_status: report.ai_status,
    aiAvailable,
    aiStatusMessage: aiAvailable
      ? `Clinical explanation generated via ${modelLabel}`
      : 'AI interpretation unavailable (valid Google Gemini API key not configured or authentication failed). Showing extracted document facts only.',
    overallHealthSummary: analysis?.overall_health_summary || 'Analysis pending or not available.',
    riskAssessment: analysis?.risk_assessment || 'Low Risk',
    biomarkers,
    normalCount,
    abnormalCount,
    nutritionalInsights,
    recommendedSpecialist: analysis?.recommended_specialist || 'General Physician',
    suggestedQuestionsForDoctor: suggestedQuestions,
    actionableFollowUps,
    medicalDisclaimer: analysis?.educational_disclaimer || 'MediWise is an AI assistant and does not provide formal medical diagnosis.',
    geminiModelUsed: modelLabel,
    extractedText: report.extracted_text || '',
    extracted_text_preview: report.extracted_text || ''
  };
}

/**
 * @desc    Upload medical report file, run OCR, and automatically analyze with Gemini
 * @route   POST /api/reports/upload
 * @access  Private
 */
async function uploadReport(req, res, next) {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'No medical document was uploaded.' });
    }

    const fileBuffer = Buffer.isBuffer(req.file.buffer)
      ? req.file.buffer
      : (req.file.path && fs.existsSync(req.file.path) ? fs.readFileSync(req.file.path) : null);

    if (!fileBuffer || fileBuffer.length === 0) {
      return res.status(400).json({ success: false, message: 'Uploaded medical document is empty.' });
    }

    try {
      storageService.validateUploadInput({
        originalName: req.file.originalname,
        mimeType: req.file.mimetype,
        sizeBytes: req.file.size || fileBuffer.length,
        buffer: fileBuffer
      });
    } catch (validationErr) {
      if (req.file.path && fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);
      return res.status(400).json({ success: false, message: validationErr.message });
    }

    const {
      member_id,
      memberId,
      report_type,
      reportType,
      user_consent,
      userConsent
    } = req.body;

    const rawMemberId = member_id !== undefined ? member_id : memberId;
    let targetMemberId = rawMemberId !== undefined && String(rawMemberId).trim() !== ''
      ? parseInt(rawMemberId, 10)
      : NaN;
    let member = null;

    if (rawMemberId !== undefined && String(rawMemberId).trim() !== '') {
      // Explicit member_id provided -> verify strict ownership
      if (!targetMemberId || isNaN(targetMemberId)) {
        if (req.file.path && fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);
        return res.status(400).json({ success: false, message: 'A valid family member ID is required.' });
      }

      const [memberRows] = await query(
        'SELECT id, full_name, date_of_birth, gender FROM family_members WHERE id = ? AND user_id = ?',
        [targetMemberId, req.user.id]
      );

      if (memberRows.length === 0) {
        if (req.file.path && fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);
        return res.status(404).json({ success: false, message: 'Family member profile not found or access denied.' });
      }
      member = memberRows[0];
    }

    // Require explicit consent before processing medical records
    const rawConsent = user_consent !== undefined ? user_consent : userConsent;
    const consent = rawConsent === true || rawConsent === 'true' || rawConsent === '1' || rawConsent === 1;
    if (!consent) {
      if (req.file.path && fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);
      return res.status(400).json({
        success: false,
        message: 'Patient consent is required before OCR and AI analysis of medical reports.'
      });
    }

    if (!member) {
      // No member_id specified -> resolve user's 'Self' or primary family profile, creating 'Self' if needed
      const [existingMembers] = await query(
        "SELECT id, full_name, date_of_birth, gender FROM family_members WHERE user_id = ? ORDER BY CASE WHEN relationship = 'Self' THEN 0 ELSE 1 END ASC, id ASC LIMIT 1",
        [req.user.id]
      );
      if (existingMembers.length > 0) {
        member = existingMembers[0];
        targetMemberId = member.id;
      } else {
        const [newSelf] = await query(
          "INSERT INTO family_members (user_id, full_name, relationship, gender) VALUES (?, ?, 'Self', 'Other')",
          [req.user.id, req.user.full_name || 'Self']
        );
        targetMemberId = newSelf.insertId;
        member = {
          id: targetMemberId,
          full_name: req.user.full_name || 'Self',
          date_of_birth: null,
          gender: 'Other'
        };
      }
    }

    // Store document privately in Vercel Blob (or local fallback in dev)
    const stored = await storageService.uploadPrivateFile({
      userId: req.user.id,
      originalName: req.file.originalname,
      mimeType: req.file.mimetype,
      buffer: fileBuffer
    });
    if (req.file.path && fs.existsSync(req.file.path) && req.file.path !== stored.storagePath) {
      try { fs.unlinkSync(req.file.path); } catch (_) {}
    }

    const category = (report_type || reportType || 'Diagnostic Laboratory Report').trim();

    // 2. Insert initial report record
    const insertSql = isPostgres()
      ? `INSERT INTO medical_reports (
          user_id, member_id, file_name, file_path, storage_provider, file_type, 
          file_size_bytes, report_type, ocr_status, ai_status, user_consent
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'processing', 'pending', ?)`
      : `INSERT INTO medical_reports (
          user_id, member_id, file_name, file_path, file_type, 
          file_size_bytes, report_type, ocr_status, ai_status, user_consent
        ) VALUES (?, ?, ?, ?, ?, ?, ?, 'processing', 'pending', ?)`;

    const insertParams = isPostgres()
      ? [
          req.user.id,
          targetMemberId,
          req.file.originalname,
          stored.storagePath,
          stored.storageProvider,
          req.file.mimetype,
          req.file.size || fileBuffer.length,
          category,
          consent
        ]
      : [
          req.user.id,
          targetMemberId,
          req.file.originalname,
          stored.storagePath,
          req.file.mimetype,
          req.file.size || fileBuffer.length,
          category,
          consent
        ];

    const [insertResult] = await query(insertSql, insertParams);
    const reportId = insertResult.insertId;

    // 3. Perform In-Memory OCR Text Extraction (no ephemeral disk requirement)
    const ocrResult = await ocrService.extractTextFromBuffer(fileBuffer, req.file.mimetype, req.file.originalname);
    const extractedText = ocrResult.text || '';
    const hasUsableOcrText = ocrResult.success && extractedText.trim().length >= 8;
    const isTooTinyImage = req.file.mimetype?.startsWith('image/') && fileBuffer.length < 512;
    const canUseGeminiVision = geminiService.canUseMultimodal() && !isTooTinyImage;
    const ocrStatus = hasUsableOcrText ? 'completed' : (canUseGeminiVision ? 'completed' : 'failed');

    await query(
      'UPDATE medical_reports SET extracted_text = ?, ocr_status = ? WHERE id = ? AND user_id = ?',
      [extractedText || (canUseGeminiVision ? '[Processed directly via Gemini Multimodal Vision]' : ''), ocrStatus, reportId, req.user.id]
    );

    if (!hasUsableOcrText && !canUseGeminiVision) {
      await query("UPDATE medical_reports SET ai_status = 'failed' WHERE id = ? AND user_id = ?", [reportId, req.user.id]);
      return res.status(422).json({
        success: false,
        message: ocrResult.error || 'Unable to read this report. Please upload a clearer PDF, JPG, JPEG, or PNG document.'
      });
    }

    // 4. Perform Universal AI Analysis (Gemini Vision/Text or clinical fallback)
    const patientAge = member.date_of_birth 
      ? Math.floor((new Date() - new Date(member.date_of_birth)) / (365.25 * 24 * 60 * 60 * 1000)) 
      : null;

    const analysisOutput = await geminiService.analyzeReport(extractedText, {
      patientAge,
      gender: member.gender,
      reportType: category,
      fileBuffer,
      mimeType: req.file.mimetype
    });

    // If OCR found no readable text AND AI found zero findings from visual inspection, reject blank/unreadable upload honestly
    if (!hasUsableOcrText && (!analysisOutput.biomarkers || analysisOutput.biomarkers.length === 0)) {
      await query("UPDATE medical_reports SET ocr_status = 'failed', ai_status = 'failed' WHERE id = ? AND user_id = ?", [reportId, req.user.id]);
      return res.status(422).json({
        success: false,
        message: 'Unable to read this report. Please upload a clearer PDF, JPG, JPEG, or PNG document.'
      });
    }

    const visionExtractedText =
      !hasUsableOcrText && typeof analysisOutput.extractedText === 'string'
        ? analysisOutput.extractedText.trim()
        : '';

    if (visionExtractedText.length >= 8 && analysisOutput.reportType) {
      await query(
        "UPDATE medical_reports SET extracted_text = ?, ocr_status = 'completed', report_type = ? WHERE id = ? AND user_id = ?",
        [visionExtractedText, String(analysisOutput.reportType).slice(0, 100), reportId, req.user.id]
      );
    } else if (visionExtractedText.length >= 8) {
      await query(
        "UPDATE medical_reports SET extracted_text = ?, ocr_status = 'completed' WHERE id = ? AND user_id = ?",
        [visionExtractedText, reportId, req.user.id]
      );
    } else if (analysisOutput.reportType) {
      await query('UPDATE medical_reports SET report_type = ? WHERE id = ? AND user_id = ?', [
        String(analysisOutput.reportType).slice(0, 100),
        reportId,
        req.user.id
      ]);
    }

    // 5. Persist AI Analysis in Database
    await upsertReportAnalysis(reportId, analysisOutput);

    await query(
      'UPDATE medical_reports SET ai_status = ? WHERE id = ? AND user_id = ?',
      [analysisOutput.aiAvailable ? 'completed' : 'failed', reportId, req.user.id]
    );

    // 6. Fetch complete created report
    const [savedReport] = await query('SELECT * FROM medical_reports WHERE id = ? AND user_id = ?', [reportId, req.user.id]);
    const [savedAnalysis] = await query('SELECT * FROM report_analyses WHERE report_id = ?', [reportId]);

    const formatted = formatReportResult(savedReport[0], savedAnalysis[0], member);

    res.status(201).json({
      success: true,
      message: 'Medical report uploaded and analyzed successfully.',
      data: formatted
    });
  } catch (error) {
    next(error);
  }
}

/**
 * @desc    Re-analyze an existing report with Gemini AI
 * @route   POST /api/reports/:id/analyze
 * @access  Private
 */
async function analyzeReport(req, res, next) {
  try {
    const reportId = parseInt(req.params.id, 10);
    if (isNaN(reportId)) {
      return res.status(400).json({ success: false, message: 'Invalid report ID.' });
    }

    const [reports] = await query(
      `SELECT r.*, fm.full_name AS member_name, fm.date_of_birth, fm.gender
       FROM medical_reports r
       JOIN family_members fm ON r.member_id = fm.id
       WHERE r.id = ? AND r.user_id = ?`,
      [reportId, req.user.id]
    );

    if (reports.length === 0) {
      return res.status(404).json({ success: false, message: 'Medical report not found or access denied.' });
    }

    const report = reports[0];
    let text = report.extracted_text;
    let fileBuffer = null;

    try {
      const downloaded = await storageService.getPrivateFileBuffer(report.file_path, report.storage_provider || null);
      if (downloaded?.buffer) {
        fileBuffer = downloaded.buffer;
      }
    } catch (_) {}

    // If text was never extracted, try extracting now from stored buffer
    if (!text && fileBuffer) {
      const ocrRes = await ocrService.extractTextFromBuffer(fileBuffer, report.file_type, report.file_name);
      text = ocrRes.text;
      await query('UPDATE medical_reports SET extracted_text = ?, ocr_status = ? WHERE id = ? AND user_id = ?', [
        text, ocrRes.success ? 'completed' : 'failed', reportId, req.user.id
      ]);
    }

    const patientAge = report.date_of_birth 
      ? Math.floor((new Date() - new Date(report.date_of_birth)) / (365.25 * 24 * 60 * 60 * 1000))
      : null;

    const analysisOutput = await geminiService.analyzeReport(text || '', {
      patientName: report.member_name,
      patientAge,
      gender: report.gender,
      reportType: report.report_type,
      fileBuffer,
      mimeType: report.file_type
    });

    const needsVisionText = !text || text === '[Processed directly via Gemini Multimodal Vision]';
    const visionText =
      needsVisionText && typeof analysisOutput.extractedText === 'string'
        ? analysisOutput.extractedText.trim()
        : '';

    if (visionText.length >= 8 && analysisOutput.reportType) {
      await query(
        "UPDATE medical_reports SET extracted_text = ?, ocr_status = 'completed', report_type = ? WHERE id = ? AND user_id = ?",
        [visionText, String(analysisOutput.reportType).slice(0, 100), reportId, req.user.id]
      );
    } else if (visionText.length >= 8) {
      await query(
        "UPDATE medical_reports SET extracted_text = ?, ocr_status = 'completed' WHERE id = ? AND user_id = ?",
        [visionText, reportId, req.user.id]
      );
    } else if (analysisOutput.reportType) {
      await query('UPDATE medical_reports SET report_type = ? WHERE id = ? AND user_id = ?', [
        String(analysisOutput.reportType).slice(0, 100),
        reportId,
        req.user.id
      ]);
    }

    await upsertReportAnalysis(reportId, analysisOutput);

    const nextAiStatus = analysisOutput.aiAvailable ? 'completed' : 'failed';
    await query('UPDATE medical_reports SET ai_status = ? WHERE id = ? AND user_id = ?', [nextAiStatus, reportId, req.user.id]);

    const [refreshedReport] = await query('SELECT * FROM medical_reports WHERE id = ? AND user_id = ?', [reportId, req.user.id]);
    const [savedAnalysis] = await query('SELECT * FROM report_analyses WHERE report_id = ?', [reportId]);
    const formatted = formatReportResult(refreshedReport[0] || report, savedAnalysis[0]);

    res.status(200).json({
      success: true,
      message: 'Report analyzed successfully.',
      data: formatted
    });
  } catch (error) {
    next(error);
  }
}

/**
 * @desc    Get all reports for authenticated user
 * @route   GET /api/reports
 * @access  Private
 */
async function getReports(req, res, next) {
  try {
    const { member_id, memberId } = req.query;
    const targetMember = member_id || memberId;

    let sql = `
      SELECT 
        r.*,
        fm.full_name AS member_name,
        ra.overall_health_summary,
        ra.risk_assessment,
        ra.extracted_biomarkers,
        ra.nutritional_deficiencies,
        ra.recommended_specialist,
        ra.suggested_doctor_questions,
        ra.actionable_next_steps,
        ra.educational_disclaimer,
        ra.gemini_model_used
      FROM medical_reports r
      JOIN family_members fm ON r.member_id = fm.id
      LEFT JOIN report_analyses ra ON r.id = ra.report_id
      WHERE r.user_id = ?
    `;
    const params = [req.user.id];

    if (targetMember && targetMember !== 'all') {
      sql += ' AND r.member_id = ?';
      params.push(parseInt(targetMember, 10));
    }

    sql += ' ORDER BY r.uploaded_at DESC';

    const [rows] = await query(sql, params);

    const formatted = rows.map(r => formatReportResult(r, {
      overall_health_summary: r.overall_health_summary,
      risk_assessment: r.risk_assessment,
      extracted_biomarkers: r.extracted_biomarkers,
      nutritional_deficiencies: r.nutritional_deficiencies,
      recommended_specialist: r.recommended_specialist,
      suggested_doctor_questions: r.suggested_doctor_questions,
      actionable_next_steps: r.actionable_next_steps,
      educational_disclaimer: r.educational_disclaimer,
      gemini_model_used: r.gemini_model_used
    }, { full_name: r.member_name }));

    res.status(200).json({
      success: true,
      count: formatted.length,
      data: formatted
    });
  } catch (error) {
    next(error);
  }
}

/**
 * @desc    Get single report by ID with full analysis
 * @route   GET /api/reports/:id
 * @access  Private
 */
async function getReportById(req, res, next) {
  try {
    const reportId = parseInt(req.params.id, 10);
    if (isNaN(reportId)) {
      return res.status(400).json({ success: false, message: 'Invalid report ID.' });
    }

    const [reports] = await query(
      `SELECT r.*, fm.full_name AS member_name, fm.date_of_birth, fm.gender
       FROM medical_reports r
       JOIN family_members fm ON r.member_id = fm.id
       WHERE r.id = ? AND r.user_id = ?`,
      [reportId, req.user.id]
    );

    if (reports.length === 0) {
      return res.status(404).json({ success: false, message: 'Medical report not found or access denied.' });
    }

    const [analyses] = await query('SELECT * FROM report_analyses WHERE report_id = ?', [reportId]);
    const formatted = formatReportResult(reports[0], analyses[0] || null);

    res.status(200).json({
      success: true,
      data: formatted
    });
  } catch (error) {
    next(error);
  }
}

/**
 * @desc    Securely download original uploaded report file
 * @route   GET /api/reports/:id/download
 * @access  Private
 */
async function downloadReportFile(req, res, next) {
  try {
    const reportId = parseInt(req.params.id, 10);
    if (isNaN(reportId)) {
      return res.status(400).json({ success: false, message: 'Invalid report ID.' });
    }

    const selectCols = isPostgres()
      ? 'id, file_name, file_path, file_type, storage_provider'
      : 'id, file_name, file_path, file_type';
    const [reports] = await query(
      `SELECT ${selectCols} FROM medical_reports WHERE id = ? AND user_id = ?`,
      [reportId, req.user.id]
    );

    if (reports.length === 0) {
      return res.status(404).json({ success: false, message: 'Medical report not found or access denied.' });
    }

    const report = reports[0];
    const downloaded = await storageService.getPrivateFileBuffer(report.file_path, report.storage_provider || null);
    if (!downloaded || !downloaded.buffer) {
      return res.status(404).json({ success: false, message: 'Report file is missing from private storage.' });
    }

    const safeFileName = String(report.file_name || 'medical-report').replace(/["\r\n]/g, '_');
    res.setHeader('Content-Type', report.file_type || downloaded.contentType || 'application/octet-stream');
    res.setHeader('Content-Disposition', `attachment; filename="${safeFileName}"`);
    res.status(200).send(downloaded.buffer);
  } catch (error) {
    next(error);
  }
}

/**
 * @desc    Delete report record and remove file from storage
 * @route   DELETE /api/reports/:id
 * @access  Private
 */
async function deleteReport(req, res, next) {
  try {
    const reportId = parseInt(req.params.id, 10);
    if (isNaN(reportId)) {
      return res.status(400).json({ success: false, message: 'Invalid report ID.' });
    }

    const selectCols = isPostgres()
      ? 'id, file_path, storage_provider'
      : 'id, file_path';
    const [reports] = await query(
      `SELECT ${selectCols} FROM medical_reports WHERE id = ? AND user_id = ?`,
      [reportId, req.user.id]
    );

    if (reports.length === 0) {
      return res.status(404).json({ success: false, message: 'Medical report not found or access denied.' });
    }

    await storageService.deletePrivateFile(reports[0].file_path, reports[0].storage_provider || null);

    await query('DELETE FROM medical_reports WHERE id = ? AND user_id = ?', [reportId, req.user.id]);

    res.status(200).json({
      success: true,
      message: 'Medical report and stored file deleted successfully.'
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  uploadReport,
  analyzeReport,
  getReports,
  getReportById,
  downloadReportFile,
  deleteReport
};
