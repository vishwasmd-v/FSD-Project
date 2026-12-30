/**
 * MediWise Healthcare Platform
 * 24-Hour Appointment SMS Reminder Scheduler & MySQL Job Queue
 * Module: Task 3
 *
 * Responsibilities:
 * - Calculates reminder time = 24 hours before appointment date/time (IST +05:30).
 * - Upserts one unique '24_hour_reminder' row per appointment (prevents duplicates).
 * - Reschedules or cancels reminders automatically when appointments change.
 * - Polls MySQL notifications queue and dispatches due reminders atomically via MSG91.
 */

const { query, isPostgres } = require('../config/db');
const smsService = require('./smsService');

let schedulerTimer = null;

function formatUtcDateTime(dateObj) {
  if (isPostgres()) {
    return dateObj.toISOString();
  }
  return dateObj.toISOString().slice(0, 19).replace('T', ' ');
}

/**
 * Parses YYYY-MM-DD and "10:15 AM" (IST +05:30) into UTC Date object
 */
function parseAppointmentDateTime(dateStr, timeSlot = '09:00 AM') {
  const cleanDate = String(dateStr || '').trim().substring(0, 10);
  const match = String(timeSlot || '09:00 AM').trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)?$/i);

  let hours = 9;
  let minutes = 0;
  if (match) {
    hours = parseInt(match[1], 10);
    minutes = parseInt(match[2], 10);
    const period = (match[3] || '').toUpperCase();
    if (period === 'PM' && hours < 12) hours += 12;
    if (period === 'AM' && hours === 12) hours = 0;
  }

  const hh = String(hours).padStart(2, '0');
  const mm = String(minutes).padStart(2, '0');
  const isoIst = `${cleanDate}T${hh}:${mm}:00+05:30`;
  const dt = new Date(isoIst);
  return isNaN(dt.getTime()) ? new Date(Date.now() + 86400000) : dt;
}

/**
 * Computes the 24-hour-prior trigger timestamp for an appointment
 */
function compute24HourReminderTime(appointmentDate, timeSlot) {
  const aptDt = parseAppointmentDateTime(appointmentDate, timeSlot);
  const reminderDt = new Date(aptDt.getTime() - 24 * 60 * 60 * 1000);
  // If appointment is already within 24 hours (and in the future), trigger immediately on next tick
  const now = new Date();
  if (reminderDt < now && aptDt > now) {
    return now;
  }
  return reminderDt;
}

/**
 * Schedules or updates the 24-hour SMS reminder in MySQL `notifications` table.
 * Enforces SMS consent, verified phone, and deduplication via UNIQUE(appointment_id, notification_type).
 */
async function scheduleAppointmentReminder({
  appointmentId,
  userId,
  patientName,
  doctorName,
  hospitalName,
  appointmentDate,
  timeSlot,
  status,
  reminderEnabled,
  smsConsent,
  patientMobile,
  scheduledTimeOverride = null
}) {
  if (!appointmentId || !userId) return { scheduled: false, reason: 'Missing appointment/user ID' };

  if (status === 'Cancelled' || status === 'Completed' || !reminderEnabled || !smsConsent) {
    await cancelAppointmentReminder(appointmentId);
    return {
      scheduled: false,
      reason: !smsConsent ? 'SMS consent not granted' : 'Reminders disabled or appointment not active'
    };
  }

  const normalizedPhone = smsService.normalizeIndianMobile(patientMobile);
  if (!normalizedPhone) {
    await cancelAppointmentReminder(appointmentId);
    return { scheduled: false, reason: 'Verified 10-digit Indian mobile number required for SMS reminder' };
  }

  const scheduledDateObj = scheduledTimeOverride
    ? new Date(scheduledTimeOverride)
    : compute24HourReminderTime(appointmentDate, timeSlot);
  const scheduledStr = formatUtcDateTime(scheduledDateObj);

  const cfg = smsService.getConfig();
  const message = smsService.buildReminderMessage({
    patientName,
    doctorName,
    hospitalName,
    appointmentDate,
    timeSlot
  });

  const upsertParams = [
    userId,
    appointmentId,
    normalizedPhone,
    scheduledStr,
    message,
    cfg.dltTemplateId || null
  ];

  if (isPostgres()) {
    await query(
      `INSERT INTO notifications (
        user_id, appointment_id, notification_type, channel, recipient_phone,
        scheduled_time, status, message, provider, dlt_template_id, attempts, last_error, sent_at
      ) VALUES (?, ?, '24_hour_reminder', 'sms', ?, ?, 'pending', ?, 'MSG91', ?, 0, NULL, NULL)
      ON CONFLICT (appointment_id, notification_type) DO UPDATE SET
        recipient_phone = EXCLUDED.recipient_phone,
        scheduled_time = EXCLUDED.scheduled_time,
        status = 'pending',
        message = EXCLUDED.message,
        dlt_template_id = EXCLUDED.dlt_template_id,
        last_error = NULL,
        sent_at = NULL,
        updated_at = NOW()`,
      upsertParams
    );
  } else {
    await query(
      `INSERT INTO notifications (
        user_id, appointment_id, notification_type, channel, recipient_phone,
        scheduled_time, status, message, provider, dlt_template_id, attempts, last_error, sent_at
      ) VALUES (?, ?, '24_hour_reminder', 'sms', ?, ?, 'pending', ?, 'MSG91', ?, 0, NULL, NULL)
      ON DUPLICATE KEY UPDATE
        recipient_phone = VALUES(recipient_phone),
        scheduled_time = VALUES(scheduled_time),
        status = 'pending',
        message = VALUES(message),
        dlt_template_id = VALUES(dlt_template_id),
        last_error = NULL,
        sent_at = NULL`,
      upsertParams
    );
  }

  return {
    scheduled: true,
    scheduledTime: scheduledStr,
    recipientPhone: normalizedPhone
  };
}

