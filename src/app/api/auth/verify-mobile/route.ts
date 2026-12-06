import { NextRequest } from 'next/server';
import { runControllerChain } from '@/lib/server/controllerRunner';
import authController from '@backend/controllers/authController';
import { protect } from '@backend/middleware/authMiddleware';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  return runControllerChain([protect, authController.verifyMobile], req);
}
