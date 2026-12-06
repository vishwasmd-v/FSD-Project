/**
 * MediWise Healthcare Platform
 * Automated SMS Reminder Provider Service (MSG91 + Indian TRAI DLT)
 * Module: Task 3
 *
 * Security & Compliance Rules:
 * - MSG91 credentials (MSG91_AUTH_KEY, MSG91_SENDER_ID, MSG91_DLT_TE_ID) live ONLY on backend.
 * - Enforces Indian TRAI DLT Template ID & 6-char Sender ID before dispatch.
 * - Normalizes and validates 10-digit Indian mobile numbers (91XXXXXXXXXX).
 */

const https = require('https');

class SmsService {
  constructor() {
    this.customTransport = null;
  }

  /**
   * Validates and normalizes an Indian mobile number to 91XXXXXXXXXX format
   * @param {string} rawPhone
   * @returns {string|null} Normalized 12-digit MSISDN or null if invalid
   */
  normalizeIndianMobile(rawPhone) {
    if (!rawPhone) return null;
    const digits = String(rawPhone).replace(/[\s\-()]/g, '').replace(/^\+/, '');
    if (/^[6-9]\d{9}$/.test(digits)) {
      return `91${digits}`;
    }
    if (/^0[6-9]\d{9}$/.test(digits)) {
      return `91${digits.slice(1)}`;
    }
    if (/^91[6-9]\d{9}$/.test(digits)) {
      return digits;
    }
    return null;
  }

  getConfig() {
    const authKey = (process.env.MSG91_AUTH_KEY || '').trim();
    const senderId = (process.env.MSG91_SENDER_ID || 'MEDWIS').trim().toUpperCase();
    const dltTemplateId = (process.env.MSG91_DLT_TE_ID || '').trim();
    const dltPeId = (process.env.MSG91_PE_ID || '').trim();
    const dryRun = process.env.SMS_DRY_RUN === 'true';

    return {
      authKey,
      senderId,
      dltTemplateId,
      dltPeId,
      dryRun,
      isConfigured: Boolean(
        authKey &&
          authKey !== 'your_msg91_auth_key_here' &&
          dltTemplateId &&
          dltTemplateId !== 'your_approved_dlt_template_id_here' &&
          /^[A-Z0-9]{4,6}$/.test(senderId)
      )
    };
  }

  setTransportForTesting(fn) {
    this.customTransport = fn;
  }

  /**
   * Builds DLT-compliant SMS reminder copy
   */
  buildReminderMessage({ patientName, doctorName, hospitalName, appointmentDate, timeSlot }) {
    return `MediWise Reminder: Dear ${patientName}, your appointment with ${doctorName} at ${hospitalName} is scheduled on ${appointmentDate} at ${timeSlot}. Reply/visit portal to reschedule.`;
  }

  /**
   * Sends a DLT-compliant SMS reminder via MSG91 Flow v5 API
   */
  async sendAppointmentReminder({
    phone,
    patientName,
    doctorName,
    hospitalName,
    appointmentDate,
    timeSlot
  }) {
    const normalizedMobile = this.normalizeIndianMobile(phone);
    if (!normalizedMobile) {
      return {
        success: false,
        provider: 'MSG91',
        error: 'Invalid or unverified Indian mobile number. Expected 10-digit number starting with 6-9.'
      };
    }

    const cfg = this.getConfig();
    const messageBody = this.buildReminderMessage({
      patientName,
      doctorName,
      hospitalName,
      appointmentDate,
      timeSlot
    });

    // Optional dry-run mode ONLY when explicitly enabled in backend env
    if (cfg.dryRun) {
      return {
        success: true,
        provider: 'MSG91_DRY_RUN',
        messageId: `dryrun_${Date.now()}`,
        dltTemplateId: cfg.dltTemplateId || 'DLT_SANDBOX',
        recipient: normalizedMobile,
        message: messageBody
      };
    }

    if (!cfg.isConfigured && !this.customTransport) {
      return {
        success: false,
        provider: 'MSG91',
        dltTemplateId: cfg.dltTemplateId || null,
        error: 'MSG91 DLT configuration incomplete (MSG91_AUTH_KEY and MSG91_DLT_TE_ID required on backend).'
      };
    }

    const payload = {
      template_id: cfg.dltTemplateId || 'DLT_TEST_TEMPLATE',
      sender: cfg.senderId,
      short_url: '0',
      mobiles: normalizedMobile,
      var1: patientName,
      var2: doctorName,
      var3: hospitalName,
      var4: `${appointmentDate} ${timeSlot}`,
      ...(cfg.dltPeId ? { pe_id: cfg.dltPeId } : {})
    };

    try {
      const response = this.customTransport
        ? await this.customTransport(payload, cfg)
        : await this._postToMsg91(payload, cfg.authKey);

      if (response && (response.type === 'success' || response.request_id || response.messageId)) {
        return {
          success: true,
          provider: 'MSG91',
          messageId: response.request_id || response.messageId || `msg91_${Date.now()}`,
          dltTemplateId: payload.template_id,
          recipient: normalizedMobile,
          message: messageBody
        };
      }

      return {
        success: false,
        provider: 'MSG91',
        dltTemplateId: payload.template_id,
        error: response?.message || 'MSG91 rejected the SMS request.'
      };
    } catch (err) {
      return {
        success: false,
        provider: 'MSG91',
        dltTemplateId: payload.template_id,
        error: `MSG91 dispatch failed: ${err.message}`
      };
    }
  }

  _postToMsg91(payload, authKey) {
    return new Promise((resolve, reject) => {
      const data = JSON.stringify(payload);
      const req = https.request(
        'https://control.msg91.com/api/v5/flow/',
        {
          method: 'POST',
          headers: {
            authkey: authKey,
            'Content-Type': 'application/json',
            'Content-Length': Buffer.byteLength(data)
          },
          timeout: 10000
        },
        (res) => {
          let body = '';
          res.on('data', (chunk) => (body += chunk));
          res.on('end', () => {
            try {
              const parsed = JSON.parse(body || '{}');
              if (res.statusCode >= 200 && res.statusCode < 300) {
                resolve(parsed);
              } else {
                reject(new Error(parsed.message || `HTTP ${res.statusCode}`));
              }
            } catch (e) {
              reject(new Error(`Invalid MSG91 JSON response (HTTP ${res.statusCode})`));
            }
          });
        }
      );

      req.on('timeout', () => {
        req.destroy(new Error('MSG91 request timed out'));
      });
      req.on('error', reject);
      req.write(data);
      req.end();
    });
  }
}

module.exports = new SmsService();
