import { NextResponse } from 'next/server';
import {
  getAuthorizedSession,
  IC27_SESSION_COOKIE,
  ServiceError,
  toPublicConfirmationView,
} from '@/lib/innovationChallengeService';

export const dynamic = 'force-dynamic';

function extractCookieToken(request: Request, name: string): string | null {
  const cookieHeader = request.headers.get('cookie') || '';
  const regex = new RegExp(`(?:^|;\\s*)${name}=([^;]+)`);
  const match = cookieHeader.match(regex);
  return match?.[1] ? decodeURIComponent(match[1].trim()) : null;
}

/**
 * Authoritative read-only status check used after Razorpay checkout closes.
 * Frontend callbacks are NEVER trusted as proof of payment — only the verified
 * server-side webhook transitions status to CONFIRMED.
 */
export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const registrationId =
      url.searchParams.get('registrationId') ||
      extractCookieToken(request, 'ic27_reg_id') ||
      '';
    const sessionToken = extractCookieToken(request, IC27_SESSION_COOKIE);

    const reg = await getAuthorizedSession(registrationId, sessionToken);

    if (reg.status === 'CONFIRMED') {
      return NextResponse.json(
        {
          state: 'CONFIRMED',
          paymentStatus: reg.paymentStatus === 'CAPTURED' ? 'VERIFIED' : 'COMPLETE',
          confirmation: toPublicConfirmationView(reg),
        },
        { headers: { 'Cache-Control': 'no-store' } }
      );
    }

    return NextResponse.json(
      {
        state: reg.status,
        paymentStatus: reg.paymentStatus === 'FAILED' ? 'FAILED' : 'PENDING',
        registrationCode: reg.registrationCode,
      },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err) {
    if (err instanceof ServiceError) {
      return NextResponse.json(
        { error: err.message, code: err.code },
        { status: err.statusCode, headers: { 'Cache-Control': 'no-store' } }
      );
    }
    return NextResponse.json(
      { error: 'Unable to check payment status.' },
      { status: 500, headers: { 'Cache-Control': 'no-store' } }
    );
  }
}
