import { getRouteApi } from '@tanstack/react-router';

import { tDynamic } from '@/core/i18n/dynamic';
import { STUDIO_TABS, TAB_PATHS } from '@/config/effects';
import { GENERATION_MODELS } from '@/config/generation-models';
import { openCookieSettings } from '@/lib/cookie-consent';
import { m } from '@/paraglide/messages.js';
import { FooterBadgeList } from '@/components/footer-badge-list';
import { SiteFooter, type FooterColumn } from '@/components/site-footer';

const rootRoute = getRouteApi('__root__');

export function Footer() {
  const cookieConsentEnabled =
    !!rootRoute.useLoaderData()?.cookieConsentEnabled;
  const columns: FooterColumn[] = [
    {
      title: m['landing.footer.product'](),
      links: [
        ...STUDIO_TABS.map((tab) => ({
          label: tDynamic(`tools.${tab}.name`),
          href: TAB_PATHS[tab],
        })),
        { label: m['landing.nav.effects'](), href: '/effects' },
        { label: m['landing.nav.pricing'](), href: '/pricing' },
      ],
    },
    {
      title: m['landing.footer.models'](),
      links: GENERATION_MODELS.map((model) => ({
        label: model.name,
        href: `/models/${model.id}`,
      })),
    },
    {
      title: m['landing.footer.resources'](),
      links: [
        { label: m['landing.footer.guide'](), href: '/how-to-use' },
        { label: m['landing.nav.prompts'](), href: '/prompts' },
        { label: m['landing.footer.blog'](), href: '/blog' },
        { label: m['landing.footer.about'](), href: '/about' },
        { label: m['landing.footer.brand'](), href: '/brand' },
        { label: m['landing.footer.account'](), href: '/settings' },
      ],
    },
    {
      title: m['landing.footer.legal'](),
      links: [
        { label: m['landing.footer.privacy'](), href: '/privacy-policy' },
        { label: m['landing.footer.terms'](), href: '/terms-of-service' },
        { label: m['landing.footer.refunds'](), href: '/refund-policy' },
        ...(cookieConsentEnabled
          ? [
              {
                label: m['landing.footer.cookie_settings'](),
                onClick: openCookieSettings,
              },
            ]
          : []),
      ],
    },
  ];

  return (
    <SiteFooter
      tagline={m['landing.footer.tagline']()}
      supportEmail={m['common.support.email']()}
      columns={columns}
      badges={<FooterBadgeList className="mt-10" />}
    />
  );
}
