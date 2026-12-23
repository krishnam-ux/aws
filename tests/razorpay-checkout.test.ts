import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { POST as createOrderPost } from '../src/app/api/create-order/route';
import { POST as verifyPaymentPost } from '../src/app/api/verify-payment/route';
import { verifyRazorpayPaymentSignature } from '../src/lib/razorpay';
import {
  resetInnovationChallengeMemoryStore,
  setInnovationChallengeMemoryMode,
  innovationChallengeDb,
} from '../src/lib/innovationChallengeDb';
import {
  saveRegistrationDraft,
  issueOtpForParticipant,
  verifyParticipantOtp,
  finalizeRegistration,
  verifyAndConfirmIc27Payment,
  ServiceError,
} from '../src/lib/innovationChallengeService';

process.env.IC27_STORAGE_MODE = 'memory';
process.env.IC27_DISABLE_REAL_EMAIL = 'true';

function signPayment(orderId: string, paymentId: string, secret: string): string {
  return crypto.createHmac('sha256', secret).update(`${orderId}|${paymentId}`).digest('hex');
}

describe('Razorpay Standard Web Checkout Integration', () => {
  const testSecret = 'rzp_unit_test_secret_value';

  beforeEach(() => {
    setInnovationChallengeMemoryMode(true);
    resetInnovationChallengeMemoryStore();
    process.env.RAZORPAY_KEY_SECRET = testSecret;
  });

  it('POST /api/create-order rejects amounts below 100 paise', async () => {
    const res = await createOrderPost(
      new Request('http://localhost/api/create-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ amount: 50, currency: 'INR' }),
      })
    );
    assert.equal(res.status, 400);
    const json = await res.json();
    assert.ok(String(json.error).includes('100 paise'));
  });

  it('POST /api/create-order returns 401 when credentials are missing', async () => {
    const prevKey = process.env.RAZORPAY_KEY_ID;
    const prevSec = process.env.RAZORPAY_KEY_SECRET;
    try {
      delete process.env.RAZORPAY_KEY_ID;
      delete process.env.RAZORPAY_KEY_SECRET;
      const res = await createOrderPost(
        new Request('http://localhost/api/create-order', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ amount: 15000, currency: 'INR' }),
        })
      );
      assert.equal(res.status, 401);
    } finally {
      if (prevKey !== undefined) process.env.RAZORPAY_KEY_ID = prevKey;
      if (prevSec !== undefined) process.env.RAZORPAY_KEY_SECRET = prevSec;
    }
  });

  it('POST /api/verify-payment rejects missing fields with 400', async () => {
    const res = await verifyPaymentPost(
      new Request('http://localhost/api/verify-payment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ razorpay_order_id: 'order_123' }),
      })
    );
    assert.equal(res.status, 400);
    const json = await res.json();
    assert.equal(json.verified, false);
  });

  it('POST /api/verify-payment rejects mismatched signature with 400', async () => {
    const res = await verifyPaymentPost(
      new Request('http://localhost/api/verify-payment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          razorpay_order_id: 'order_abc',
          razorpay_payment_id: 'pay_xyz',
          razorpay_signature: signPayment('order_abc', 'pay_xyz', 'wrong_secret'),
        }),
      })
    );
    assert.equal(res.status, 400);
    const json = await res.json();
    assert.equal(json.success, false);
  });

  it('POST /api/verify-payment accepts valid HMAC-SHA256 signature', async () => {
    const sig = signPayment('order_abc', 'pay_xyz', testSecret);
    assert.equal(verifyRazorpayPaymentSignature('order_abc', 'pay_xyz', sig, testSecret), true);

    const res = await verifyPaymentPost(
      new Request('http://localhost/api/verify-payment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          razorpay_order_id: 'order_abc',
          razorpay_payment_id: 'pay_xyz',
          razorpay_signature: sig,
        }),
      })
    );
    assert.equal(res.status, 200);
    const json = await res.json();
    assert.equal(json.success, true);
    assert.equal(json.verified, true);
  });

  it('IC27 verifyAndConfirmIc27Payment rejects bad signature and confirms valid signature idempotently', async () => {
    const { registration, sessionToken } = await saveRegistrationDraft({
      teamName: 'Razorpay Checkout Squad',
      themeId: 'fintech-digital',
      participants: [
        { slot: 1, fullName: 'One', email: 'one@ext.edu', college: 'Ext College', course: 'B.Tech', academicYear: '2nd Year', mobile: '9876543210' },
        { slot: 2, fullName: 'Two', email: 'two@ext.edu', college: 'Ext College', course: 'B.Tech', academicYear: '2nd Year' },
        { slot: 3, fullName: 'Three', email: 'three@ext.edu', college: 'Ext College', course: 'B.Tech', academicYear: '2nd Year' },
      ],
      ipAddress: '127.0.0.1',
    });

    for (const slot of [1, 2, 3] as const) {
      let code = '';
      await issueOtpForParticipant({
        registrationId: registration.id,
        sessionToken,
        slot,
        ipAddress: '127.0.0.1',
        __onGeneratedOtpForTest: (otp) => {
          code = otp;
        },
      });
      await verifyParticipantOtp({
        registrationId: registration.id,
        sessionToken,
        slot,
        otp: code,
        ipAddress: '127.0.0.1',
      });
    }

    const fin = await finalizeRegistration({
      registrationId: registration.id,
      sessionToken,
      ipAddress: '127.0.0.1',
      __forceGatewayModeForTest: 'SANDBOX',
      __createOrderOverride: async ({ amountPaise, currency }) => ({
        id: 'order_ic27_sig_01',
        amount: amountPaise,
        currency,
      }),
    });
    assert.equal(fin.state, 'PAYMENT_REQUIRED');

    // Invalid signature must NOT confirm
    await assert.rejects(
      () =>
        verifyAndConfirmIc27Payment({
          registrationId: registration.id,
          sessionToken,
          orderId: 'order_ic27_sig_01',
          paymentId: 'pay_ic27_01',
          signature: signPayment('order_ic27_sig_01', 'pay_ic27_01', 'bad_secret'),
          ipAddress: '127.0.0.1',
          __secretOverride: testSecret,
        }),
      (err: unknown) => err instanceof ServiceError && err.code === 'INVALID_PAYMENT_SIGNATURE'
    );
    assert.equal((await innovationChallengeDb.getRegistrationById(registration.id))?.status, 'PAYMENT_PENDING');

    // Valid signature confirms
    const ok = await verifyAndConfirmIc27Payment({
      registrationId: registration.id,
      sessionToken,
      orderId: 'order_ic27_sig_01',
      paymentId: 'pay_ic27_01',
      signature: signPayment('order_ic27_sig_01', 'pay_ic27_01', testSecret),
      ipAddress: '127.0.0.1',
      __secretOverride: testSecret,
    });
    assert.equal(ok.state, 'CONFIRMED');
    assert.equal((await innovationChallengeDb.getRegistrationById(registration.id))?.paymentStatus, 'CAPTURED');

    // Repeat call is safely idempotent
    const dup = await verifyAndConfirmIc27Payment({
      registrationId: registration.id,
      sessionToken,
      orderId: 'order_ic27_sig_01',
      paymentId: 'pay_ic27_01',
      signature: signPayment('order_ic27_sig_01', 'pay_ic27_01', testSecret),
      ipAddress: '127.0.0.1',
      __secretOverride: testSecret,
    });
    assert.equal(dup.duplicate, true);
  });

  it('prevents duplicate Razorpay order creation under concurrent clicks', async () => {
    const { registration, sessionToken } = await saveRegistrationDraft({
      teamName: 'Concurrent Click Squad',
      themeId: 'ai-automation',
      participants: [
        { slot: 1, fullName: 'One', email: 'c1@ext.edu', college: 'Ext College', course: 'B.Tech', academicYear: '2nd Year', mobile: '9876543210' },
        { slot: 2, fullName: 'Two', email: 'c2@ext.edu', college: 'Ext College', course: 'B.Tech', academicYear: '2nd Year' },
        { slot: 3, fullName: 'Three', email: 'c3@ext.edu', college: 'Ext College', course: 'B.Tech', academicYear: '2nd Year' },
      ],
      ipAddress: '127.0.0.1',
    });

    for (const slot of [1, 2, 3] as const) {
      let code = '';
      await issueOtpForParticipant({
        registrationId: registration.id,
        sessionToken,
        slot,
        ipAddress: '127.0.0.1',
        __onGeneratedOtpForTest: (otp) => {
          code = otp;
        },
      });
      await verifyParticipantOtp({
        registrationId: registration.id,
        sessionToken,
        slot,
        otp: code,
        ipAddress: '127.0.0.1',
      });
    }

    let orderCalls = 0;
    const [r1, r2] = await Promise.all([
      finalizeRegistration({
        registrationId: registration.id,
        sessionToken,
        ipAddress: '127.0.0.1',
        __forceGatewayModeForTest: 'SANDBOX',
        __createOrderOverride: async ({ amountPaise, currency }) => {
          orderCalls += 1;
          await new Promise((r) => setTimeout(r, 25));
          return { id: `order_once_${orderCalls}`, amount: amountPaise, currency };
        },
      }),
      finalizeRegistration({
        registrationId: registration.id,
        sessionToken,
        ipAddress: '127.0.0.1',
        __forceGatewayModeForTest: 'SANDBOX',
        __createOrderOverride: async ({ amountPaise, currency }) => {
          orderCalls += 1;
          await new Promise((r) => setTimeout(r, 25));
          return { id: `order_once_${orderCalls}`, amount: amountPaise, currency };
        },
      }),
    ]);

    assert.equal(orderCalls, 1);
    assert.equal(r1.state, 'PAYMENT_REQUIRED');
    assert.equal(r2.state, 'PAYMENT_REQUIRED');
    if (r1.state === 'PAYMENT_REQUIRED' && r2.state === 'PAYMENT_REQUIRED') {
      assert.equal(r1.payment.orderId, r2.payment.orderId);
    }

    // Calling finalize again after modal close reuses the existing ORDER_CREATED order
    const r3 = await finalizeRegistration({
      registrationId: registration.id,
      sessionToken,
      ipAddress: '127.0.0.1',
      __forceGatewayModeForTest: 'SANDBOX',
      __createOrderOverride: async ({ amountPaise, currency }) => {
        orderCalls += 1;
        return { id: `order_once_${orderCalls}`, amount: amountPaise, currency };
      },
    });
    assert.equal(orderCalls, 1);
    assert.equal(r3.state, 'PAYMENT_REQUIRED');
  });

  it('next.config.ts CSP allows Razorpay iframes via frame-src and child-src', async () => {
    const fs = await import('node:fs');
    const path = await import('node:path');
    const cfg = fs.readFileSync(path.join(process.cwd(), 'next.config.ts'), 'utf-8');
    assert.ok(cfg.includes('frame-src'), 'Missing frame-src directive');
    assert.ok(cfg.includes('https://api.razorpay.com'), 'frame-src must allow https://api.razorpay.com');
    assert.ok(cfg.includes('https://checkout.razorpay.com'), 'frame-src must allow https://checkout.razorpay.com');
    assert.ok(cfg.includes('child-src'), 'Missing child-src directive');
    assert.ok(cfg.includes("frame-ancestors 'self'"), 'Keep frame-ancestors clickjacking protection');
  });
});
