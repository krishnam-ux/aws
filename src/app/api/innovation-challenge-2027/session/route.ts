import { NextResponse } from 'next/server';
import {
  getAuthorizedSession,
  IC27_SESSION_COOKIE,
  ServiceError,
  toPublicSessionView,
} from '@/lib/innovationChallengeService';

export const dynamic = 'force-dynamic';

function extractCookieToken(request: Request, name: string): string | null {
  const cookieHeader = request.headers.get('cookie') || '';
  const regex = new RegExp(`(?:^|;\\s*)${name}=([^;]+)`);
  const match = cookieHeader.match(regex);
  return match?.[1] ? decodeURIComponent(match[1].trim()) : null;
}

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const queryId = url.searchParams.get('registrationId');
    const cookieId = extractCookieToken(request, 'ic27_reg_id');
    const sessionToken = extractCookieToken(request, IC27_SESSION_COOKIE);
    const registrationId = queryId || cookieId;

    if (!registrationId || !sessionToken) {
      return NextResponse.json(
        { session: null },
        { headers: { 'Cache-Control': 'no-store' } }
      );
    }

    const reg = await getAuthorizedSession(registrationId, sessionToken);
    const publicView = await toPublicSessionView(reg);
    return NextResponse.json(
      { session: publicView },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err) {
    if (err instanceof ServiceError) {
      return NextResponse.json(
        { session: null },
        { status: err.statusCode === 403 ? 403 : 200, headers: { 'Cache-Control': 'no-store' } }
      );
    }
    return NextResponse.json(
      { session: null },
      { status: 500, headers: { 'Cache-Control': 'no-store' } }
    );
  }
}
