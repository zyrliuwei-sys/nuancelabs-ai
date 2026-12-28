import { tDynamic } from '@/core/i18n/dynamic';
import { Link } from '@/core/i18n/navigation';
import { clipOf, sceneImage } from '@/config/showcase';
import { m } from '@/paraglide/messages.js';
import { MovingPicture } from '@/components/moving-picture';
import { SectionHeading } from '@/components/section-heading';

const text = (id: string, field: string) =>
  tDynamic(`landing.features.${id}.${field}`);

const linkClass =
  'text-lit-text inline-block font-semibold underline-offset-4 hover:underline';

const TOOLS = [
  {
    id: 'frame',
    href: '/image-to-video',
    image: 'street',
    position: 'object-center',
  },
  {
    id: 'still',
    href: '/text-to-image',
    image: 'visor',
    position: 'object-[55%_45%]',
  },
];

/** Text to video on a wide frame, the other two tools beneath it. */
export function Features() {
  return (
    <section id="features" className="pad section-gap">
      <SectionHeading
        className="max-w-[18em]"
        title={m['landing.features.title']()}
      />
      <article className="mt-10 sm:mt-12">
        <MovingPicture
          src={sceneImage('rider')}
          clip={clipOf(sceneImage('rider'))}
          alt={m['landing.scenes.rider']()}
          className="h-[clamp(15rem,37vw,33.75rem)] w-full object-cover object-[50%_60%]"
        />
        <div className="mt-6 grid gap-x-10 gap-y-3 leading-relaxed lg:grid-cols-3">
          <div>
            <h3 className="display text-[1.7rem]">{text('text', 'title')}</h3>
            <Link href="/text-to-video" className={`${linkClass} mt-3`}>
              {text('text', 'action')}
            </Link>
          </div>
          <p>{text('text', 'description')}</p>
          <p className="text-muted-foreground">{text('text', 'detail')}</p>
        </div>
      </article>
      <div className="mt-12 grid gap-x-6 gap-y-12 sm:mt-16 lg:grid-cols-[7fr_5fr]">
        {TOOLS.map((tool) => (
          <article key={tool.id} className="leading-relaxed">
            <MovingPicture
              src={sceneImage(tool.image)}
              clip={clipOf(sceneImage(tool.image))}
              alt={tDynamic(`landing.scenes.${tool.image}`)}
              className={`h-[clamp(15rem,28vw,25rem)] w-full object-cover ${tool.position}`}
            />
            <h3 className="display mt-5.5 text-[1.7rem]">
              {text(tool.id, 'title')}
            </h3>
            <p className="mt-2.5 max-w-xl">{text(tool.id, 'description')}</p>
            <p className="text-muted-foreground mt-2 max-w-xl">
              {text(tool.id, 'detail')}
            </p>
            <Link href={tool.href} className={`${linkClass} mt-3.5`}>
              {text(tool.id, 'action')}
            </Link>
          </article>
        ))}
      </div>
    </section>
  );
}
