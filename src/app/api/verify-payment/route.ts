import { NextResponse } from 'next/server';
import { isSameOriginRequest } from '@/lib/collaborationSecurity';
import { checkRateLimit, getClientIp } from '@/lib/rateLimit';
import { verifyRazorpayPaymentSignature } from '@/lib/razorpay';

export const dynamic = 'force-dynamic';

/**
 * POST /api/verify-payment
 * Verifies Razorpay Standard Checkout signature:
 * HMAC-SHA256(razorpay_order_id + "|" + razorpay_payment_id, RAZORPAY_KEY_SECRET)
 */
export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: 'Invalid request origin.' }, { status: 403 });
  }

  const ip = getClientIp(request);
  const rl = checkRateLimit(`rzp_verify_payment:${ip}`, {
    maxRequests: 30,
    windowMs: 60 * 1000,
  });
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Too many verification requests. Please wait a moment.' },
      { status: 429, headers: { 'Retry-After': String(rl.retryAfter || 60) } }
    );
  }

  let body: {
    razorpay_order_id?: unknown;
    razorpay_payment_id?: unknown;
    razorpay_signature?: unknown;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const orderId = typeof body?.razorpay_order_id === 'string' ? body.razorpay_order_id.trim() : '';
  const paymentId = typeof body?.razorpay_payment_id === 'string' ? body.razorpay_payment_id.trim() : '';
  const signature = typeof body?.razorpay_signature === 'string' ? body.razorpay_signature.trim() : '';

  if (!orderId || !paymentId || !signature) {
    return NextResponse.json(
      {
        success: false,
        verified: false,
        error: 'Missing required fields: razorpay_order_id, razorpay_payment_id, and razorpay_signature.',
      },
      { status: 400, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  const isValid = verifyRazorpayPaymentSignature(orderId, paymentId, signature);
  if (!isValid) {
    return NextResponse.json(
      {
        success: false,
        verified: false,
        error: 'Invalid payment signature. Payment was not verified.',
      },
      { status: 400, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  return NextResponse.json(
    {
      success: true,
      verified: true,
      order_id: orderId,
      payment_id: paymentId,
    },
    { status: 200, headers: { 'Cache-Control': 'no-store' } }
  );
}
