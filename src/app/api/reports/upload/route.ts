import { NextRequest } from 'next/server';
import { runControllerChain } from '@/lib/server/controllerRunner';
import reportController from '@backend/controllers/reportController';
import { protect } from '@backend/middleware/authMiddleware';

export const dynamic = 'force-dynamic';
export const maxDuration = 120;

export async function POST(req: NextRequest) {
  return runControllerChain([protect, reportController.uploadReport], req);
}
