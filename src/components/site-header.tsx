'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Popover } from '@base-ui/react/popover';
import { ArrowRight, ChevronDown, Menu, X } from 'lucide-react';

import { useSession } from '@/core/auth/client';
import { Link } from '@/core/i18n/navigation';
import { envConfigs } from '@/config';
import { cn } from '@/lib/utils';
import { m } from '@/paraglide/messages.js';
import { LocaleSelector } from '@/components/locale-selector';
import { SiteUserMenu } from '@/components/site-user-menu';
import { ThemeToggle } from '@/components/theme-toggle';
import { buttonVariants } from '@/components/ui/button';

export interface NavLink {
  href: string;
  label: string;
  /** Open in a new tab. Off-site (http) hrefs always open in a new tab. */
  external?: boolean;
  /** Links shown in a panel under this one on wide screens. */
  groups?: { label: string; links: { href: string; label: string }[] }[];
  /** Label of the panel's link to `href`. */
  moreLabel?: string;
}

/** Off-site URLs render as plain <a>; internal paths use the locale-aware Link. */
const isExternalHref = (href: string) => /^https?:\/\//.test(href);

function NavPanel({ link }: { link: NavLink }) {
  const [open, setOpen] = useState(false);
  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger
        openOnHover
        delay={80}
        closeDelay={150}
        className="flex items-center gap-1 underline-offset-6 outline-none hover:underline focus-visible:underline data-popup-open:underline"
      >
        {link.label}
        <ChevronDown className="size-3.5" />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner
          sideOffset={18}
          collisionPadding={16}
          className="z-50"
        >
          <Popover.Popup className="bg-popover text-popover-foreground rounded-lg p-8 shadow-2xl outline-none">
            <div className="grid grid-cols-4 gap-x-10">
              {link.groups?.map((group) => (
                <div key={group.label}>
                  <p className="mb-2 font-medium">{group.label}</p>
                  <ul className="space-y-1">
                    {group.links.map((item) => (
                      <li key={item.href}>
                        <Link
                          href={item.href}
                          onClick={() => setOpen(false)}
                          className="text-muted-foreground hover:text-foreground block py-1 transition-colors"
                        >
                          {item.label}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
            <Link
              href={link.href}
              onClick={() => setOpen(false)}
              className="text-lit-text mt-6 flex items-center gap-2 border-t pt-5 font-semibold underline-offset-4 hover:underline"
            >
              {link.moreLabel ?? link.label}
              <ArrowRight className="size-4" />
            </Link>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}

export function SiteHeader({
  navLinks,
  cta,
  signIn,
  overlay,
  support,
}: {
  support?: ReactNode;
  /** Float over the picture at the top of the page until it scrolls away. */
  overlay?: boolean;
  navLinks?: NavLink[];
  /** Main action. Defaults to "Get started" for signed-out visitors. */
  cta?: NavLink;
  /** Sign-in link shown next to the main action while signed out. */
  signIn?: NavLink;
}) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { data: session } = useSession();
  const user = session?.user;
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    if (!overlay) return;
    const update = () => setScrolled(window.scrollY > window.innerHeight * 0.6);
    update();
    window.addEventListener('scroll', update, { passive: true });
    return () => window.removeEventListener('scroll', update);
  }, [overlay]);
  const menuButton = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!mobileOpen) return;
    const close = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMobileOpen(false);
        menuButton.current?.focus();
      }
    };
    const desktop = matchMedia('(min-width: 80rem)');
    const resize = () => {
      if (desktop.matches) setMobileOpen(false);
    };
    desktop.addEventListener('change', resize);
    document.addEventListener('keydown', close);
    return () => {
      desktop.removeEventListener('change', resize);
      document.removeEventListener('keydown', close);
    };
  }, [mobileOpen]);
  const floating = overlay && !scrolled && !mobileOpen;

  return (
    <header
      className={cn(
        'text-foreground inset-x-0 top-0 z-50 w-full',
        overlay ? 'fixed' : 'sticky',
        // Over the picture, which is dark in both themes, a shade keeps the
        // links readable.
        floating
          ? 'dark from-background/75 bg-linear-to-b to-transparent'
          : 'bg-background'
      )}
    >
      <div className="pad flex h-18 items-center justify-between gap-2 sm:gap-4">
        {/* Brand */}
        <Link
          href="/"
          onClick={() => setMobileOpen(false)}
          className="flex min-h-10 items-center gap-2.5 text-lg font-semibold tracking-tight whitespace-nowrap sm:text-xl"
        >
          <img
            src={envConfigs.app_logo}
            alt=""
            width={32}
            height={32}
            className="size-8 rounded-sm"
          />
          {envConfigs.app_name}
        </Link>

        {/* Desktop nav */}
        <nav className="hidden items-center gap-7 xl:flex [&>a]:inline-flex [&>a]:min-h-10 [&>a]:items-center [&>button]:min-h-10">
          {navLinks?.map((link) =>
            link.groups ? (
              <NavPanel key={link.href} link={link} />
            ) : isExternalHref(link.href) ? (
              <a
                key={link.href}
                href={link.href}
                target="_blank"
                rel="noopener noreferrer"
                className="underline-offset-6 outline-none hover:underline focus-visible:underline"
              >
                {link.label}
              </a>
            ) : (
              <Link
                key={link.href}
                href={link.href}
                target={link.external ? '_blank' : undefined}
                className="underline-offset-6 outline-none hover:underline focus-visible:underline"
              >
                {link.label}
              </Link>
            )
          )}
        </nav>

        {/* Desktop actions */}
        <div className="hidden h-11 items-stretch xl:flex">
          <div className="flex items-center gap-1 px-2">
            <LocaleSelector />
            <ThemeToggle />
            {user ? (
              <SiteUserMenu
                name={user.name || 'User'}
                email={user.email}
                image={user.image}
              />
            ) : (
              signIn && (
                <Link
                  href={signIn.href}
                  className="inline-flex min-h-10 items-center px-3 underline-offset-6 hover:underline"
                >
                  {signIn.label}
                </Link>
              )
            )}
          </div>
          {!user && (
            <Link
              href={cta?.href ?? '/settings'}
              className="bg-foreground text-background flex items-center gap-1.5 rounded-md px-4.5 font-semibold transition-opacity hover:opacity-85"
            >
              {cta?.label ?? m['common.nav.get_started']()}
              {!cta && <ArrowRight className="size-4" />}
            </Link>
          )}
        </div>

        {support && <div className="ml-auto xl:contents">{support}</div>}
        {/* Mobile toggle */}
        <button
          ref={menuButton}
          className="-mr-2.5 flex size-11 shrink-0 items-center justify-center xl:hidden"
          onClick={() => setMobileOpen(!mobileOpen)}
          aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
          aria-expanded={mobileOpen}
        >
          {mobileOpen ? <X className="size-6" /> : <Menu className="size-6" />}
        </button>
      </div>

      {/* Mobile menu */}
      {mobileOpen && (
        <div className="bg-background pad h-[calc(100dvh-4.5rem)] overflow-y-auto overscroll-contain pt-5 pb-6 xl:hidden">
          <nav className="flex flex-col">
            {navLinks?.map((link) =>
              isExternalHref(link.href) ? (
                <a
                  key={link.href}
                  href={link.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="display py-2 text-[1.7rem] hover:opacity-70"
                  onClick={() => setMobileOpen(false)}
                >
                  {link.label}
                </a>
              ) : (
                <Link
                  key={link.href}
                  href={link.href}
                  target={link.external ? '_blank' : undefined}
                  className="display py-2 text-[1.7rem] hover:opacity-70"
                  onClick={() => setMobileOpen(false)}
                >
                  {link.label}
                </Link>
              )
            )}
          </nav>
          <div className="mt-5 flex items-center gap-2 border-t pt-4">
            <LocaleSelector />
            <ThemeToggle />
            <div className="flex-1" />
            {user ? (
              <SiteUserMenu
                name={user.name || 'User'}
                email={user.email}
                image={user.image}
              />
            ) : (
              <>
                {signIn && (
                  <Link
                    href={signIn.href}
                    className={cn(
                      buttonVariants({ variant: 'ghost' }),
                      'h-11 px-4 text-base font-semibold'
                    )}
                  >
                    {signIn.label}
                  </Link>
                )}
                <Link
                  href={cta?.href ?? '/settings'}
                  className={cn(
                    buttonVariants(),
                    'h-11 px-4 text-base font-semibold'
                  )}
                  onClick={() => setMobileOpen(false)}
                >
                  {cta?.label ?? m['common.nav.get_started']()}
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
