import type { ComponentType, ReactNode, SVGProps } from 'react';

import { Link } from '@/core/i18n/navigation';
import { envConfigs } from '@/config';
import { cn } from '@/lib/utils';
import { LocaleSelector } from '@/components/locale-selector';

export interface FooterColumn {
  title: string;
  /**
   * external: open in a new tab. Off-site (http) hrefs always open in a new tab.
   * onClick: render a button instead of a link (e.g. "Cookie settings").
   */
  links: {
    label: string;
    href?: string;
    external?: boolean;
    onClick?: () => void;
  }[];
}

/** Off-site URLs render as plain <a>; internal paths use the locale-aware Link. */
const isExternalHref = (href: string) => /^https?:\/\//.test(href);

export interface FooterSocial {
  icon: ComponentType<SVGProps<SVGSVGElement>>;
  href: string;
  label: string;
}

export function SiteFooter({
  tagline,
  supportEmail,
  columns,
  socials,
  copyright,
  badges,
}: {
  tagline?: string;
  supportEmail?: string;
  columns?: FooterColumn[];
  socials?: FooterSocial[];
  copyright?: string;
  badges?: ReactNode;
}) {
  const year = new Date().getFullYear();

  return (
    <footer className="border-t">
      <div className="pad pt-14 pb-8">
        {tagline && (
          <p className="display mb-10 max-w-[9em] text-[1.7rem]">{tagline}</p>
        )}

        {columns && columns.length > 0 && (
          <div
            className={cn(
              'grid gap-x-8 gap-y-10 sm:gap-x-12',
              columns.length <= 3
                ? 'grid-cols-2 sm:grid-cols-3'
                : columns.length === 4
                  ? 'grid-cols-2 sm:grid-cols-4'
                  : 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-5'
            )}
          >
            {columns.map((col) => (
              <div key={col.title} className="space-y-3">
                <p className="font-semibold">{col.title}</p>
                <ul className="space-y-2 max-lg:space-y-0 max-lg:[&_a]:inline-flex max-lg:[&_a]:min-h-10 max-lg:[&_a]:items-center max-lg:[&_button]:min-h-10">
                  {col.links.map((link) => (
                    <li key={link.label}>
                      {link.onClick || !link.href ? (
                        <button
                          type="button"
                          onClick={link.onClick}
                          className="text-muted-foreground hover:text-foreground text-left transition-colors"
                        >
                          {link.label}
                        </button>
                      ) : isExternalHref(link.href) ? (
                        <a
                          href={link.href}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-muted-foreground hover:text-foreground text-left transition-colors"
                        >
                          {link.label}
                        </a>
                      ) : (
                        <Link
                          href={link.href}
                          target={link.external ? '_blank' : undefined}
                          className="text-muted-foreground hover:text-foreground text-left transition-colors"
                        >
                          {link.label}
                        </Link>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}

        {badges}

        {/* Socials + language row */}
        <div className="mt-8 flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
          {socials && socials.length > 0 ? (
            <div className="flex items-center gap-5">
              {socials.map((s) => (
                <a
                  key={s.label}
                  href={s.href}
                  aria-label={s.label}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-muted-foreground hover:text-foreground transition-colors"
                >
                  <s.icon className="size-[18px]" />
                </a>
              ))}
            </div>
          ) : (
            <div />
          )}
          <LocaleSelector
            variant="pill"
            className="border-border text-foreground hover:bg-muted hover:text-foreground"
          />
        </div>

        {/* Bottom bar */}
        <div className="text-muted-foreground mt-8 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          {supportEmail && (
            <a
              href={`mailto:${supportEmail}`}
              className="hover:text-foreground inline-flex min-h-10 items-center transition-colors"
            >
              {supportEmail}
            </a>
          )}
          <span className="sm:ml-auto">
            {copyright ||
              `© ${year} ${envConfigs.app_name}. All rights reserved.`}
          </span>
        </div>
      </div>
    </footer>
  );
}
