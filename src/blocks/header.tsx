import { tDynamic } from '@/core/i18n/dynamic';
import { EFFECT_GROUPS, EFFECTS } from '@/config/effects';
import { m } from '@/paraglide/messages.js';
import { SupportWidget } from '@/blocks/support-widget';
import { SiteHeader } from '@/components/site-header';

export function Header({
  overlay,
  support,
}: { overlay?: boolean; support?: boolean } = {}) {
  const navLinks = [
    { href: '/create?mode=text-to-video', label: m['landing.nav.video']() },
    { href: '/create?mode=text-to-image', label: m['landing.nav.image']() },
    {
      href: '/effects',
      label: m['landing.nav.effects'](),
      moreLabel: m['landing.nav.all_effects'](),
      groups: EFFECT_GROUPS.map((group) => ({
        label: tDynamic(`effects_page.groups.${group}`),
        links: EFFECTS.filter((effect) => effect.group === group).map(
          (effect) => ({
            href: `/effects/${effect.id}`,
            label: tDynamic(`effects.${effect.id}.name`),
          })
        ),
      })),
    },
    { href: '/prompts', label: m['landing.nav.prompts']() },
    { href: '/#models', label: m['landing.nav.models']() },
    { href: '/pricing', label: m['landing.nav.pricing']() },
    { href: '/blog', label: m['landing.nav.blog']() },
  ];

  return (
    <SiteHeader
      overlay={overlay}
      support={support ? <SupportWidget /> : undefined}
      navLinks={navLinks}
      cta={{ href: '/create', label: m['landing.nav.create']() }}
      signIn={{ href: '/sign-in', label: m['common.nav.sign_in']() }}
    />
  );
}
