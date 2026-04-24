import { NextRequest, NextResponse } from "next/server";
import { processBfhlPayload } from "@/lib/bfhl";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

export async function OPTIONS() {
  return new NextResponse(null, {
    status: 204,
    headers: CORS_HEADERS,
  });
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const response = processBfhlPayload(body);

    return NextResponse.json(response, {
      status: 200,
      headers: CORS_HEADERS,
    });
  } catch {
    return NextResponse.json(
      {
        error: 'Invalid JSON payload. Expected: { "data": ["A->B", "B->C"] }',
      },
      {
        status: 400,
        headers: CORS_HEADERS,
      },
    );
  }
}
