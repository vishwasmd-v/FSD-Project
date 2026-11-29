import { NextResponse } from "next/server";

export async function GET() {
  return NextResponse.json(
    {
      success: false,
      message: "In-memory mock hospital API has been retired. Use the live MySQL-backed Express endpoint (/api/hospitals).",
    },
    { status: 410 }
  );
}

export async function POST() {
  return NextResponse.json(
    {
      success: false,
      message: "In-memory cost simulation API has been retired. Verified pricing is served from MySQL.",
    },
    { status: 410 }
  );
}
