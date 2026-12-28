import { useState } from 'react';
import { ArrowUp } from 'lucide-react';

import { tDynamic } from '@/core/i18n/dynamic';
import { useRouter } from '@/core/i18n/navigation';
import { LIGHTS } from '@/config/brand';
import { MAX_PROMPT_LENGTH, type MediaType } from '@/config/generation-models';
import { saveStudioDraft } from '@/lib/studio-draft';
import { cn } from '@/lib/utils';
import { m } from '@/paraglide/messages.js';
import { LightFrame } from '@/components/light-frame';
import { Button } from '@/components/ui/button';

export function Hero() {
  const router = useRouter();
  const [type, setType] = useState<MediaType>('video');
  const [prompt, setPrompt] = useState('');

  function openStudio() {
    saveStudioDraft({ type, prompt });
    router.push(`/create?type=${type}`);
  }

  return (
    <section className="pt-8 sm:pt-12">
      <div className="mx-auto max-w-[1400px] px-4 sm:px-6">
        <h1 className="display max-w-6xl text-[2.35rem] leading-[1.04] text-balance sm:text-6xl xl:text-7xl">
          {m['landing.hero.headline']()}
        </h1>
        <div className="mt-7 grid items-end gap-7 pb-9 lg:grid-cols-[5fr_7fr] lg:gap-16">
          <p className="text-muted-foreground max-w-md text-lg leading-relaxed">
            {m['landing.hero.subheadline']()}
          </p>
          <form
            className="bg-card focus-within:border-primary border-input rounded-lg border p-2 transition-colors"
            onSubmit={(event) => {
              event.preventDefault();
              openStudio();
            }}
          >
            <label htmlFor="hero-prompt" className="sr-only">
              {m['studio.prompt']()}
            </label>
            <textarea
              id="hero-prompt"
              value={prompt}
              maxLength={MAX_PROMPT_LENGTH}
              onChange={(event) => setPrompt(event.target.value)}
              onKeyDown={(event) => {
                if (
                  event.key === 'Enter' &&
                  !event.shiftKey &&
                  !event.nativeEvent.isComposing
                ) {
                  event.preventDefault();
                  openStudio();
                }
              }}
              placeholder={tDynamic(`studio.placeholder_${type}`)}
              className="placeholder:text-muted-foreground block min-h-28 w-full resize-none bg-transparent p-3 text-base leading-relaxed outline-none sm:min-h-20"
            />
            <div className="flex items-center justify-between gap-3">
              <div className="flex">
                {(['video', 'image'] as const).map((value) => (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={type === value}
                    onClick={() => setType(value)}
                    className={cn(
                      'h-10 rounded-md px-3.5 text-sm font-medium transition-colors',
                      type === value
                        ? 'bg-muted text-foreground'
                        : 'text-muted-foreground hover:text-foreground'
                    )}
                  >
                    {tDynamic(`studio.type_${value}`)}
                  </button>
                ))}
              </div>
              <Button type="submit" className="h-10 px-5">
                {tDynamic(`landing.hero.cta_${type}`)}
                <ArrowUp />
              </Button>
            </div>
          </form>
        </div>
      </div>
      <LightFrame
        alt={m['landing.light.alt']()}
        prompt={m['landing.light.prompt']()}
        items={LIGHTS.map((light) => ({
          ...light,
          label: tDynamic(`landing.light.${light.id}`),
          phrase: tDynamic(`landing.light.${light.id}_phrase`),
        }))}
      />
    </section>
  );
}
