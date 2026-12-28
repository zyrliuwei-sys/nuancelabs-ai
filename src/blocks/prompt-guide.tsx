import { tDynamic } from '@/core/i18n/dynamic';
import { m } from '@/paraglide/messages.js';

// Tones come from the brand scale, light to dark, and swap text color with it.
const DETAILS = [
  { id: 'light', className: 'bg-tone-1 text-tone-6' },
  { id: 'camera', className: 'bg-tone-2 text-tone-6' },
  { id: 'motion', className: 'bg-tone-5 text-tone-1' },
  { id: 'texture', className: 'bg-tone-6 text-tone-1' },
];

/** Four panels on the tonal scale, one per detail worth writing down. */
export function PromptGuide() {
  return (
    <section id="prompts" className="px-4 pt-24 sm:px-6 sm:pt-36">
      <div className="mx-auto max-w-[1352px]">
        <h2 className="display text-3xl sm:text-5xl">
          {m['landing.guide.title']()}
        </h2>
        <p className="text-muted-foreground mt-5 max-w-2xl text-lg leading-relaxed">
          {m['landing.guide.description']()}
        </p>
        <div className="mt-12 grid overflow-hidden rounded-xl sm:grid-cols-2 lg:grid-cols-4">
          {DETAILS.map(({ id, className }) => (
            <div
              key={id}
              className={`flex flex-col p-7 lg:min-h-96 ${className}`}
            >
              <h3 className="display text-2xl">
                {tDynamic(`landing.guide.${id}.title`)}
              </h3>
              <p className="mt-4 leading-relaxed lg:mt-auto">
                {tDynamic(`landing.guide.${id}.description`)}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
