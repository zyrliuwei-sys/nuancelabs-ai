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
import { track } from '@/lib/track';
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
import { SectionHeading } from '@/components/section-heading';

const ALL_PROVIDERS: PaymentProvider[] = [
  'stripe',
  'creem',
  'paypal',
  'alipay',
  'wechat',
];

const dollars = (cents: number) =>
  `$${(cents / 100).toLocaleString('en-US', {
    minimumFractionDigits: cents % 100 ? 2 : 0,
  })}`;
const number = (value: number) => value.toLocaleString('en-US');

// What "enough for N clips" on each plan counts.
const clipModel = getGenerationModel('veo-3-1-lite')!;
const clipCredits = generationCredits(clipModel, { resolution: '720p' });
const imageModel = getGenerationModel('nano-banana-3')!;
const imageCredits = generationCredits(imageModel, { resolution: '1K' });

/** What a year costs less than twelve months, for the switch. */
const yearlySaving = Math.floor(
  100 *
    Math.min(
      ...['starter', 'pro', 'studio'].map(
        (id) =>
          1 -
          pricingCatalog[`${id}_yearly`].priceInCents /
            (pricingCatalog[`${id}_monthly`].priceInCents * 12)
      )
    )
);

export function Pricing({
  title,
  as = 'h2',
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
    const credits = number(product.credits);
    const price = dollars(product.priceInCents);
    const featured = id.startsWith('pro_') || id === 'credits_medium';
    return {
      id,
      name,
      description,
      price: yearly ? dollars(product.priceInCents / 12) : price,
      priceNote: product.plan
        ? m['landing.pricing.per_month']()
        : m['landing.pricing.one_payment'](),
      billing: !product.plan
        ? m['landing.pricing.billed_once']()
        : yearly
          ? m['landing.pricing.billed_yearly']({ price })
          : m['landing.pricing.billed_monthly'](),
      creditsLabel: !product.plan
        ? m['landing.pricing.credits_once']({ credits })
        : yearly
          ? m['landing.pricing.credits_year']({ credits })
          : m['landing.pricing.credits_month']({ credits }),
      rate: m['landing.pricing.rate']({
        price: `$${((product.priceInCents / product.credits) * 10).toFixed(2)}`,
      }),
      featured,
      badge: featured ? m['landing.pricing.featured']() : undefined,
      features: [
        m['landing.pricing.clips']({
          count: number(Math.floor(product.credits / clipCredits)),
          model: clipModel.name,
        }),
        m['landing.pricing.images']({
          count: number(Math.floor(product.credits / imageCredits)),
          model: imageModel.name,
        }),
        m['landing.pricing.all_models'](),
        m['landing.pricing.no_expiry'](),
      ],
      buttonText: product.plan
        ? m['landing.pricing.choose']({ name })
        : m['landing.pricing.buy_pack']({ credits }),
      productId: product.productId,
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
      key: 'once',
      label: m['landing.pricing.packs'](),
      plans: [
        plan(
          'credits_small',
          m['landing.pricing.pack_small'](),
          m['landing.pricing.pack_small_desc']()
        ),
        plan(
          'credits_medium',
          m['landing.pricing.pack_medium'](),
          m['landing.pricing.pack_medium_desc']()
        ),
        plan(
          'credits_large',
          m['landing.pricing.pack_large'](),
          m['landing.pricing.pack_large_desc']()
        ),
      ],
    },
    {
      key: 'monthly',
      label: m['landing.pricing.monthly'](),
      plans: tiers('monthly'),
    },
    {
      key: 'yearly',
      label: m['landing.pricing.yearly'](),
      note: m['landing.pricing.save']({ percent: yearlySaving }),
      plans: tiers('yearly'),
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
      // The server looks up price, credits and billing by product id.
      apiPost<{ checkout_url?: string }>('/api/payment/checkout', {
        product_id: plan.productId,
        payment_provider: provider,
        // Land on the order list so the user sees the payment they just made.
        redirect: '/settings/payments',
        locale: getLocale(),
      }),
    onSuccess: (data) => {
      if (!data?.checkout_url) {
        toast.error(m['landing.pricing.checkout_failed']());
        setLoadingProvider(null);
        return;
      }
      window.location.href = data.checkout_url;
    },
    onError: (err: any) => {
      toast.error(err?.message || m['landing.pricing.checkout_failed']());
      setLoadingProvider(null);
    },
  });

  function startCheckout(plan: PricingPlan, provider: PaymentProvider) {
    setLoadingProvider(provider);
    checkoutMutation.mutate({ plan, provider });
  }

  function handleCheckout(plan: PricingPlan) {
    // Shows in the admin user timeline; ignored for signed-out visitors.
    track('plan_selected', {
      plan: plan.id,
      product: plan.productId,
      interval: pricingCatalog[plan.id].plan?.interval ?? null,
    });
    if (!session?.user) {
      const callbackUrl = encodeURIComponent(currentPathWithQuery('/pricing'));
      router.push(`/sign-in?callbackUrl=${callbackUrl}`);
      return;
    }

    if (configsData && !enabledProviders.length) {
      toast.error(m['landing.pricing.not_open']());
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

    startCheckout(plan, defaultProvider);
  }

  function handleProviderSelect(provider: PaymentProvider) {
    if (!pendingPlan) return;
    startCheckout(pendingPlan, provider);
  }

  return (
    <section id="pricing" className="pad section-gap">
      <div>
        <SectionHeading
          as={as}
          className="mb-8 sm:mb-10"
          title={title ?? m['landing.pricing.title']()}
          text={m['landing.pricing.description']()}
        />
        <PricingTable
          groups={groups}
          defaultGroup="monthly"
          label={m['landing.pricing.switch']()}
          pendingText={m['common.pricing.processing']()}
          loadingId={
            checkoutMutation.isPending || checkoutMutation.data?.checkout_url
              ? checkoutMutation.variables?.plan.id
              : null
          }
          onSelect={handleCheckout}
        />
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
        price={
          pendingPlan
            ? dollars(pricingCatalog[pendingPlan.id].priceInCents)
            : undefined
        }
      />
    </section>
  );
}
