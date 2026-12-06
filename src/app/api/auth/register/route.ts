import { NextRequest } from 'next/server';
import { runControllerChain } from '@/lib/server/controllerRunner';
import authController from '@backend/controllers/authController';
import { validateRegister } from '@backend/middleware/validationMiddleware';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  return runControllerChain([validateRegister, authController.register], req, {}, {
    rateLimit: { bucket: 'auth_register', max: 20 },
  });
}
