import { ArrowRight } from 'lucide-react';

import { tDynamic } from '@/core/i18n/dynamic';
import { Link } from '@/core/i18n/navigation';
import { showcaseImage } from '@/config/showcase';
import { cn } from '@/lib/utils';
import { m } from '@/paraglide/messages.js';

function Tool({
  id,
  href,
  image,
  className,
  imageClassName,
}: {
  id: string;
  href: string;
  image: string;
  className?: string;
  imageClassName: string;
}) {
  return (
    <article className={className}>
      <div className="bg-muted overflow-hidden rounded-xl">
        <img
          src={showcaseImage(image)}
          alt={tDynamic(`landing.features.${id}.alt`)}
          loading="lazy"
          className={cn('reveal w-full object-cover', imageClassName)}
        />
      </div>
      <h3 className="display mt-6 text-2xl sm:text-3xl">
        {tDynamic(`landing.features.${id}.title`)}
      </h3>
      <p className="text-muted-foreground mt-3 max-w-xl leading-relaxed">
        {tDynamic(`landing.features.${id}.description`)}
      </p>
      <p className="text-muted-foreground mt-3 max-w-xl leading-relaxed">
        {tDynamic(`landing.features.${id}.detail`)}
      </p>
      <Link
        href={href}
        className="group mt-5 inline-flex items-center gap-2 font-medium underline decoration-from-font underline-offset-4"
      >
        {tDynamic(`landing.features.${id}.action`)}
        <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
      </Link>
    </article>
  );
}

export function Features() {
  return (
    <section id="features" className="px-4 pt-24 sm:px-6 sm:pt-36">
      <div className="mx-auto max-w-[1352px]">
        <h2 className="display max-w-4xl text-3xl text-balance sm:text-5xl">
          {m['landing.features.title']()}
        </h2>
        <div className="mt-12 grid gap-x-8 gap-y-16 md:grid-cols-12">
          <Tool
            id="text"
            href="/create?type=video"
            image="lanterns"
            className="md:col-span-7"
            imageClassName="aspect-[16/10]"
          />
          <Tool
            id="frame"
            href="/create?type=video"
            image="boat"
            className="md:col-span-5 md:pt-40"
            imageClassName="aspect-[4/3]"
          />
          <Tool
            id="still"
            href="/create?type=image"
            image="vase"
            className="md:col-span-8 md:col-start-3"
            imageClassName="aspect-[2/1]"
          />
        </div>
      </div>
    </section>
  );
}
