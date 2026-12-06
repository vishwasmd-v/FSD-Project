import { NextResponse } from 'next/server';
import ocrService from '@backend/services/ocrService';
import geminiService from '@backend/services/geminiService';

export const dynamic = 'force-dynamic';
export const maxDuration = 120;

export async function POST(req: Request) {
  try {
    const contentType = req.headers.get('content-type') || '';
    let reportText = '';
    let fileName = 'Medical_Report';
    let mimeType = 'text/plain';
    let fileBuffer: Buffer | null = null;
    let userConsent = false;

    if (contentType.includes('multipart/form-data')) {
      const formData = await req.formData();
      const uploaded = (formData.get('report') || formData.get('file')) as File | null;
      const textField = formData.get('reportText');
      const consentField = formData.get('user_consent') ?? formData.get('userConsent');
      userConsent = consentField === 'true' || consentField === '1';

      if (!userConsent) {
        return NextResponse.json(
          { success: false, message: 'Patient consent is required before analyzing a medical report.' },
          { status: 400 }
        );
      }

      if (uploaded) {
        fileName = uploaded.name || 'Uploaded_Report';
        mimeType = uploaded.type || 'application/octet-stream';
        fileBuffer = Buffer.from(await uploaded.arrayBuffer());

        const ocrResult = await ocrService.extractTextFromBuffer(fileBuffer, mimeType, fileName);
        reportText = ocrResult.text || '';

        const hasUsableText = ocrResult.success && reportText.trim().length >= 8;
        if (!hasUsableText && !geminiService.canUseMultimodal()) {
          return NextResponse.json(
            {
              success: false,
              message:
                ('error' in ocrResult && ocrResult.error) ||
                'Unable to read this document. Please upload a clearer PDF, JPG, JPEG, or PNG report.',
            },
            { status: 422 }
          );
        }
      } else if (typeof textField === 'string') {
        reportText = textField;
      }
    } else {
      const body = await req.json();
      reportText = body.reportText || '';
      fileName = body.fileName || 'Pasted_Report.txt';
      userConsent = Boolean(body.userConsent ?? body.user_consent);

      if (!userConsent) {
        return NextResponse.json(
          { success: false, message: 'Patient consent is required before analyzing a medical report.' },
          { status: 400 }
        );
      }
    }

    if ((!reportText || !reportText.trim()) && !fileBuffer) {
      return NextResponse.json(
        { success: false, message: 'Please provide a medical report file (PDF, PNG, JPG) or text.' },
        { status: 400 }
      );
    }

    const analysis: Record<string, any> = await geminiService.analyzeReport(reportText, {
      reportType: 'Medical Report',
      fileName,
      fileBuffer,
      mimeType,
    });

    const formatted = {
      id: `rep-${Date.now()}`,
      fileName,
      fileType: mimeType,
      uploadDate: new Date().toISOString().split('T')[0],
      patientName: 'Patient',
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
      extractedText: reportText,
      extracted_text_preview: reportText,
    };

    return NextResponse.json({ success: true, report: formatted }, { status: 200 });
  } catch (err: any) {
    console.error('Report Analyzer Error:', err);
    return NextResponse.json(
      { success: false, message: err?.message || 'Error analyzing medical document.' },
      { status: 500 }
    );
  }
}
