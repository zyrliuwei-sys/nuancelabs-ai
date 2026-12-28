import { useState } from 'react';

import { tDynamic } from '@/core/i18n/dynamic';
import { Link } from '@/core/i18n/navigation';
import { effectImage, WALL_EFFECTS, type StudioPreset } from '@/config/effects';
import {
  GALLERY_PROMPTS,
  PROMPT_CATEGORIES,
  type PromptCategory,
} from '@/config/prompts';
import { clipOf } from '@/config/showcase';
import { m } from '@/paraglide/messages.js';
import { MovingPicture } from '@/components/moving-picture';
import { OptionPills } from '@/components/option-pills';
import { buttonVariants } from '@/components/ui/button';

type Pick = (preset: StudioPreset, prompt: string) => void;

/** Effects as buttons that fill in the studio form. */
export function EffectPicker({
  limit,
  onPick,
}: {
  limit?: number;
  onPick: Pick;
}) {
  return (
    <>
      <p className="text-muted-foreground mb-5 max-w-2xl">
        {m['studio.effects_description']()}
      </p>
      {/* The first effect takes two rows and two columns of the wall. */}
      <div className="grid grid-cols-2 gap-x-3 gap-y-5.5 sm:grid-cols-3 xl:grid-cols-4">
        {WALL_EFFECTS.slice(0, limit).map((effect) => (
          <button
            key={effect.id}
            type="button"
            className="group focus-visible:ring-ring focus-visible:ring-offset-background flex flex-col rounded-sm text-left outline-none first:col-span-2 focus-visible:ring-2 focus-visible:ring-offset-4 sm:first:row-span-2"
            onClick={() =>
              onPick(effect, tDynamic(`effects.${effect.id}.prompt`))
            }
          >
            <span className="bg-muted relative block aspect-[4/3] w-full overflow-hidden group-first:aspect-video sm:group-first:aspect-auto sm:group-first:flex-1">
              <MovingPicture
                src={effectImage(effect.id)}
                clip={clipOf(effectImage(effect.id))}
                alt=""
                className="absolute inset-0 size-full object-cover transition-transform duration-700 group-hover:scale-105 motion-reduce:transition-none"
              />
            </span>
            <span className="mt-2.5 block text-[1.0625rem] leading-snug font-medium group-first:text-[1.3125rem]">
              {tDynamic(`effects.${effect.id}.name`)}
            </span>
            <span className="text-muted-foreground block">
              {tDynamic(`studio.tab.${effect.tab}`)}
            </span>
          </button>
        ))}
      </div>
      {limit && (
        <div className="pt-7">
          <Link
            href="/effects"
            className={buttonVariants({
              variant: 'secondary',
              className: 'h-12 px-5.5 text-base font-semibold',
            })}
          >
            {m['landing.nav.all_effects']()}
          </Link>
        </div>
      )}
    </>
  );
}

/** Gallery prompts, by category, that fill in the studio form. */
export function PromptPicker({
  limit,
  onPick,
}: {
  limit?: number;
  onPick: Pick;
}) {
  const [category, setCategory] = useState<PromptCategory>('scenes');
  return (
    <div>
      <p className="text-muted-foreground mb-5 max-w-2xl">
        {m['studio.inspiration_description']()}
      </p>
      <OptionPills
        hideLabel
        label={m['prompts_page.filter']()}
        value={category}
        onChange={setCategory}
        options={PROMPT_CATEGORIES.map((value) => ({
          value,
          label: tDynamic(`prompts_page.categories.${value}`),
        }))}
      />
      <div className="mt-6 grid gap-x-8 sm:grid-cols-2">
        {GALLERY_PROMPTS.filter((item) => item.category === category)
          .slice(0, limit)
          .map(({ id, aspectRatio, duration }) => (
            <button
              key={id}
              type="button"
              className="hover:bg-muted focus-visible:ring-ring flex flex-col items-stretch border-t py-4 text-left transition-colors outline-none focus-visible:ring-2"
              onClick={() =>
                onPick(
                  { tab: 'text-to-video', aspectRatio, duration },
                  tDynamic(`prompts.${id}.prompt`)
                )
              }
            >
              <span className="flex items-baseline justify-between gap-3">
                <span className="display type-h3">
                  {tDynamic(`prompts.${id}.title`)}
                </span>
                <span className="text-muted-foreground shrink-0">
                  {aspectRatio}, {m['studio.seconds']({ count: duration })}
                </span>
              </span>
              <span className="text-muted-foreground mt-1.5 block leading-relaxed">
                {tDynamic(`prompts.${id}.prompt`)}
              </span>
            </button>
          ))}
      </div>
    </div>
  );
}
