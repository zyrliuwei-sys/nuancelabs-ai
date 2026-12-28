import { tDynamic } from '@/core/i18n/dynamic';
import { showcaseImage } from '@/config/showcase';
import { m } from '@/paraglide/messages.js';

const USES = [
  { id: 'product', image: 'bottle' },
  { id: 'social', image: 'dunes' },
  { id: 'story', image: 'cabin' },
  { id: 'background', image: 'balloons' },
];

/** A row of tall frames that scrolls sideways, each with its text below. */
export function Uses() {
  return (
    <section id="use-cases" className="pt-24 sm:pt-36">
      <div className="mx-auto max-w-[1400px] px-4 sm:px-6">
        <h2 className="display max-w-4xl text-3xl text-balance sm:text-5xl">
          {m['landing.uses.title']()}
        </h2>
        <p className="text-muted-foreground mt-5 max-w-2xl text-lg leading-relaxed">
          {m['landing.uses.description']()}
        </p>
      </div>
      <div
        tabIndex={0}
        role="region"
        aria-label={m['landing.uses.title']()}
        className="focus-visible:ring-ring mt-12 flex snap-x scroll-px-4 gap-5 overflow-x-auto px-4 pb-4 outline-none focus-visible:ring-2 sm:scroll-px-[max(1.5rem,calc(50vw-676px))] sm:px-[max(1.5rem,calc(50vw-676px))]"
      >
        {USES.map(({ id, image }) => (
          <article
            key={id}
            className="w-[78vw] shrink-0 snap-start sm:w-[24rem] xl:w-[26rem]"
          >
            <img
              src={showcaseImage(image)}
              alt={tDynamic(`showcase.${image}.title`)}
              loading="lazy"
              className="bg-muted aspect-[4/5] w-full rounded-xl object-cover"
            />
            <h3 className="display mt-5 text-xl">
              {tDynamic(`landing.uses.${id}.title`)}
            </h3>
            <p className="text-muted-foreground mt-2 leading-relaxed">
              {tDynamic(`landing.uses.${id}.description`)}
            </p>
          </article>
        ))}
      </div>
    </section>
  );
}
