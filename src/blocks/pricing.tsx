import { lazy, Suspense, useMemo, useState, type ReactNode } from 'react';
import { useMutation } from '@tanstack/react-query';
import { toast } from 'sonner';

import { useSession } from '@/core/auth/client';
import { useRouter } from '@/core/i18n/navigation';
import { EFFECTS } from '@/config/effects';
import {
  GENERATION_MODELS,
  generationCredits,
  getGenerationModel,
  longestClip,
  MAX_IMAGE_COUNT,
} from '@/config/generation-models';
import { pricingCatalog } from '@/config/pricing';
import { sceneImage } from '@/config/showcase';
import { apiPost } from '@/lib/api-client';
import { currentPathWithQuery } from '@/lib/redirect';
import { track } from '@/lib/track';
import { m } from '@/paraglide/messages.js';
import { getLocale } from '@/paraglide/runtime.js';
import { usePublicConfig } from '@/hooks/use-public-config';
import { SignupOffer } from '@/blocks/signup-offer';
import type { PaymentProvider } from '@/components/payment-provider-modal';
import {
  PricingTable,
  type PricingGroup,
  type PricingPlan,
} from '@/components/pricing-table';
import { SectionHeading } from '@/components/section-heading';

const PaymentProviderModal = lazy(async () => ({
  default: (await import('@/components/payment-provider-modal'))
    .PaymentProviderModal,
}));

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
// The count is for the default size; the size line says larger ones cost more.
const imageCredits = generationCredits(imageModel, {
  resolution: imageModel.defaultResolution,
});
const maxResolution = (model: typeof clipModel) =>
  Object.keys(model.credits).reduce((a, b) =>
    parseInt(b) > parseInt(a) ? b : a
  );
const soundModel = getGenerationModel('seedance-2-5')!;

/** Copy with its **key words** in bold, the rest in a quieter tone. */
const emphasize = (text: string): ReactNode => (
  <span className="text-muted-foreground">
    {text.split('**').map((part, index) =>
      index % 2 ? (
        <strong key={index} className="text-foreground font-semibold">
          {part}
        </strong>
      ) : (
        part
      )
    )}
  </span>
);

/** One picture per card, from the smallest plan to the largest. */
const PLAN_IMAGES = [
  { src: sceneImage('train') },
  { src: sceneImage('astronaut'), position: '50% 25%' },
  { src: sceneImage('dragon'), position: '50% 40%' },
];

/** What a year costs less than twelve months, for the switch. */
const yearlySaving = Math.min(
  ...['starter', 'pro', 'studio'].map((id) => {
    const year = pricingCatalog[`${id}_monthly`].priceInCents * 12;
    // Whole cents first, so 40% is not floored to 39 by float dust.
    return Math.floor(
      ((year - pricingCatalog[`${id}_yearly`].priceInCents) * 100) / year
    );
  })
);