/**
 * Cancels pending/failed SMS reminders when an appointment is cancelled or deleted
 */
async function cancelAppointmentReminder(appointmentId, userId = null) {
  if (!appointmentId) return 0;
  let sql = `UPDATE notifications
     SET status = 'cancelled'
     WHERE appointment_id = ? AND notification_type = '24_hour_reminder' AND status IN ('pending', 'failed')`;
  const params = [appointmentId];
  if (userId !== null && userId !== undefined) {
    sql += ' AND user_id = ?';
    params.push(userId);
  }
  const [result] = await query(sql, params);
  return result.affectedRows || 0;
}

/**
 * Processes due 24-hour SMS reminders atomically (prevents duplicate sends)
 */
async function processDueReminders(limit = 25) {
  const nowStr = formatUtcDateTime(new Date());
  const [dueRows] = await query(
    `SELECT
       n.id, n.user_id, n.appointment_id, n.recipient_phone, n.scheduled_time, n.attempts,
       a.status AS apt_status, a.appointment_date, a.time_slot, a.doctor_name,
       a.sms_consent, a.reminder_enabled,
       fm.full_name AS patient_name,
       h.name AS hospital_name
     FROM notifications n
     JOIN appointments a ON n.appointment_id = a.id
     JOIN family_members fm ON a.member_id = fm.id
     JOIN hospitals h ON a.hospital_id = h.id
     WHERE n.status = 'pending'
       AND n.channel = 'sms'
       AND n.scheduled_time <= ?
     ORDER BY n.scheduled_time ASC
     LIMIT ?`,
    [nowStr, parseInt(limit, 10) || 25]
  );

  const summary = { checked: dueRows.length, sent: 0, failed: 0, cancelled: 0 };

  for (const job of dueRows) {
    // Atomic lock claim to prevent duplicate execution across workers
    const [claim] = await query(
      `UPDATE notifications SET status = 'processing' WHERE id = ? AND status = 'pending'`,
      [job.id]
    );
    if (!claim.affectedRows) continue;

    if (
      job.apt_status === 'Cancelled' ||
      job.apt_status === 'Completed' ||
      !job.sms_consent ||
      !job.reminder_enabled
    ) {
      await query(`UPDATE notifications SET status = 'cancelled' WHERE id = ?`, [job.id]);
      summary.cancelled++;
      continue;
    }

    const sendRes = await smsService.sendAppointmentReminder({
      phone: job.recipient_phone,
      patientName: job.patient_name,
      doctorName: job.doctor_name,
      hospitalName: job.hospital_name,
      appointmentDate: job.appointment_date,
      timeSlot: job.time_slot
    });

    if (sendRes.success) {
      await query(
        `UPDATE notifications
         SET status = 'sent',
             provider = ?,
             provider_message_id = ?,
             dlt_template_id = ?,
             attempts = attempts + 1,
             last_error = NULL,
             sent_at = ?
         WHERE id = ?`,
        [
          sendRes.provider,
          sendRes.messageId || null,
          sendRes.dltTemplateId || null,
          formatUtcDateTime(new Date()),
          job.id
        ]
      );
      summary.sent++;
    } else {
      await query(
        `UPDATE notifications
         SET status = 'failed',
             dlt_template_id = ?,
             attempts = attempts + 1,
             last_error = ?
         WHERE id = ?`,
        [sendRes.dltTemplateId || null, sendRes.error || 'SMS send error', job.id]
      );
      summary.failed++;
    }
  }

  return summary;
}

function startScheduler(intervalMs = parseInt(process.env.SMS_SCHEDULER_INTERVAL_MS || '60000', 10)) {
  if (schedulerTimer) return schedulerTimer;
  if (process.env.SMS_SCHEDULER_ENABLED === 'false') return null;

  schedulerTimer = setInterval(() => {
    processDueReminders().catch((err) => {
      console.warn('Reminder scheduler tick error:', err.message);
    });
  }, intervalMs);

  // Do not prevent test suites / scripts from exiting cleanly
  if (typeof schedulerTimer.unref === 'function') {
    schedulerTimer.unref();
  }
  return schedulerTimer;
}

function stopScheduler() {
  if (schedulerTimer) {
    clearInterval(schedulerTimer);
    schedulerTimer = null;
  }
}

module.exports = {
  parseAppointmentDateTime,
  compute24HourReminderTime,
  scheduleAppointmentReminder,
  cancelAppointmentReminder,
  processDueReminders,
  startScheduler,
  stopScheduler
};
