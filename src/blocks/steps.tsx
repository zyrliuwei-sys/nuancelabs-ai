import { tDynamic } from '@/core/i18n/dynamic';
import { clipOf, sceneImage } from '@/config/showcase';
import { m } from '@/paraglide/messages.js';
import { MovingPicture } from '@/components/moving-picture';

const STEPS = ['describe', 'choose', 'refine'];

/** Three steps beside one picture. */
export function Steps() {
  return (
    <section
      id="how-it-works"
      className="pad section-gap grid items-center gap-x-[clamp(2rem,5vw,4.5rem)] gap-y-7 lg:grid-cols-[5fr_7fr]"
    >
      <div>
        <h2 className="display type-h2 mb-7">{m['landing.steps.title']()}</h2>
        <ol>
          {STEPS.map((id) => (
            <li key={id} className="border-t py-4.5">
              <h3 className="display type-h3">
                {tDynamic(`landing.steps.${id}.title`)}
              </h3>
              <p className="text-muted-foreground mt-1.5 leading-relaxed">
                {tDynamic(`landing.steps.${id}.description`)}
              </p>
            </li>
          ))}
        </ol>
      </div>
      <MovingPicture
        src={sceneImage('road')}
        clip={clipOf(sceneImage('road'))}
        alt={m['landing.scenes.road']()}
        className="h-[clamp(16rem,40vw,36.25rem)] w-full object-cover object-[45%_60%]"
      />
    </section>
  );
}