export function Pricing({
  title,
  as = 'h2',
}: { title?: string; as?: 'h1' | 'h2' } = {}) {
  const router = useRouter();
  const { data: session, isPending: sessionPending } = useSession();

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
  const plan = (
    id: string,
    name: string,
    description: string,
    /** Place in its group, and the smallest plan there to compare with. */
    index: number,
    baseId: string
  ): PricingPlan => {
    const product = pricingCatalog[id];
    const yearly = product.plan?.interval === 'year';
    const credits = number(product.credits);
    const price = dollars(product.priceInCents);
    const featured = id.startsWith('pro_') || id === 'credits_medium';
    const base = pricingCatalog[baseId];
    const cheaper = Math.floor(
      100 *
        (1 -
          product.priceInCents /
            product.credits /
            (base.priceInCents / base.credits))
    );
    const clip = longestClip(product.credits, '1080p');
    const monthlyPrice = yearly
      ? pricingCatalog[id.replace('_yearly', '_monthly')].priceInCents
      : 0;
    return {
      id,
      name,
      description,
      image: PLAN_IMAGES[index],
      price: yearly ? dollars(product.priceInCents / 12) : price,
      oldPrice: yearly
        ? {
            label: m['landing.pricing.monthly_price'](),
            value: dollars(monthlyPrice),
          }
        : undefined,
      priceNote: product.plan
        ? m['landing.pricing.per_month']()
        : m['landing.pricing.one_payment'](),
      billing: !product.plan
        ? m['landing.pricing.billed_once']()
        : yearly
          ? m['landing.pricing.billed_yearly']({ price })
          : m['landing.pricing.billed_monthly'](),
      credits,
      creditsNote: !product.plan
        ? m['landing.pricing.credits_once']()
        : yearly
          ? m['landing.pricing.credits_year']()
          : m['landing.pricing.credits_month'](),
      yields: [
        m['landing.pricing.images']({
          count: number(Math.floor(product.credits / imageCredits)),
          model: imageModel.name,
        }),
        m['landing.pricing.clips']({
          count: number(Math.floor(product.credits / clipCredits)),
          model: clipModel.name,
        }),
      ].map(emphasize),
      rate: m['landing.pricing.rate']({
        price: `$${((product.priceInCents / product.credits) * 10).toFixed(2)}`,
      }),
      rateNote:
        cheaper > 0
          ? m['landing.pricing.rate_less']({ percent: cheaper })
          : undefined,
      featured,
      badge: featured ? m['landing.pricing.featured']() : undefined,
      features: [
        m['landing.pricing.all_models']({ count: GENERATION_MODELS.length }),
        m['landing.pricing.image_size']({
          resolution: maxResolution(imageModel),
        }),
        // Only what the credits of this very plan can pay for.
        clip &&
          m['landing.pricing.video_size']({
            seconds: clip.seconds,
            model: clip.model.name,
          }),
        m['landing.pricing.sound']({ model: soundModel.name }),
        m['landing.pricing.inputs'](),
        m['landing.pricing.versions']({ count: MAX_IMAGE_COUNT }),
        m['landing.pricing.effects']({ count: EFFECTS.length }),
        m['landing.pricing.failed_runs'](),
        m['landing.pricing.no_expiry'](),
      ]
        .filter((line) => !!line)
        .map((line) => emphasize(line as string)),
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
      m['landing.pricing.starter_desc'](),
      0,
      `starter_${interval}`
    ),
    plan(
      `pro_${interval}`,
      m['landing.pricing.pro'](),
      m['landing.pricing.pro_desc'](),
      1,
      `starter_${interval}`
    ),
    plan(
      `studio_${interval}`,
      m['landing.pricing.studio'](),
      m['landing.pricing.studio_desc'](),
      2,
      `starter_${interval}`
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
          m['landing.pricing.pack_small_desc'](),
          0,
          'credits_small'
        ),
        plan(
          'credits_medium',
          m['landing.pricing.pack_medium'](),
          m['landing.pricing.pack_medium_desc'](),
          1,
          'credits_small'
        ),
        plan(
          'credits_large',
          m['landing.pricing.pack_large'](),
          m['landing.pricing.pack_large_desc'](),
          2,
          'credits_small'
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
      // Most likely a new customer; the sign-up page links to sign-in.
      router.push(`/sign-up?callbackUrl=${callbackUrl}`);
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
        {!sessionPending && !session?.user && (
          <SignupOffer action className="mb-8 text-lg" />
        )}
        <PricingTable
          groups={groups}
          defaultGroup="monthly"
          label={m['landing.pricing.switch']()}
          moreText={m['landing.pricing.all_features']()}
          lessText={m['common.show_less']()}
          pendingText={m['common.pricing.processing']()}
          loadingId={
            checkoutMutation.isPending || checkoutMutation.data?.checkout_url
              ? checkoutMutation.variables?.plan.id
              : null
          }
          onSelect={handleCheckout}
        />
      </div>

      {modalOpen && (
        <Suspense fallback={null}>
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
        </Suspense>
      )}
    </section>
  );
}
