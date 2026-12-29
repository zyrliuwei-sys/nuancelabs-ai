import assert from 'node:assert/strict';
import { test } from 'node:test';
import Stripe from 'stripe';

import { StripeProvider } from '../src/core/payment/stripe';
import { isWebhookIgnored, PaymentType } from '../src/core/payment/types';

const signingSecret = 'whsec_example';
const configs = {
  secretKey: 'sk_test_example',
  publishableKey: 'pk_test_example',
  signingSecret,
};

async function checkout(extra: object, type = PaymentType.SUBSCRIPTION) {
  const calls: { params: URLSearchParams; version: string | null }[] = [];
  const realFetch = globalThis.fetch;
  globalThis.fetch = (async (_url: unknown, init: RequestInit) => {
    calls.push({
      params: new URLSearchParams(String(init.body)),
      version: new Headers(init.headers).get('stripe-version'),
    });
    return Response.json({ id: 'cs_1', url: 'https://checkout.stripe.com/x' });
  }) as typeof fetch;
  try {
    await new StripeProvider({ ...configs, ...extra }).createPayment({
      order: {
        type,
        price: { amount: 1900, currency: 'usd' },
        description: 'Starter Monthly',
        plan: { name: 'Starter', interval: 'month' as any },
      },
    });
  } finally {
    globalThis.fetch = realFetch;
  }
  assert.equal(calls.length, 1);
  return calls[0];
}

test('checkout shows the site name and only the catalog currency', async () => {
  const { params, version } = await checkout({
    brandName: 'My App',
    brandIconUrl: 'https://example.com/logo.png',
  });
  assert.equal(params.get('adaptive_pricing[enabled]'), 'false');
  assert.equal(params.get('branding_settings[display_name]'), 'My App');
  assert.equal(
    params.get('branding_settings[icon][url]'),
    'https://example.com/logo.png'
  );
  assert.equal(params.get('subscription_data[billing_mode][type]'), 'classic');
  assert.equal(params.get('line_items[0][price_data][currency]'), 'usd');
  assert.equal(params.get('line_items[0][price_data][unit_amount]'), '1900');
  assert.equal(version, '2025-09-30.clover');
});

test('one-time checkout: no subscription data, no icon off https', async () => {
  const { params } = await checkout(
    { brandName: 'My App', brandIconUrl: 'http://localhost:3000/logo.png' },
    PaymentType.ONE_TIME
  );
  assert.equal(params.get('adaptive_pricing[enabled]'), 'false');
  assert.ok(![...params.keys()].some((key) => /subscription|icon/.test(key)));
});

test('a subscription update we do not store is ignored, not an error', async () => {
  const payload = JSON.stringify({
    id: 'evt_1',
    object: 'event',
    type: 'customer.subscription.updated',
    data: { object: { id: 'sub_1', status: 'past_due' } },
  });
  const signature = await new Stripe(
    configs.secretKey
  ).webhooks.generateTestHeaderStringAsync({
    payload,
    secret: signingSecret,
  });
  await assert.rejects(
    new StripeProvider(configs).getPaymentEvent({
      req: new Request('https://example.com', {
        method: 'POST',
        body: payload,
        headers: { 'stripe-signature': signature },
      }),
    }),
    (error) => isWebhookIgnored(error)
  );
});
