import { cn } from '@/lib/utils';

/** A title and what follows it, read as one paragraph in two tones. */
export function SectionHeading({
  title,
  text,
  as: Heading = 'h2',
  className,
}: {
  title: string;
  text?: string;
  as?: 'h1' | 'h2';
  className?: string;
}) {
  return (
    <div className={cn('display type-h2 max-w-[23em]', className)}>
      <Heading className="inline">{title}</Heading>
      {text && <p className="text-muted-foreground inline"> {text}</p>}
    </div>
  );
}
