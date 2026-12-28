import { Link } from '@/core/i18n/navigation';
import { MovingPicture } from '@/components/moving-picture';

/** A picture, a name and a line of text that link to a page. */
export function EffectCard({
  href,
  image,
  clip,
  name,
  description,
}: {
  href: string;
  image: string;
  clip?: string;
  name: string;
  description?: string;
}) {
  return (
    <Link
      href={href}
      className="group focus-visible:ring-ring focus-visible:ring-offset-background block rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-offset-4"
    >
      <span className="bg-muted block aspect-[4/3] overflow-hidden">
        <MovingPicture
          src={image}
          clip={clip}
          alt=""
          className="size-full object-cover transition-transform duration-700 group-hover:scale-105 motion-reduce:transition-none"
        />
      </span>
      <span className="display type-h3 mt-3 block">{name}</span>
      {description && (
        <span className="text-muted-foreground mt-1 block leading-relaxed">
          {description}
        </span>
      )}
    </Link>
  );
}
