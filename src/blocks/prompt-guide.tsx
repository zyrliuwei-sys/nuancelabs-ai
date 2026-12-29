import { tDynamic } from '@/core/i18n/dynamic';
import { clipOf, sceneImage } from '@/config/showcase';
import { m } from '@/paraglide/messages.js';
import { MovingPicture } from '@/components/moving-picture';
import { SectionHeading } from '@/components/section-heading';

const DETAILS = ['light', 'camera', 'motion', 'texture'];

/** A scene that dissolves into four details worth writing down. */
export function PromptGuide() {
  return (
    <section id="prompts" className="section-gap">
      <div className="relative">
        <MovingPicture
          src={sceneImage('ballroom')}
          clip={clipOf(sceneImage('ballroom'))}
          alt={m['landing.scenes.ballroom']()}
          className="h-[clamp(18.75rem,42vw,44rem)] w-full object-cover object-[50%_60%]"
        />
        <div aria-hidden className="fade-to-page" />
      </div>
      <div className="pad relative -mt-18">
        <SectionHeading
          title={m['landing.guide.title']()}
          text={m['landing.guide.description']()}
        />
        <div className="phone-swipe mt-10 gap-x-8 gap-y-6.5 sm:mt-12 sm:grid sm:grid-cols-2 lg:grid-cols-4">
          {DETAILS.map((id) => (
            <div key={id} className="border-t pt-4">
              <h3 className="display type-h3">
                {tDynamic(`landing.guide.${id}.title`)}
              </h3>
              <p className="text-muted-foreground mt-2 leading-relaxed">
                {tDynamic(`landing.guide.${id}.description`)}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
