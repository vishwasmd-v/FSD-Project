import { NextRequest } from 'next/server';
import { runControllerChain } from '@/lib/server/controllerRunner';
import appointmentController from '@backend/controllers/appointmentController';
import { protect } from '@backend/middleware/authMiddleware';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  return runControllerChain([protect, appointmentController.getAppointmentById], req, { id: params.id });
}

export async function PUT(req: NextRequest, { params }: { params: { id: string } }) {
  return runControllerChain([protect, appointmentController.updateAppointment], req, { id: params.id });
}

export async function DELETE(req: NextRequest, { params }: { params: { id: string } }) {
  return runControllerChain([protect, appointmentController.deleteAppointment], req, { id: params.id });
}
