import { NextResponse } from 'next/server';
import { isSameOriginRequest } from '@/lib/collaborationSecurity';
import { checkRateLimit, getClientIp } from '@/lib/rateLimit';
import {
  IC27_SESSION_COOKIE,
  ServiceError,
  verifyParticipantOtp,
} from '@/lib/innovationChallengeService';

export const dynamic = 'force-dynamic';

function extractCookieToken(request: Request, name: string): string | null {
  const cookieHeader = request.headers.get('cookie') || '';
  const regex = new RegExp(`(?:^|;\\s*)${name}=([^;]+)`);
  const match = cookieHeader.match(regex);
  return match?.[1] ? decodeURIComponent(match[1].trim()) : null;
}

export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: 'Invalid request origin.' }, { status: 403 });
  }

  const ip = getClientIp(request);
  const rl = checkRateLimit(`ic27_otp_verify:${ip}`, {
    maxRequests: 25,
    windowMs: 60 * 1000,
    blockDurationMs: 2 * 60 * 1000,
  });
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Too many verification attempts. Please wait before trying again.' },
      { status: 429, headers: { 'Retry-After': String(rl.retryAfter || 60) } }
    );
  }

  let body: { slot?: unknown; registrationId?: unknown; otp?: unknown };
  try {
    body = (await request.json()) as { slot?: unknown; registrationId?: unknown; otp?: unknown };
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const slot = Number(body?.slot);
  if (![1, 2, 3].includes(slot)) {
    return NextResponse.json({ error: 'Participant slot must be 1, 2, or 3.' }, { status: 400 });
  }

  const registrationId =
    (typeof body?.registrationId === 'string' && body.registrationId) ||
    extractCookieToken(request, 'ic27_reg_id') ||
    '';
  const sessionToken = extractCookieToken(request, IC27_SESSION_COOKIE);

  try {
    const result = await verifyParticipantOtp({
      registrationId,
      sessionToken,
      slot: slot as 1 | 2 | 3,
      otp: typeof body?.otp === 'string' ? body.otp : '',
      ipAddress: ip,
    });

    return NextResponse.json(
      {
        success: true,
        verified: true,
        session: result.publicView,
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
      { error: 'Unable to verify code right now.' },
      { status: 500, headers: { 'Cache-Control': 'no-store' } }
    );
  }
}
