'use client';

import { useMemo, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { toast } from 'sonner';

import { useSession } from '@/core/auth/client';
import { useRouter } from '@/core/i18n/navigation';
import {
  generationCredits,
  getGenerationModel,
} from '@/config/generation-models';
import { pricingCatalog } from '@/config/pricing';
import { apiPost } from '@/lib/api-client';
import { currentPathWithQuery } from '@/lib/redirect';
import { m } from '@/paraglide/messages.js';
import { getLocale } from '@/paraglide/runtime.js';
import { usePublicConfig } from '@/hooks/use-public-config';
import {
  PaymentProviderModal,
  type PaymentProvider,
} from '@/components/payment-provider-modal';
import {
  PricingTable,
  type PricingGroup,
  type PricingPlan,
} from '@/components/pricing-table';

const ALL_PROVIDERS: PaymentProvider[] = [
  'stripe',
  'creem',
  'paypal',
  'alipay',
  'wechat',
];

const formatPrice = (cents: number) =>
  `$${(cents / 100).toLocaleString('en-US')}`;

// What "about N clips" on each plan counts.
const clipModel = getGenerationModel('veo-3-1-lite')!;
const clipCredits = generationCredits(clipModel, { resolution: '720p' });

export function Pricing({
  title,
  as: Heading = 'h2',
}: { title?: string; as?: 'h1' | 'h2' } = {}) {
  const router = useRouter();
  const { data: session } = useSession();

  const { data: configsData } = usePublicConfig();
  const configs = configsData ?? {};
  const [modalOpen, setModalOpen] = useState(false);
  const [pendingPlan, setPendingPlan] = useState<PricingPlan | null>(null);
  const [loadingProvider, setLoadingProvider] =
    useState<PaymentProvider | null>(null);

  const enabledProviders = useMemo<PaymentProvider[]>(
    () => ALL_PROVIDERS.filter((p) => configs[`${p}_enabled`] === 'true'),
    [configs]
  );

  // Prices and credits come from the catalog the checkout charges from.
  const plan = (id: string, name: string, description: string): PricingPlan => {
    const product = pricingCatalog[id];
    const yearly = product.plan?.interval === 'year';
    const monthly = yearly
      ? pricingCatalog[id.replace('_yearly', '_monthly')]
      : undefined;
    const credits = product.credits.toLocaleString('en-US');
    return {
      id,
      name,
      description,
      price: formatPrice(product.priceInCents),
      originalPrice: monthly
        ? formatPrice(monthly.priceInCents * 12)
        : undefined,
      interval: product.plan ? (yearly ? 'yr' : 'mo') : undefined,
      featured: id.startsWith('pro_') || id === 'credits_medium',
      features: [
        !product.plan
          ? m['landing.pricing.credits_once']({ credits })
          : yearly
            ? m['landing.pricing.credits_year']({ credits })
            : m['landing.pricing.credits_month']({ credits }),
        m['landing.pricing.clips']({
          count: Math.floor(product.credits / clipCredits).toLocaleString(
            'en-US'
          ),
          model: clipModel.name,
        }),
        m['landing.pricing.all_models'](),
        m['landing.pricing.no_expiry'](),
      ],
      buttonText: product.plan
        ? m['landing.pricing.choose']({ name })
        : m['landing.pricing.buy_pack'](),
      productId: product.productId,
      priceInCents: product.priceInCents,
      currency: product.currency,
      credits: product.credits,
      plan: product.plan,
    };
  };
  const tiers = (interval: 'monthly' | 'yearly') => [
    plan(
      `starter_${interval}`,
      m['landing.pricing.starter'](),
      m['landing.pricing.starter_desc']()
    ),
    plan(
      `pro_${interval}`,
      m['landing.pricing.pro'](),
      m['landing.pricing.pro_desc']()
    ),
    plan(
      `studio_${interval}`,
      m['landing.pricing.studio'](),
      m['landing.pricing.studio_desc']()
    ),
  ];

  const groups: PricingGroup[] = [
    {
      key: 'monthly',
      label: m['landing.pricing.monthly'](),
      plans: tiers('monthly'),
    },
    {
      key: 'yearly',
      label: m['landing.pricing.yearly'](),
      plans: tiers('yearly'),
    },
    {
      key: 'packs',
      label: m['landing.pricing.packs'](),
      plans: [
        plan(
          'credits_small',
          m['landing.pricing.pack_small'](),
          m['landing.pricing.pack_desc']()
        ),
        plan(
          'credits_medium',
          m['landing.pricing.pack_medium'](),
          m['landing.pricing.pack_desc']()
        ),
        plan(
          'credits_large',
          m['landing.pricing.pack_large'](),
          m['landing.pricing.pack_desc']()
        ),
      ],
    },
  ];

  const checkoutMutation = useMutation({
    mutationFn: ({
      plan,
      provider,
    }: {
      plan: PricingPlan;
      provider: PaymentProvider;
    }) =>
      apiPost<{ checkout_url?: string }>('/api/payment/checkout', {
        product_id: plan.productId,
        product_name: plan.productName || plan.name,
        plan_name: plan.plan?.name || plan.name,
        price: plan.priceInCents,
        currency: plan.currency || 'usd',
        type: plan.plan ? 'subscription' : 'one-time',
        description: plan.name,
        plan: plan.plan,
        credits: plan.credits,
        credits_valid_days: plan.creditsValidDays,
        payment_provider: provider,
        // Land on the order list so the user sees the payment they just made.
        redirect: '/settings/payments',
        locale: getLocale(),
      }),
    onSuccess: (data) => {
      if (!data?.checkout_url) {
        toast.error('Checkout failed');
        setLoadingProvider(null);
        return;
      }
      window.location.href = data.checkout_url;
    },
    onError: (err: any) => {
      toast.error(err?.message || 'Checkout failed');
      setLoadingProvider(null);
    },
  });

  function startCheckout(plan: PricingPlan, provider: PaymentProvider) {
    setLoadingProvider(provider);
    checkoutMutation.mutate({ plan, provider });
  }

  async function handleCheckout(plan: PricingPlan) {
    if (!session?.user) {
      const callbackUrl = encodeURIComponent(currentPathWithQuery('/pricing'));
      router.push(`/sign-in?callbackUrl=${callbackUrl}`);
      return;
    }

    const selectEnabled = configs.select_payment_enabled === 'true';
    const defaultProvider = (configs.default_payment_provider ||
      enabledProviders[0] ||
      'stripe') as PaymentProvider;

    if (selectEnabled && enabledProviders.length > 1) {
      setPendingPlan(plan);
      setModalOpen(true);
      return;
    }

    await startCheckout(plan, defaultProvider);
  }

  function handleProviderSelect(provider: PaymentProvider) {
    if (!pendingPlan) return;
    startCheckout(pendingPlan, provider);
  }

  return (
    <section id="pricing" className="px-4 pt-24 sm:px-6 sm:pt-36">
      <div className="mx-auto max-w-[1352px]">
        <div className="mb-10">
          <Heading className="display text-3xl sm:text-5xl">
            {title ?? m['landing.pricing.title']()}
          </Heading>
          <p className="text-muted-foreground mt-5 max-w-2xl text-lg leading-relaxed">
            {m['landing.pricing.description']()}
          </p>
        </div>
        <PricingTable groups={groups} onCheckout={handleCheckout} />
      </div>

      <PaymentProviderModal
        open={modalOpen}
        onOpenChange={(open) => {
          setModalOpen(open);
          if (!open) {
            setPendingPlan(null);
            setLoadingProvider(null);
          }
        }}
        providers={enabledProviders.length ? enabledProviders : ['stripe']}
        loadingProvider={loadingProvider}
        onSelect={handleProviderSelect}
        planName={pendingPlan?.name}
        price={pendingPlan?.price}
      />
    </section>
  );
}
