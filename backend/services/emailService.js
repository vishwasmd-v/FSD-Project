/**
 * MediWise Healthcare Platform
 * Transactional Email Verification Service (Gmail SMTP via Nodemailer & Resend REST API)
 *
 * Security & Compliance Rules:
 * - SMTP_USER / SMTP_PASS / RESEND_API_KEY live strictly on the server via environment variables.
 * - Never logs plaintext OTP codes, passwords, or API credentials.
 */

const nodemailer = require('nodemailer');

function escapeHtml(value) {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

class EmailService {
  constructor() {
    this.customTransport = null;
  }

  /**
   * Inject mock transport exclusively for automated integration tests.
   */
  setTransportForTesting(transportFn) {
    this.customTransport = transportFn;
  }

  clearTestingTransport() {
    this.customTransport = null;
  }

  getSmtpConfig() {
    const user = (process.env.SMTP_USER || process.env.GMAIL_USER || '').trim();
    const rawPass = (process.env.SMTP_PASS || process.env.GMAIL_APP_PASSWORD || '').trim();
    const pass = rawPass.replace(/\s+/g, '');

    if (
      !user ||
      !pass ||
      user.includes('your_') ||
      pass.includes('your_') ||
      pass.includes('placeholder')
    ) {
      return null;
    }

    const host = (process.env.SMTP_HOST || 'smtp.gmail.com').trim();
    const port = parseInt(process.env.SMTP_PORT || '465', 10);
    const secure = process.env.SMTP_SECURE ? process.env.SMTP_SECURE === 'true' : port === 465;
    const from = (process.env.SMTP_FROM || `MediWise <${user}>`).trim();

    return { host, port, secure, user, pass, from };
  }

  getResendConfig() {
    const apiKey = (process.env.RESEND_API_KEY || '').trim();
    const from = (process.env.EMAIL_FROM || 'MediWise <onboarding@resend.dev>').trim();

    if (
      !apiKey ||
      apiKey.includes('your_') ||
      apiKey.includes('placeholder')
    ) {
      return null;
    }

    return { apiKey, from };
  }

  getConfig() {
    return this.getResendConfig();
  }

  /**
   * Sends a 6-digit email verification OTP via Resend API
   * @param {{ to: string, fullName?: string, otp: string, expiresMinutes?: number }} payload
   */
  async sendOtpEmail({ to, fullName, otp, expiresMinutes = 5 }) {
    const recipient = String(to || '').trim().toLowerCase();
    const safeName = escapeHtml(fullName ? fullName.trim() : 'there');
    const subject = 'Your MediWise Email Verification Code';

    const text = [
      `Hello ${fullName ? fullName.trim() : 'there'},`,
      '',
      `Your MediWise email verification code is: ${otp}`,
      '',
      `This code will expire in ${expiresMinutes} minutes.`,
      'Do not share this code with anyone. If you did not create a MediWise account, you can safely ignore this email.',
      '',
      'MediWise Healthcare Platform',
    ].join('\n');

    const html = `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; background-color: #f8fafc; color: #0f172a;">
        <div style="background-color: #ffffff; border: 1px solid #e2e8f0; border-radius: 16px; padding: 28px;">
          <div style="margin-bottom: 18px;">
            <span style="display: inline-block; font-size: 20px; font-weight: 700; color: #0084c7;">MediWise</span>
            <span style="display: block; font-size: 12px; color: #64748b; margin-top: 2px;">Smarter Healthcare, Healthier You.</span>
          </div>
          <h1 style="font-size: 18px; font-weight: 700; color: #0f172a; margin: 0 0 12px;">Verify your email address</h1>
          <p style="font-size: 14px; line-height: 1.6; color: #334155; margin: 0 0 18px;">
            Hello ${safeName},<br />
            Enter the 6-digit verification code below to activate your MediWise account:
          </p>
          <div style="background-color: #f0f9ff; border: 1px solid #bae6fd; border-radius: 12px; padding: 16px; text-align: center; margin: 0 0 18px;">
            <span style="font-size: 30px; font-weight: 800; letter-spacing: 6px; color: #0a4874; font-family: ui-monospace, SFMono-Regular, Menlo, monospace;">${escapeHtml(otp)}</span>
          </div>
          <p style="font-size: 13px; line-height: 1.5; color: #475569; margin: 0 0 10px;">
            This verification code expires in <strong>${Number(expiresMinutes)} minutes</strong>.
          </p>
          <p style="font-size: 12px; line-height: 1.5; color: #64748b; margin: 0;">
            For your security, never share this code with anyone. If you did not request a MediWise account, you can ignore this email.
          </p>
        </div>
      </div>
    `.trim();

    if (typeof this.customTransport === 'function') {
      const result = await this.customTransport({
        to: recipient,
        from: (process.env.EMAIL_FROM || 'MediWise <onboarding@resend.dev>').trim(),
        subject,
        text,
        html,
        otp,
        expiresMinutes,
      });
      return {
        success: true,
        provider: 'test_transport',
        messageId: result?.id || `test_email_${Date.now()}`,
      };
    }

    const smtpConfig = this.getSmtpConfig();
    if (smtpConfig) {
      try {
        const transporter = nodemailer.createTransport({
          host: smtpConfig.host,
          port: smtpConfig.port,
          secure: smtpConfig.secure,
          auth: {
            user: smtpConfig.user,
            pass: smtpConfig.pass,
          },
        });
        const info = await transporter.sendMail({
          from: smtpConfig.from,
          to: recipient,
          subject,
          text,
          html,
        });
        return {
          success: true,
          provider: 'smtp',
          messageId: info?.messageId || null,
        };
      } catch (smtpError) {
        console.error('[EmailService] SMTP error sending OTP email:', smtpError.message);
        return {
          success: false,
          statusCode: 502,
          message: 'Unable to send verification email via SMTP. Please verify server email configuration.',
        };
      }
    }

    const config = this.getResendConfig();
    if (!config) {
      return {
        success: false,
        notConfigured: true,
        statusCode: 503,
        message: 'Email verification service is not configured on the server. Please configure Gmail SMTP (SMTP_USER/SMTP_PASS) or Resend.',
      };
    }

    const testApiUrl = String(process.env.RESEND_TEST_API_URL || '').trim();
    const endpoint =
      process.env.VERCEL !== '1' &&
      testApiUrl.startsWith('http://127.0.0.1:')
        ? testApiUrl
        : 'https://api.resend.com/emails';

    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${config.apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: config.from,
          to: [recipient],
          subject,
          html,
          text,
        }),
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        const providerError =
          data?.message || data?.error || `Resend returned HTTP ${response.status}`;
        console.error('[EmailService] Resend API rejection:', response.status, providerError);
        return {
          success: false,
          statusCode: response.status >= 400 && response.status < 500 ? 400 : 502,
          message: `Failed to send verification email: ${providerError}`,
        };
      }

      return {
        success: true,
        provider: 'resend',
        messageId: data?.id || null,
      };
    } catch (error) {
      console.error('[EmailService] Network error sending OTP email:', error.message);
      return {
        success: false,
        statusCode: 502,
        message: 'Unable to reach the email delivery service. Please try again shortly.',
      };
    }
  }
}

module.exports = new EmailService();
