import { clipOf, sceneImage } from '@/config/showcase';
import { m } from '@/paraglide/messages.js';
import { MovingPicture } from '@/components/moving-picture';
import { SectionHeading } from '@/components/section-heading';

const picture = 'h-[clamp(15rem,31vw,27.5rem)] w-full object-cover';
const caption = 'text-muted-foreground mt-4.5 max-w-lg leading-relaxed';

/** What the product is, then one place at two hours, cut side by side. */
export function About() {
  return (
    <section id="about" className="pad section-gap">
      <SectionHeading
        title={m['landing.about.title']()}
        text={m['landing.about.lead']()}
      />
      <div className="mt-10 grid gap-x-0.75 gap-y-8 max-sm:gap-y-0 sm:mt-12 md:grid-cols-2">
        <figure>
          <MovingPicture
            src={sceneImage('wanderer')}
            clip={clipOf(sceneImage('wanderer'))}
            alt={m['landing.scenes.wanderer']()}
            className={picture}
          />
          <figcaption className={caption}>
            {m['landing.about.name']()}
          </figcaption>
        </figure>
        <figure>
          <MovingPicture
            src={sceneImage('astronaut')}
            clip={clipOf(sceneImage('astronaut'))}
            alt={m['landing.scenes.astronaut']()}
            className={`${picture} object-[40%_50%] max-sm:hidden`}
          />
          <figcaption className={caption}>
            {m['landing.about.focus']()}
          </figcaption>
        </figure>
      </div>
    </section>
  );
}
