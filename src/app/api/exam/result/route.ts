import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

export async function GET(_request: Request) {
  return NextResponse.json(
    { error: 'Student access to results is disabled. Results are communicated exclusively by email.' },
    { status: 403 }
  );
}

export async function POST(_request: Request) {
  return NextResponse.json(
    { error: 'Student access to results is disabled. Results are communicated exclusively by email.' },
    { status: 403 }
  );
}
