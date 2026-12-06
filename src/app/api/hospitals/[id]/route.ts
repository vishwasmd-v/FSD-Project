import { NextRequest } from 'next/server';
import { runControllerChain } from '@/lib/server/controllerRunner';
import hospitalController from '@backend/controllers/hospitalController';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  return runControllerChain([hospitalController.getHospitalById], req, { id: params.id });
}
