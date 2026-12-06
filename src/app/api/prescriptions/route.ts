import { NextRequest } from 'next/server';
import { runControllerChain } from '@/lib/server/controllerRunner';
import prescriptionController from '@backend/controllers/prescriptionController';
import { protect } from '@backend/middleware/authMiddleware';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  return runControllerChain([protect, prescriptionController.getPrescriptions], req);
}

export async function POST(req: NextRequest) {
  return runControllerChain([protect, prescriptionController.createPrescription], req);
}
