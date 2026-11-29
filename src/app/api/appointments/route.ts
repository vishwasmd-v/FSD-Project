import { NextResponse } from "next/server";

export async function GET() {
  return NextResponse.json(
    {
      success: false,
      message: "In-memory mock appointments API has been retired. Authenticated requests must use the Express + MySQL backend.",
    },
    { status: 410 }
  );
}

export async function POST() {
  return NextResponse.json(
    {
      success: false,
      message: "In-memory mock appointments API has been retired. Authenticated requests must use the Express + MySQL backend.",
    },
    { status: 410 }
  );
}
