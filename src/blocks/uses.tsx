import { tDynamic } from '@/core/i18n/dynamic';
import { clipOf, sceneImage } from '@/config/showcase';
import { m } from '@/paraglide/messages.js';
import { MovingPicture } from '@/components/moving-picture';
import { SectionHeading } from '@/components/section-heading';

const USES = [
  { id: 'product', image: 'drive', position: 'object-[36%_50%]' },
  { id: 'social', image: 'rooftop', position: 'object-[58%_50%]' },
  { id: 'story', image: 'dragon', position: 'object-[45%_50%]' },
  { id: 'background', image: 'train', position: 'object-[40%_50%]' },
];

/** Four frames of one height, each as wide as its format. */
export function Uses() {
  return (
    <section id="use-cases" className="pad section-gap">
      <SectionHeading
        title={m['landing.uses.title']()}
        text={m['landing.uses.description']()}
      />
      <div className="phone-swipe mt-10 gap-x-5 gap-y-8 sm:mt-12 sm:grid sm:grid-cols-2 lg:grid-cols-[1.05fr_0.85fr_1.35fr_1.35fr]">
        {USES.map(({ id, image, position }) => (
          <article key={id}>
            <MovingPicture
              src={sceneImage(image)}
              clip={clipOf(sceneImage(image))}
              alt={tDynamic(`landing.scenes.${image}`)}
              className={`h-[clamp(14.5rem,27vw,24.5rem)] w-full object-cover ${position}`}
            />
            <h3 className="display type-h3 mt-4">
              {tDynamic(`landing.uses.${id}.title`)}
            </h3>
            <p className="text-muted-foreground mt-1.5 leading-relaxed">
              {tDynamic(`landing.uses.${id}.description`)}
            </p>
          </article>
        ))}
      </div>
    </section>
  );
}
