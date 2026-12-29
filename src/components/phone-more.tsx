import { useId, useState } from 'react';

import { cn } from '@/lib/utils';

/** Text a phone shows on request. Wider screens always show it. */
export function PhoneMore({
  text,
  more,
  less,
  about,
  className,
}: {
  text: string;
  more: string;
  less: string;
  /** What the text is about, for the button's accessible name. */
  about: string;
  className?: string;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const label = open ? less : more;
  return (
    <div className={className}>
      <p id={id} className={cn(!open && 'max-sm:hidden')}>
        {text}
      </p>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        aria-label={`${label}: ${about}`}
        className="focus-visible:ring-ring min-h-10 underline underline-offset-4 outline-none focus-visible:ring-2 sm:hidden"
        onClick={() => setOpen(!open)}
      >
        {label}
      </button>
    </div>
  );
}
