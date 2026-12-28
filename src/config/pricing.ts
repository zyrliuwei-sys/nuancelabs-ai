/**
 * Authoritative pricing catalog.
 *
 * The checkout API uses this as the SOURCE OF TRUTH for price/credits/duration.
 * Any price, credits, or plan info sent by the client is IGNORED — only the
 * product_id is honored, and everything else is looked up here.
 *
 * To change pricing, edit this file and redeploy. Admin UI cannot alter prices.
 */

import { PaymentInterval, PaymentType } from '@/core/payment/types';

export type PricingPlanInfo = {
  name: string;
  interval: PaymentInterval;
  intervalCount: number;
};

export type PricingProduct = {
  productId: string;
  productName: string;
  planName: string;
  description: string;
  type: PaymentType;
  priceInCents: number;
  currency: string;
  /**
   * Price in fen for CNY-only providers (Alipay, WeChat Pay) when `currency`
   * isn't CNY. Without it those providers refuse the product — the amount is
   * never reused across currencies.
   */
  cnyPriceInCents?: number;
  credits: number;
  creditsValidDays?: number;
  plan?: PricingPlanInfo;
  /**
   * 'guest_post': a guest post package. Sold only through
   * /api/guest-posts/$id/checkout (tied to an approved submission); the
   * generic checkout refuses it.
   */
  kind?: 'guest_post';
  /** Guest post packages: most external links the article may contain. */
  maxLinks?: number;
};

/**
 * Studio plans and credit packs. A run is charged CREDIT_MULTIPLIER (8) times
 * its SeeAPI credits (see src/config/generation-models.ts). Every product must
 * sell for at least seven times the upstream cost of its credits, which
 * tests/generations.test.ts checks. The yearly plans are the tightest: they
 * give the credits of twelve monthly payments for 40% less. The pricing section
 * reads this catalog, so a change here also changes what the page shows.
 */
export const pricingCatalog: Record<string, PricingProduct> = {
  starter_monthly: {
    productId: 'starter_monthly',
    productName: 'Starter',
    planName: 'Starter',
    description: 'Starter Monthly',
    type: PaymentType.SUBSCRIPTION,
    priceInCents: 1900,
    currency: 'usd',
    credits: 2200,
    plan: {
      name: 'Starter',
      interval: PaymentInterval.MONTH,
      intervalCount: 1,
    },
  },
  pro_monthly: {
    productId: 'pro_monthly',
    productName: 'Pro',
    planName: 'Pro',
    description: 'Pro Monthly',
    type: PaymentType.SUBSCRIPTION,
    priceInCents: 4900,
    currency: 'usd',
    credits: 5800,
    plan: { name: 'Pro', interval: PaymentInterval.MONTH, intervalCount: 1 },
  },
  studio_monthly: {
    productId: 'studio_monthly',
    productName: 'Studio',
    planName: 'Studio',
    description: 'Studio Monthly',
    type: PaymentType.SUBSCRIPTION,
    priceInCents: 9900,
    currency: 'usd',
    credits: 12000,
    plan: { name: 'Studio', interval: PaymentInterval.MONTH, intervalCount: 1 },
  },
  // Yearly: 40% less than twelve monthly payments, same credits.
  starter_yearly: {
    productId: 'starter_yearly',
    productName: 'Starter',
    planName: 'Starter',
    description: 'Starter Yearly',
    type: PaymentType.SUBSCRIPTION,
    priceInCents: 13680,
    currency: 'usd',
    credits: 26400,
    plan: { name: 'Starter', interval: PaymentInterval.YEAR, intervalCount: 1 },
  },
  pro_yearly: {
    productId: 'pro_yearly',
    productName: 'Pro',
    planName: 'Pro',
    description: 'Pro Yearly',
    type: PaymentType.SUBSCRIPTION,
    priceInCents: 35280,
    currency: 'usd',
    credits: 69600,
    plan: { name: 'Pro', interval: PaymentInterval.YEAR, intervalCount: 1 },
  },
  studio_yearly: {
    productId: 'studio_yearly',
    productName: 'Studio',
    planName: 'Studio',
    description: 'Studio Yearly',
    type: PaymentType.SUBSCRIPTION,
    priceInCents: 71280,
    currency: 'usd',
    credits: 144000,
    plan: { name: 'Studio', interval: PaymentInterval.YEAR, intervalCount: 1 },
  },
  credits_small: {
    productId: 'credits_small',
    productName: 'Small pack',
    planName: 'Small pack',
    description: '1,700 credits',
    type: PaymentType.ONE_TIME,
    priceInCents: 1500,
    currency: 'usd',
    credits: 1700,
  },
  credits_medium: {
    productId: 'credits_medium',
    productName: 'Medium pack',
    planName: 'Medium pack',
    description: '4,500 credits',
    type: PaymentType.ONE_TIME,
    priceInCents: 3900,
    currency: 'usd',
    credits: 4500,
  },
  credits_large: {
    productId: 'credits_large',
    productName: 'Large pack',
    planName: 'Large pack',
    description: '11,700 credits',
    type: PaymentType.ONE_TIME,
    priceInCents: 9900,
    currency: 'usd',
    credits: 11700,
  },

  // Guest posts (see src/modules/guest-posts). Published permanently, every
  // external link rendered rel="sponsored nofollow".
  guest_post_standard: {
    productId: 'guest_post_standard',
    productName: 'Guest Post',
    planName: 'Standard',
    description: 'Guest post (1 link)',
    type: PaymentType.ONE_TIME,
    priceInCents: 9900,
    currency: 'usd',
    cnyPriceInCents: 69900,
    credits: 0,
    kind: 'guest_post',
    maxLinks: 1,
  },
  guest_post_premium: {
    productId: 'guest_post_premium',
    productName: 'Guest Post',
    planName: 'Premium',
    description: 'Guest post (3 links)',
    type: PaymentType.ONE_TIME,
    priceInCents: 19900,
    currency: 'usd',
    cnyPriceInCents: 139900,
    credits: 0,
    kind: 'guest_post',
    maxLinks: 3,
  },
};

export function getPricingProduct(productId: string): PricingProduct | null {
  if (!productId) return null;
  return pricingCatalog[productId] ?? null;
}

export function listPricingProducts(): PricingProduct[] {
  return Object.values(pricingCatalog);
}

export function listGuestPostPackages(): PricingProduct[] {
  return listPricingProducts().filter((p) => p.kind === 'guest_post');
}
