import { NextRequest } from 'next/server';
import { runControllerChain } from '@/lib/server/controllerRunner';
import familyController from '@backend/controllers/familyController';
import { protect } from '@backend/middleware/authMiddleware';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  return runControllerChain([protect, familyController.getFamilyMembers], req);
}

export async function POST(req: NextRequest) {
  return runControllerChain([protect, familyController.createFamilyMember], req);
}
