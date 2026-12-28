import { useState, type CSSProperties } from 'react';

import { cn } from '@/lib/utils';

export interface LightFrameItem {
  id: string;
  image: string;
  /** Names the light, for the control under its band. */
  label: string;
  /** Completes the prompt line while this light is showing. */
  phrase: string;
}

/**
 * The brand picture: one scene cut into vertical bands, each in a different
 * light. Pointing at a band, or choosing its name, opens that light across the
 * whole frame.
 */
export function LightFrame({
  items,
  alt,
  prompt,
  className,
}: {
  items: LightFrameItem[];
  alt: string;
  /** Prompt text before the changing phrase. */
  prompt: string;
  className?: string;
}) {
  const [picked, setPicked] = useState<number | null>(null);
  const [hovered, setHovered] = useState<number | null>(null);
  const active = hovered ?? picked;
  const width = 100 / items.length;

  return (
    <div className={className}>
      <div
        role="img"
        aria-label={alt}
        className="bg-muted relative aspect-[4/3] w-full overflow-hidden sm:aspect-[21/9] sm:max-h-[72vh]"
      >
        {items.map((item, index) => (
          <img
            key={item.id}
            src={item.image}
            alt=""
            width={1920}
            height={823}
            className="light-band absolute inset-0 size-full object-cover object-[57%_50%]"
            style={
              {
                '--left': `${index * width}%`,
                '--right': `${100 - (index + 1) * width}%`,
                '--delay': `${index * 90}ms`,
                clipPath:
                  active === index
                    ? 'inset(0 0 0 0)'
                    : 'inset(0 var(--right) 0 var(--left))',
                zIndex: active === index ? 1 : 0,
              } as CSSProperties
            }
          />
        ))}
        <div
          aria-hidden
          className="absolute inset-0 z-10 flex"
          onMouseLeave={() => setHovered(null)}
        >
          {items.map((item, index) => (
            <div
              key={item.id}
              className="flex-1"
              onMouseEnter={() => setHovered(index)}
              onClick={() => setPicked(picked === index ? null : index)}
            />
          ))}
        </div>
      </div>

      <div className="grid grid-cols-3 sm:grid-cols-6">
        {items.map((item, index) => (
          <button
            key={item.id}
            type="button"
            aria-pressed={picked === index}
            onClick={() => setPicked(picked === index ? null : index)}
            className={cn(
              'focus-visible:ring-ring h-11 px-4 text-left text-sm font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-inset',
              active === index
                ? 'bg-primary text-primary-foreground'
                : 'text-muted-foreground hover:text-foreground'
            )}
          >
            {item.label}
          </button>
        ))}
      </div>
      <p className="mx-auto max-w-[1400px] px-4 pt-6 text-lg leading-relaxed sm:px-6 sm:text-2xl">
        <span className="text-muted-foreground">{prompt} </span>
        <span className="font-semibold">{items[active ?? 3].phrase}.</span>
      </p>
    </div>
  );
}
