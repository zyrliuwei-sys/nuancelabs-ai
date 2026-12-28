import { createFileRoute } from '@tanstack/react-router';

import { envConfigs } from '@/config';
import type { MediaType } from '@/config/generation-models';
import { m } from '@/paraglide/messages.js';
import { Header } from '@/blocks/header';
import { Studio } from '@/blocks/studio';
import { SupportWidget } from '@/blocks/support-widget';

export const Route = createFileRoute('/create')({
  validateSearch: (search: Record<string, unknown>): { type?: MediaType } =>
    search.type === 'image' || search.type === 'video'
      ? { type: search.type }
      : {},
  head: () => ({
    meta: [
      { title: m['studio.meta_title']() },
      { name: 'description', content: m['studio.meta_description']() },
    ],
    links: [{ rel: 'canonical', href: `${envConfigs.app_url}/create` }],
  }),
  component: CreatePage,
});

function CreatePage() {
  const { type } = Route.useSearch();
  return (
    <div className="bg-background text-foreground flex min-h-dvh flex-col">
      <Header />
      <main className="flex-1">
        <Studio initialType={type ?? 'video'} />
      </main>
      <SupportWidget />
    </div>
  );
}
