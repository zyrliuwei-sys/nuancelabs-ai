import { envConfigs } from '@/config';
import { baseLocale } from '@/paraglide/runtime.js';

// Use the same public origin for SSR, hydration and client navigation. Preview
// servers can run on a different host than the website we want indexed.
export function publicPageHead(
  path: string,
  title: string,
  description: string,
  { image = '/brand/share.png', type = 'website' } = {}
) {
  const origin = new URL(envConfigs.app_url).origin;
  const url = origin + path;
  const cover = origin + image;
  return {
    meta: [
      { title },
      { name: 'description', content: description },
      { property: 'og:type', content: type },
      { property: 'og:site_name', content: envConfigs.app_name },
      { property: 'og:url', content: url },
      { property: 'og:title', content: title },
      { property: 'og:description', content: description },
      { property: 'og:image', content: cover },
      { name: 'twitter:card', content: 'summary_large_image' },
      { name: 'twitter:title', content: title },
      { name: 'twitter:description', content: description },
      { name: 'twitter:image', content: cover },
    ],
    links: [
      { rel: 'canonical', href: url },
      { rel: 'alternate', hrefLang: baseLocale, href: url },
      { rel: 'alternate', hrefLang: 'x-default', href: url },
    ],
  };
}

export function privatePageHead(label: string) {
  return {
    meta: [
      { title: `${label} | ${envConfigs.app_name}` },
      { name: 'robots', content: 'noindex, nofollow' },
    ],
  };
}

export function jsonLd(data: object) {
  return {
    type: 'application/ld+json',
    children: JSON.stringify(data).replace(/</g, '\\u003c'),
  };
}
