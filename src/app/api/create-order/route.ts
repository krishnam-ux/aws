import { NextResponse } from 'next/server';
import { isSameOriginRequest } from '@/lib/collaborationSecurity';
import { checkRateLimit, getClientIp } from '@/lib/rateLimit';
import {
  classifyRazorpayError,
  createRazorpayOrder,
  getRazorpayCredentials,
} from '@/lib/razorpay';

export const dynamic = 'force-dynamic';

/**
 * POST /api/create-order
 * Creates a Razorpay order via the official Node.js SDK.
 * Request:  { amount (integer paise >= 100), currency?, receipt? }
 * Response: { order_id, amount, currency, key_id }
 */
export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: 'Invalid request origin.' }, { status: 403 });
  }

  const ip = getClientIp(request);
  const rl = checkRateLimit(`rzp_create_order:${ip}`, {
    maxRequests: 20,
    windowMs: 60 * 1000,
  });
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Too many order requests. Please wait a moment.' },
      { status: 429, headers: { 'Retry-After': String(rl.retryAfter || 60) } }
    );
  }

  let body: { amount?: unknown; currency?: unknown; receipt?: unknown };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const amount = Number(body?.amount);
  if (!Number.isInteger(amount) || amount < 100) {
    return NextResponse.json(
      { error: 'Invalid amount. Minimum amount is 100 paise (INR 1.00).' },
      { status: 400 }
    );
  }

  const currency = typeof body?.currency === 'string' && body.currency.trim()
    ? body.currency.trim().toUpperCase()
    : 'INR';
  const receipt = typeof body?.receipt === 'string' && body.receipt.trim()
    ? body.receipt.trim().slice(0, 40)
    : `rcpt_${Date.now()}`;

  try {
    const order = await createRazorpayOrder({ amount, currency, receipt });
    const creds = getRazorpayCredentials();

    return NextResponse.json(
      {
        order_id: order.order_id,
        amount: order.amount,
        currency: order.currency,
        key_id: creds.keyId || undefined,
      },
      { status: 200, headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err) {
    const classified = classifyRazorpayError(err);
    return NextResponse.json(
      { error: classified.message },
      { status: classified.status, headers: { 'Cache-Control': 'no-store' } }
    );
  }
}
