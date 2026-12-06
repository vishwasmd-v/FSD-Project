import { NextResponse } from 'next/server';
import { testConnection } from '@backend/config/db';
import { isBlobConfigured } from '@backend/services/storageService';

export const dynamic = 'force-dynamic';

export async function GET() {
  const dbStatus = await testConnection();

  return NextResponse.json(
    {
      success: dbStatus.success,
      service: 'MediWise Vercel Serverless API',
      timestamp: new Date().toISOString(),
      storage: isBlobConfigured() ? 'vercel_blob' : 'not_configured',
      database: {
        dialect: dbStatus.dialect || 'postgresql',
        status: dbStatus.success ? 'connected' : 'disconnected',
        serverVersion: dbStatus.serverVersion || null,
      },
    },
    { status: dbStatus.success ? 200 : 503 }
  );
}
