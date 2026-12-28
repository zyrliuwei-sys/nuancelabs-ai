import type { ReactNode } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Clapperboard,
  ExternalLink,
  PenLine,
  Trash2,
  WandSparkles,
} from 'lucide-react';
import { toast } from 'sonner';

import { apiDelete } from '@/lib/api-client';
import { m } from '@/paraglide/messages.js';
import { useConfirm } from '@/hooks/use-confirm';
import {
  isOpen,
  useLiveGeneration,
  type Generation,
} from '@/hooks/use-generations';
import { GenerationCard } from '@/components/generation-card';
import { Button, buttonVariants } from '@/components/ui/button';

type Actions = {
  /** Use a finished image as the first frame of a video. */
  onAnimate: (item: Generation) => void;
  /** Change a finished image with a new prompt. */
  onEdit: (item: Generation) => void;
  onReuse: (item: Generation) => void;
};

function creationStatus(item: Generation) {
  if (item.safety === 'checking')
    return {
      statusTitle: m['studio.checking_result'](),
      statusHint: m['studio.checking_result_hint'](),
    };
  if (item.safety === 'blocked' || item.safety === 'unavailable')
    return {
      statusTitle:
        item.safety === 'blocked'
          ? m['studio.result_blocked']()
          : m['studio.result_unavailable'](),
      statusHint: m['studio.check_refund']({ credits: item.credits }),
    };
  if (isOpen(item))
    return {
      statusTitle: m['studio.working'](),
      statusHint:
        item.mediaType === 'video'
          ? m['studio.working_video_hint']()
          : m['studio.working_image_hint'](),
    };
  if (item.status === 'success')
    return item.urls[0] ? {} : { statusTitle: m['studio.file_unavailable']() };
  return {
    statusTitle: m['studio.failed'](),
    statusHint: m['studio.failed_hint']({ credits: item.credits }),
  };
}

function Creation({
  item: initial,
  onAnimate,
  onEdit,
  onReuse,
  onDelete,
}: Actions & { item: Generation; onDelete: (item: Generation) => void }) {
  const item = useLiveGeneration(initial);
  const open = isOpen(item);
  const url = item.urls[0];
  const ready = item.status === 'success' && !!url;

  return (
    <GenerationCard
      mediaType={item.mediaType}
      url={url}
      aspectRatio={item.aspectRatio}
      prompt={item.prompt}
      meta={[
        item.modelName,
        item.resolution,
        item.duration
          ? m['studio.seconds']({ count: item.duration })
          : undefined,
      ]
        .filter(Boolean)
        .join(', ')}
      status={open ? 'working' : ready ? 'ready' : 'failed'}
      {...creationStatus(item)}
      actions={
        <>
          {ready && item.mediaType === 'image' && (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => onAnimate(item)}
            >
              <Clapperboard />
              {m['studio.animate']()}
            </Button>
          )}
          {ready && item.mediaType === 'image' && (
            <Button variant="ghost" size="sm" onClick={() => onEdit(item)}>
              <WandSparkles />
              {m['studio.edit']()}
            </Button>
          )}
          <Button variant="ghost" size="sm" onClick={() => onReuse(item)}>
            <PenLine />
            {m['studio.reuse']()}
          </Button>
          {ready && url && (
            <a
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              className={buttonVariants({ variant: 'ghost', size: 'sm' })}
            >
              <ExternalLink />
              {m['studio.open_file']()}
            </a>
          )}
          {!open && (
            <Button
              variant="ghost"
              size="icon-sm"
              className="ml-auto"
              aria-label={m['studio.delete']()}
              onClick={() => onDelete(item)}
            >
              <Trash2 />
            </Button>
          )}
        </>
      }
    />
  );
}

/** The signed-in user's creations, each one updating itself until it is done. */
export function Creations({
  items,
  empty,
  ...actions
}: Actions & { items: Generation[]; empty: ReactNode }) {
  const queryClient = useQueryClient();
  const { confirm, dialog } = useConfirm();
  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiDelete(`/api/generations/${id}`),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ['generations'] }),
    onError: (error: Error) => toast.error(error.message),
  });

  async function remove(item: Generation) {
    const ok = await confirm({
      title: m['studio.delete_title'](),
      description: m['studio.delete_description'](),
      confirmLabel: m['studio.delete'](),
      destructive: true,
    });
    if (ok) deleteMutation.mutate(item.id);
  }

  if (!items.length) return empty;
  return (
    <>
      <div className="grid items-start gap-4 sm:grid-cols-2 2xl:grid-cols-3">
        {items.map((item) => (
          <Creation key={item.id} item={item} onDelete={remove} {...actions} />
        ))}
      </div>
      {dialog}
    </>
  );
}
