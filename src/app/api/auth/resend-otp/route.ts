import { NextRequest } from 'next/server';
import { runControllerChain } from '@/lib/server/controllerRunner';
import authController from '@backend/controllers/authController';
import { validateResendOtp } from '@backend/middleware/validationMiddleware';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  return runControllerChain([validateResendOtp, authController.resendEmailOtp], req, {}, {
    rateLimit: { bucket: 'auth_resend_otp', max: 15 },
  });
}
