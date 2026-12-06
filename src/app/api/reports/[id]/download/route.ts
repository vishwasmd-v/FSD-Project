import { NextRequest } from 'next/server';
import { runControllerChain } from '@/lib/server/controllerRunner';
import reportController from '@backend/controllers/reportController';
import { protect } from '@backend/middleware/authMiddleware';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  return runControllerChain([protect, reportController.downloadReportFile], req, { id: params.id });
}
