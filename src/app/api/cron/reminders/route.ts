import { NextRequest, NextResponse } from 'next/server';
import reminderScheduler from '@backend/services/reminderScheduler';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

/**
 * Scheduled 24-Hour Appointment SMS Dispatcher
 * Invoked by Vercel Schedules / Cron using CRON_SECRET Bearer auth.
 */
async function handleScheduledDispatch(req: NextRequest) {
  const cronSecret = (process.env.CRON_SECRET || '').trim();
  const authHeader = req.headers.get('authorization') || '';

  if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json(
      { success: false, message: 'Unauthorized cron execution.' },
      { status: 401 }
    );
  }

  try {
    const summary = await reminderScheduler.processDueReminders(50);
    return NextResponse.json({
      success: true,
      executedAt: new Date().toISOString(),
      summary,
    });
  } catch (err: any) {
    console.error('Scheduled SMS reminder dispatch error:', err);
    return NextResponse.json(
      { success: false, message: err?.message || 'Failed to dispatch due reminders.' },
      { status: 500 }
    );
  }
}

export async function GET(req: NextRequest) {
  return handleScheduledDispatch(req);
}

export async function POST(req: NextRequest) {
  return handleScheduledDispatch(req);
}
