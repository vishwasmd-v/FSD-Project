import { NextRequest } from 'next/server';
import { runControllerChain } from '@/lib/server/controllerRunner';
import authController from '@backend/controllers/authController';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  return runControllerChain([authController.logout], req);
}
