import { Link } from '@/core/i18n/navigation';
import { clipOf, sceneImage } from '@/config/showcase';
import { cn } from '@/lib/utils';
import { m } from '@/paraglide/messages.js';
import { MovingPicture } from '@/components/moving-picture';
import { buttonVariants } from '@/components/ui/button';

/** Closes the page on a night scene that dissolves into the footer. */
export function CTA() {
  return (
    <section className="section-gap">
      <div className="relative">
        <MovingPicture
          src={sceneImage('astronaut')}
          clip={clipOf(sceneImage('astronaut'))}
          alt=""
          className="h-[clamp(21rem,44vw,46rem)] w-full object-cover object-[30%_55%]"
        />
        <div aria-hidden className="fade-to-page" />
      </div>
      <div className="pad relative -mt-22 pb-16 sm:pb-22">
        <h2 className="display type-h1">{m['landing.cta.headline']()}</h2>
        <p className="mt-3.5 mb-6 max-w-xl text-lg leading-relaxed">
          {m['landing.cta.subheadline']()}
        </p>
        <Link
          href="/create"
          className={cn(
            buttonVariants(),
            'bg-lit text-on-lit hover:bg-lit/85 h-12 px-5.5 text-base font-semibold'
          )}
        >
          {m['landing.nav.create']()}
        </Link>
      </div>
    </section>
  );
}
