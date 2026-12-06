import { NextRequest } from 'next/server';
import { runControllerChain } from '@/lib/server/controllerRunner';
import appointmentController from '@backend/controllers/appointmentController';
import { protect } from '@backend/middleware/authMiddleware';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  return runControllerChain([protect, appointmentController.getAppointments], req);
}

export async function POST(req: NextRequest) {
  return runControllerChain([protect, appointmentController.createAppointment], req);
}
