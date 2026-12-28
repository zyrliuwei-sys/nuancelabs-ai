import type { ReactNode } from 'react';

import 'lucide-react';

import { cn } from '@/lib/utils';
import { ToneBars } from '@/components/tone-bars';

/** One creation: the media (or its state), the prompt, and its actions. */
export function GenerationCard({
  mediaType,
  url,
  aspectRatio,
  prompt,
  meta,
  status,
  statusTitle,
  statusHint,
  actions,
}: {
  mediaType: 'video' | 'image';
  url?: string;
  /** "16:9" */
  aspectRatio: string;
  prompt: string;
  meta: string;
  status: 'working' | 'ready' | 'failed';
  statusTitle?: string;
  statusHint?: string;
  actions?: ReactNode;
}) {
  const [w, h] = aspectRatio.split(':').map(Number);
  // Tall clips would push everything else off the screen.
  const ratio = Math.max((w || 16) / (h || 9), 0.8);

  return (
    <article className="bg-card flex flex-col overflow-hidden rounded-2xl border">
      <div
        className="bg-muted relative w-full overflow-hidden"
        style={{ aspectRatio: ratio }}
      >
        {status === 'ready' && url ? (
          mediaType === 'video' ? (
            <video
              src={url}
              controls
              loop
              playsInline
              preload="metadata"
              aria-label={prompt}
              className="size-full object-contain"
            />
          ) : (
            <img
              src={url}
              alt={prompt}
              loading="lazy"
              className="size-full object-contain"
            />
          )
        ) : (
          <div
            role="status"
            className="flex size-full flex-col items-center justify-center gap-2 p-6 text-center"
          >
            {status === 'working' && <ToneBars className="mb-2" />}
            <p
              className={cn(
                'text-sm font-semibold',
                status === 'failed' && 'text-destructive'
              )}
            >
              {statusTitle}
            </p>
            {statusHint && (
              <p className="text-muted-foreground max-w-60 text-xs leading-relaxed">
                {statusHint}
              </p>
            )}
          </div>
        )}
      </div>
      <div className="flex flex-1 flex-col gap-3 p-4">
        <p className="line-clamp-2 text-sm leading-relaxed" title={prompt}>
          {prompt}
        </p>
        <p className="text-muted-foreground mt-auto text-xs">{meta}</p>
        {actions && (
          <div className="-ml-2 flex flex-wrap items-center gap-1">
            {actions}
          </div>
        )}
      </div>
    </article>
  );
}
