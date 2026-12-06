import { NextRequest } from 'next/server';
import { runControllerChain } from '@/lib/server/controllerRunner';
import appointmentController from '@backend/controllers/appointmentController';
import { protect } from '@backend/middleware/authMiddleware';

export const dynamic = 'force-dynamic';

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  return runControllerChain([protect, appointmentController.cancelAppointment], req, { id: params.id });
}
