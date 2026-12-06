import { NextRequest } from 'next/server';
import { runControllerChain } from '@/lib/server/controllerRunner';
import hospitalController from '@backend/controllers/hospitalController';
import { protect, authorize } from '@backend/middleware/authMiddleware';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  return runControllerChain(
    [protect, authorize('hospital_admin'), hospitalController.syncGooglePlaces],
    req,
    { id: params.id }
  );
}
