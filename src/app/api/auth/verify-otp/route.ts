import { NextRequest } from 'next/server';
import { runControllerChain } from '@/lib/server/controllerRunner';
import authController from '@backend/controllers/authController';
import { validateVerifyOtp } from '@backend/middleware/validationMiddleware';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  return runControllerChain([validateVerifyOtp, authController.verifyEmailOtp], req, {}, {
    rateLimit: { bucket: 'auth_verify_otp', max: 20 },
  });
}
