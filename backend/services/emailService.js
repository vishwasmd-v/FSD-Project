/**
 * MediWise Healthcare Platform
 * Transactional Email Verification Service (Resend REST API)
 *
 * Security & Compliance Rules:
 * - RESEND_API_KEY and EMAIL_FROM live strictly on the server via environment variables.
 * - Never logs plaintext OTP codes, passwords, or API credentials.
 */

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

  getConfig() {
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

    const config = this.getConfig();
    if (!config) {
      return {
        success: false,
        notConfigured: true,
        statusCode: 503,
        message: 'Email verification service is not configured on the server (RESEND_API_KEY missing). Please contact support.',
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
