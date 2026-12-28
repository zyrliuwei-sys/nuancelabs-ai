import { Calendar } from 'lucide-react';

import { Link } from '@/core/i18n/navigation';

export type BlogCardProps = {
  href: string;
  title: string;
  description?: string;
  image?: string;
  date?: string;
  authorName?: string;
  authorImage?: string;
  /** Small label above the title, e.g. "Sponsored". */
  badge?: string;
};

export function BlogCard({
  href,
  title,
  description,
  image,
  date,
  authorName,
  authorImage,
  badge,
}: BlogCardProps) {
  return (
    <Link href={href} className="group relative flex flex-col">
      {image && (
        <img
          src={image}
          alt={title}
          width={640}
          height={360}
          loading="lazy"
          className="aspect-video w-full object-cover object-center"
        />
      )}
      <div className="flex flex-1 flex-col gap-2.5 pt-4">
        {badge && (
          <span className="text-muted-foreground border-border w-fit rounded-lg border px-2 py-0.5 text-[11px] font-medium tracking-wide uppercase">
            {badge}
          </span>
        )}
        <h3 className="display type-h3 underline-offset-4 group-hover:underline">
          {title}
        </h3>
        {description && (
          <p className="text-muted-foreground line-clamp-3 leading-relaxed">
            {description}
          </p>
        )}
        <div className="text-muted-foreground mt-auto flex items-center gap-2 pt-2 text-sm">
          {date && (
            <span className="inline-flex items-center gap-1.5">
              <Calendar className="size-3.5" />
              {date}
            </span>
          )}
          <span className="flex-1" />
          {(authorName || authorImage) && (
            <span className="inline-flex items-center gap-2">
              {authorImage && (
                <img
                  src={authorImage}
                  alt={authorName || ''}
                  width={20}
                  height={20}
                  loading="lazy"
                  className="size-5 rounded-full object-cover"
                />
              )}
              {authorName}
            </span>
          )}
        </div>
      </div>
    </Link>
  );
}
