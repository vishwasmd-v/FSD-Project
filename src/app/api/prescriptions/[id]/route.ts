import { NextRequest } from 'next/server';
import { runControllerChain } from '@/lib/server/controllerRunner';
import prescriptionController from '@backend/controllers/prescriptionController';
import { protect } from '@backend/middleware/authMiddleware';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  return runControllerChain([protect, prescriptionController.getPrescriptionById], req, { id: params.id });
}

export async function PUT(req: NextRequest, { params }: { params: { id: string } }) {
  return runControllerChain([protect, prescriptionController.updatePrescription], req, { id: params.id });
}

export async function DELETE(req: NextRequest, { params }: { params: { id: string } }) {
  return runControllerChain([protect, prescriptionController.deletePrescription], req, { id: params.id });
}
