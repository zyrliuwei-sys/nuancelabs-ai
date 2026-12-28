import { Link } from '@/core/i18n/navigation';
import { cn } from '@/lib/utils';
import { m } from '@/paraglide/messages.js';
import { buttonVariants } from '@/components/ui/button';

/** Closes the page on the brand scene at night, text below the picture. */
export function CTA() {
  return (
    <section>
      <img
        src="/imgs/light/night.webp"
        alt=""
        loading="lazy"
        width={1920}
        height={823}
        className="bg-muted h-[46vh] min-h-72 w-full object-cover object-[57%_60%]"
      />
      <div className="mx-auto flex max-w-[1400px] flex-col items-start gap-8 px-4 py-16 sm:px-6 sm:py-24 md:flex-row md:items-end md:justify-between">
        <div>
          <h2 className="display max-w-3xl text-4xl text-balance sm:text-6xl">
            {m['landing.cta.headline']()}
          </h2>
          <p className="text-muted-foreground mt-5 max-w-xl text-lg leading-relaxed">
            {m['landing.cta.subheadline']()}
          </p>
        </div>
        <Link
          href="/create"
          className={cn(buttonVariants(), 'h-12 px-7 text-base')}
        >
          {m['landing.nav.create']()}
        </Link>
      </div>
    </section>
  );
}
