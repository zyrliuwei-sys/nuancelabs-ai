import { useId, type ReactNode } from 'react';

import { cn } from '@/lib/utils';

/** A single choice shown as pills. Native radios, so arrow keys work. */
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
    <fieldset className={className}>
      <legend
        className={cn('mb-2 text-sm font-semibold', hideLabel && 'sr-only')}
      >
        {label}
      </legend>
      <div className="flex flex-wrap gap-1.5">
        {options.map((option) => (
          <label
            key={option.value}
            className="border-border text-muted-foreground hover:text-foreground has-checked:border-primary has-checked:bg-primary/8 has-checked:text-foreground has-focus-visible:ring-ring/50 inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border px-3.5 text-sm font-medium transition-colors has-focus-visible:ring-3"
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
