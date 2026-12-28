import { createFileRoute } from '@tanstack/react-router';

import { isStudioTab, type StudioTab } from '@/config/effects';
import { publicPageHead } from '@/lib/seo';
import { m } from '@/paraglide/messages.js';
import { Header } from '@/blocks/header';
import { Studio } from '@/blocks/studio';

export const Route = createFileRoute('/create')({
  validateSearch: (search: Record<string, unknown>): { mode?: StudioTab } =>
    isStudioTab(search.mode)
      ? { mode: search.mode }
      : // Links from before the studio had four tabs.
        search.type === 'image'
        ? { mode: 'text-to-image' }
        : {},
  head: () =>
    publicPageHead(
      '/create',
      m['studio.meta_title'](),
      m['studio.meta_description']()
    ),
  component: CreatePage,
});

function CreatePage() {
  const { mode } = Route.useSearch();
  const navigate = Route.useNavigate();
  return (
    <div className="bg-background text-foreground flex min-h-dvh flex-col">
      <Header support />
      <main className="flex-1">
        <Studio
          preset={{ tab: mode ?? 'text-to-video' }}
          onTabChange={(tab) =>
            navigate({
              search: { mode: tab },
              replace: true,
              resetScroll: false,
            })
          }
        />
      </main>
    </div>
  );
}
