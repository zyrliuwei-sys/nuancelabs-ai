import { tDynamic } from '@/core/i18n/dynamic';
import { showcaseImage } from '@/config/showcase';
import { m } from '@/paraglide/messages.js';

const STEPS = ['describe', 'choose', 'refine'];

export function Steps() {
  return (
    <section id="how-it-works" className="px-4 pt-24 sm:px-6 sm:pt-36">
      <div className="mx-auto grid max-w-[1352px] gap-10 lg:grid-cols-2 lg:gap-20">
        <div className="bg-muted aspect-[4/3] overflow-hidden rounded-xl lg:sticky lg:top-24 lg:aspect-[4/5] lg:max-h-[calc(100dvh-8rem)] lg:w-full">
          <img
            src={showcaseImage('balloons')}
            alt={m['landing.steps.alt']()}
            loading="lazy"
            className="reveal size-full object-cover object-[22%_50%]"
          />
        </div>
        <div className="lg:py-12">
          <h2 className="display text-3xl text-balance sm:text-5xl">
            {m['landing.steps.title']()}
          </h2>
          <ol className="mt-12 space-y-14 lg:mt-20 lg:space-y-24">
            {STEPS.map((id) => (
              <li key={id}>
                <h3 className="display text-2xl">
                  {tDynamic(`landing.steps.${id}.title`)}
                </h3>
                <p className="text-muted-foreground mt-3 max-w-lg text-lg leading-relaxed">
                  {tDynamic(`landing.steps.${id}.description`)}
                </p>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}
