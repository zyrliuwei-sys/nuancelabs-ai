import { m } from '@/paraglide/messages.js';
import { SiteHeader } from '@/components/site-header';

export function Header() {
  const navLinks = [
    { href: '/create?type=video', label: m['landing.nav.video']() },
    { href: '/create?type=image', label: m['landing.nav.image']() },
    { href: '/#models', label: m['landing.nav.models']() },
    { href: '/pricing', label: m['landing.nav.pricing']() },
    { href: '/blog', label: m['landing.nav.blog']() },
  ];

  return (
    <SiteHeader
      navLinks={navLinks}
      cta={{ href: '/create', label: m['landing.nav.create']() }}
      signIn={{ href: '/sign-in', label: m['common.nav.sign_in']() }}
    />
  );
}
