import { useState } from 'react';
import { createFileRoute } from '@tanstack/react-router';
import { Plus } from 'lucide-react';

import { tDynamic } from '@/core/i18n/dynamic';
import { Link, useRouter } from '@/core/i18n/navigation';
import type { MediaType } from '@/config/generation-models';
import { saveStudioDraft } from '@/lib/studio-draft';
import { m } from '@/paraglide/messages.js';
import { useGenerations, type Generation } from '@/hooks/use-generations';
import { Creations } from '@/blocks/creations';
import { OptionPills } from '@/components/option-pills';
import { Button, buttonVariants } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';

const PAGE_SIZE = 12;

function CreationsPage() {
  const router = useRouter();
  const [type, setType] = useState<'all' | MediaType>('all');
  const [page, setPage] = useState(1);
  const list = useGenerations({ type, page, pageSize: PAGE_SIZE });
  const pages = Math.max(1, Math.ceil((list.data?.total ?? 0) / PAGE_SIZE));

  function openStudio(item: Generation, animate: boolean) {
    saveStudioDraft(
      animate
        ? {
            type: 'video',
            prompt: '',
            aspectRatio: item.aspectRatio,
            source: { preview: item.urls[0], sourceTaskId: item.id },
          }
        : {
            type: item.mediaType,
            prompt: item.prompt,
            model: item.model,
            aspectRatio: item.aspectRatio,
          }
    );
    router.push(`/create?type=${animate ? 'video' : item.mediaType}`);
  }

  return (
    <div className="space-y-6 p-4 md:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold tracking-tight">
          {m['studio.creations']()}
        </h1>
        <Link href="/create" className={buttonVariants()}>
          <Plus />
          {m['studio.new_video']()}
        </Link>
      </div>
      <OptionPills
        hideLabel
        label={m['studio.filter']()}
        value={type}
        onChange={(value) => {
          setType(value);
          setPage(1);
        }}
        options={(['all', 'video', 'image'] as const).map((value) => ({
          value,
          label: tDynamic(`studio.filter_${value}`),
        }))}
      />
      {list.isPending ? (
        <div className="grid gap-4 sm:grid-cols-2 2xl:grid-cols-3">
          {[0, 1, 2].map((key) => (
            <Skeleton key={key} className="aspect-video rounded-2xl" />
          ))}
        </div>
      ) : list.isError ? (
        <p className="text-destructive text-sm">{list.error.message}</p>
      ) : (
        <Creations
          items={list.data.items}
          onAnimate={(item) => openStudio(item, true)}
          onReuse={(item) => openStudio(item, false)}
          empty={
            <div className="rounded-2xl border border-dashed px-6 py-16 text-center">
              <p className="font-semibold">{m['studio.empty_title']()}</p>
              <p className="text-muted-foreground mt-1 text-sm">
                {m['studio.empty_description']()}
              </p>
            </div>
          }
        />
      )}
      {pages > 1 && (
        <div className="flex items-center justify-center gap-3 text-sm">
          <Button
            variant="outline"
            disabled={page <= 1}
            onClick={() => setPage(page - 1)}
          >
            {m['studio.previous']()}
          </Button>
          {m['studio.page']({ page, pages })}
          <Button
            variant="outline"
            disabled={page >= pages}
            onClick={() => setPage(page + 1)}
          >
            {m['studio.next']()}
          </Button>
        </div>
      )}
    </div>
  );
}

export const Route = createFileRoute('/settings/creations')({
  component: CreationsPage,
});
