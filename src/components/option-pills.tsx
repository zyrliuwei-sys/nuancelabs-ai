import { useId, type ReactNode } from 'react';

import { cn } from '@/lib/utils';

/** A single choice shown as segments. Native radios, so arrow keys work. */
export function OptionPills<T extends string | number>({
  label,
  options,
  value,
  onChange,
  className,
  hideLabel,
}: {
  label: string;
  options: { value: T; label: ReactNode }[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
  hideLabel?: boolean;
}) {
  const name = useId();
  return (
    <fieldset
      aria-label={label}
      className={cn(
        'flex flex-wrap items-center justify-between gap-x-4 gap-y-2',
        className
      )}
    >
      {!hideLabel && <span aria-hidden>{label}</span>}
      <div className="bg-muted flex flex-wrap gap-0.5 rounded-md p-0.75">
        {options.map((option) => (
          <label
            key={option.value}
            className="text-muted-foreground hover:text-foreground has-checked:bg-foreground has-checked:text-background has-focus-visible:ring-ring inline-flex min-h-10 min-w-10 cursor-pointer items-center justify-center gap-1.5 rounded-sm px-3 font-medium transition-colors has-focus-visible:ring-2"
          >
            <input
              type="radio"
              className="sr-only"
              name={name}
              checked={option.value === value}
              onChange={() => onChange(option.value)}
            />
            {option.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
