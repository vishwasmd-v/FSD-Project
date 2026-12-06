import { NextRequest } from 'next/server';
import { runControllerChain } from '@/lib/server/controllerRunner';
import familyController from '@backend/controllers/familyController';
import { protect } from '@backend/middleware/authMiddleware';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  return runControllerChain([protect, familyController.getFamilyMemberById], req, { id: params.id });
}

export async function PUT(req: NextRequest, { params }: { params: { id: string } }) {
  return runControllerChain([protect, familyController.updateFamilyMember], req, { id: params.id });
}

export async function DELETE(req: NextRequest, { params }: { params: { id: string } }) {
  return runControllerChain([protect, familyController.deleteFamilyMember], req, { id: params.id });
}
