import { createFileRoute } from '@tanstack/react-router';

import { EFFECTS, TAB_PATHS } from '@/config/effects';
import { GENERATION_MODELS } from '@/config/generation-models';
import { serverSiteOrigin } from '@/lib/site-origin';
import { baseLocale, locales, localizeUrl } from '@/paraglide/runtime.js';
import { getLocalPosts, mergePosts } from '@/content/posts';

import { staticPageUpdatedAt } from './(pages)/-static-page';

/**
 * When the content of a page last changed (YYYY-MM-DD). Change the date with
 * the page, and only then: search engines ignore dates that move by themselves.
 */
const PAGES: { path: string; lastModified: string }[] = [
  { path: '', lastModified: '2026-12-28' },
  { path: '/create', lastModified: '2026-12-28' },
  ...Object.values(TAB_PATHS).map((path) => ({
    path,
    lastModified: '2026-12-28',
  })),
  { path: '/effects', lastModified: '2026-12-28' },
  ...EFFECTS.map((effect) => ({
    path: `/effects/${effect.id}`,
    lastModified: '2026-12-28',
  })),
  ...GENERATION_MODELS.map((model) => ({
    path: `/models/${model.id}`,
    lastModified: '2026-12-28',
  })),
  { path: '/prompts', lastModified: '2026-12-28' },
  { path: '/pricing', lastModified: '2026-12-28' },
  { path: '/brand', lastModified: '2026-12-28' },
  // These carry their own date, the one shown on the page.
  ...[
    'how-to-use',
    'about',
    'privacy-policy',
    'terms-of-service',
    'refund-policy',
  ].map((slug) => ({
    path: `/${slug}`,
    lastModified: staticPageUpdatedAt(slug),
  })),
];

type Entry = {
  path: string;
  /** YYYY-MM-DD */
  lastModified: string;
  changeFrequency: string;
  priority: number;
};

function urlFor(path: string, locale: string, origin: string): string {
  return localizeUrl(`${origin}${path || '/'}`, {
    locale: locale as (typeof locales)[number],
  }).href;
}

function entryXml(e: Entry, origin: string): string {
  const alternates = locales
    .map(
      (loc) =>
        `    <xhtml:link rel="alternate" hreflang="${loc}" href="${urlFor(e.path, loc, origin)}"/>`
    )
    .join('\n');
  return [
    '  <url>',
    `    <loc>${urlFor(e.path, baseLocale, origin)}</loc>`,
    alternates,
    `    <xhtml:link rel="alternate" hreflang="x-default" href="${urlFor(e.path, baseLocale, origin)}"/>`,
    `    <lastmod>${e.lastModified}</lastmod>`,
    `    <changefreq>${e.changeFrequency}</changefreq>`,
    `    <priority>${e.priority}</priority>`,
    '  </url>',
  ].join('\n');
}

export const Route = createFileRoute('/sitemap.xml')({
  server: {
    handlers: {
      GET: async () => {
        const entries: Entry[] = PAGES.map(({ path, lastModified }) => ({
          path,
          lastModified,
          changeFrequency: 'weekly',
          priority: path === '' ? 1 : 0.8,
        }));

        // Blog posts: db posts merged with local MDX posts.
        try {
          const { getAllConfigs } = await import('@/modules/config/service');
          if (
            await getAllConfigs()
              .then((c) => c.guest_post_enabled === 'true')
              .catch(() => false)
          ) {
            entries.push({
              path: '/guest-post',
              lastModified: '2026-12-28',
              changeFrequency: 'monthly',
              priority: 0.5,
            });
          }
          const { listPublishedArticles } =
            await import('@/modules/posts/service');
          const rows = await listPublishedArticles().catch(() => []);
          const dbPosts = rows.map((row) => ({
            slug: row.slug,
            title: row.title || row.slug,
            description: row.description || '',
            createdAt: new Date(row.createdAt).toISOString(),
            source: 'db' as const,
          }));
          const updated = new Map(
            rows.map((row) => [row.slug, new Date(row.updatedAt).toISOString()])
          );
          const posts = mergePosts(dbPosts, getLocalPosts(baseLocale));
          for (const post of posts) {
            entries.push({
              path: `/blog/${encodeURIComponent(post.slug)}`,
              lastModified: (
                (post.source === 'db' && updated.get(post.slug)) ||
                post.createdAt
              ).slice(0, 10),
              changeFrequency: 'monthly',
              priority: 0.6,
            });
          }
        } catch {
          // Database unreachable — static paths + local posts still listed.
          for (const post of getLocalPosts(baseLocale)) {
            entries.push({
              path: `/blog/${encodeURIComponent(post.slug)}`,
              lastModified: post.createdAt.slice(0, 10),
              changeFrequency: 'monthly',
              priority: 0.6,
            });
          }
        }

        const xml = [
          '<?xml version="1.0" encoding="UTF-8"?>',
          '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">',
          ...entries.map((entry) => entryXml(entry, serverSiteOrigin())),
          '</urlset>',
          '',
        ].join('\n');

        return new Response(xml, {
          headers: { 'Content-Type': 'application/xml' },
        });
      },
    },
  },
});
