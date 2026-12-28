import { cn } from '@/lib/utils';

/** The five bars of the logo, lighting up in turn while something loads. */
export function ToneBars({ className }: { className?: string }) {
  return (
    <span aria-hidden className={cn('flex h-7 gap-1', className)}>
      {[0, 1, 2, 3, 4].map((index) => (
        <span
          key={index}
          className={cn(
            'tone-bar bg-primary w-1',
            index === 1 && 'mt-0.5 mb-3',
            index === 2 && 'my-2',
            index === 3 && 'mt-3 mb-0.5'
          )}
          style={{ animationDelay: `${index * 140}ms` }}
        />
      ))}
    </span>
  );
}
