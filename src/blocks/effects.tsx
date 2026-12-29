import { tDynamic } from '@/core/i18n/dynamic';
import { Link } from '@/core/i18n/navigation';
import { effectImage } from '@/config/effects';
import { clipOf } from '@/config/showcase';
import { cn } from '@/lib/utils';
import { m } from '@/paraglide/messages.js';
import { MovingPicture } from '@/components/moving-picture';
import { SectionHeading } from '@/components/section-heading';
import { buttonVariants } from '@/components/ui/button';

const PICKS = [
  { id: 'claymation', position: 'object-[48%_50%]' },
  { id: '3d-zoom', position: 'object-center' },
  { id: 'old-photo', position: 'object-[52%_50%]' },
  { id: 'pixel-art', position: 'object-[36%_50%]' },
  { id: 'talking-photo', position: 'object-center' },
  { id: 'product-video', position: 'object-[46%_50%]' },
  { id: 'camera-moves', position: 'object-[45%_50%]' },
  { id: 'poster-design', position: 'object-center' },
];

/**
 * Eight tall frames across the screen; the one pointed at opens wider. A phone
 * shows the first four.
 */
export function Effects() {
  return (
    <section id="effects" className="section-gap">
      <div className="pad">
        <SectionHeading
          title={m['landing.effects.title']()}
          text={m['landing.effects.description']()}
        />
      </div>
      <ul className="mt-10 grid grid-cols-2 gap-x-0.75 gap-y-5 sm:mt-12 lg:flex">
        {PICKS.map(({ id, position }, index) => (
          <li
            key={id}
            className={cn(
              'min-w-0 transition-[flex-grow] duration-500 motion-reduce:transition-none lg:flex-1 lg:focus-within:grow-[2.4] lg:hover:grow-[2.4]',
              index > 3 && 'max-sm:hidden'
            )}
          >
            <Link
              href={`/effects/${id}`}
              className="focus-visible:ring-ring block outline-none focus-visible:ring-2 focus-visible:ring-inset"
            >
              <MovingPicture
                src={effectImage(id)}
                clip={clipOf(effectImage(id))}
                alt=""
                className={cn(
                  'h-37 w-full object-cover sm:h-56 lg:h-[clamp(18.75rem,33vw,34rem)]',
                  position
                )}
              />
              <span className="block px-2.5 pt-3.5 text-[1.0625rem] leading-snug font-medium">
                {tDynamic(`effects.${id}.name`)}
              </span>
            </Link>
          </li>
        ))}
      </ul>
      <div className="pad mt-8">
        <Link
          href="/effects"
          className={cn(
            buttonVariants({ variant: 'secondary' }),
            'h-12 px-5.5 text-base font-semibold'
          )}
        >
          {m['landing.effects.all']()}
        </Link>
      </div>
    </section>
  );
}
