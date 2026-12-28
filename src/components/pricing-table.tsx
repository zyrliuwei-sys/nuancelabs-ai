import { useId, useState } from 'react';

import { cn } from '@/lib/utils';

export interface PricingPlan {
  id: string;
  name: string;
  description?: string;
  /** Main price, already formatted. */
  price: string;
  /** Small text after the price, e.g. "a month". */
  priceNote?: string;
  /** What is charged and when, e.g. "$180 billed once a year". */
  billing?: string;
  /** The credits this plan gives, e.g. "4,000 credits". */
  creditsLabel: string;
  /** Price per 1,000 credits, so plans can be compared. */
  rate?: string;
  featured?: boolean;
  badge?: string;
  features: string[];
  buttonText: string;
  productId: string;
}

export interface PricingGroup {
  key: string;
  label: string;
  /** Short note in the switch, e.g. "Save 20%". */
  note?: string;
  plans: PricingPlan[];
}

/** A switch between billing types over three plans in one panel. */
export function PricingTable({
  groups,
  defaultGroup,
  label,
  pendingText,
  loadingId,
  onSelect,
}: {
  groups: PricingGroup[];
  defaultGroup?: string;
  /** Accessible name of the switch. */
  label: string;
  pendingText: string;
  /** The plan whose checkout is opening. */
  loadingId?: string | null;
  onSelect: (plan: PricingPlan) => void;
}) {
  const name = useId();
  const [active, setActive] = useState(defaultGroup ?? groups[0].key);
  const current = groups.find((group) => group.key === active) ?? groups[0];

  return (
    <div>
      <fieldset>
        <legend className="sr-only">{label}</legend>
        <div className="bg-muted inline-flex max-w-full flex-wrap gap-0.5 rounded-md p-0.75">
          {groups.map((group) => (
            <label
              key={group.key}
              className={cn(
                'has-focus-visible:ring-ring flex h-10 cursor-pointer items-center gap-2 rounded-sm px-4 font-medium transition-colors has-focus-visible:ring-2',
                group.key === current.key
                  ? 'bg-foreground text-background'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              <input
                type="radio"
                name={name}
                className="sr-only"
                checked={group.key === current.key}
                onChange={() => setActive(group.key)}
              />
              {group.label}
              {group.note && (
                <span className="bg-lit text-on-lit rounded-sm px-1.5 py-0.5 text-sm font-semibold whitespace-nowrap max-sm:hidden">
                  {group.note}
                </span>
              )}
            </label>
          ))}
        </div>
      </fieldset>

      <div className="bg-card mt-6 grid overflow-hidden rounded-lg max-lg:divide-y lg:grid-cols-3">
        {current.plans.map((plan) => (
          <article
            key={plan.id}
            aria-label={plan.name}
            className={cn('flex flex-col p-7', plan.featured && 'bg-secondary')}
          >
            <div className="flex min-h-7.5 items-center justify-between gap-3">
              <h3 className="display type-h3">{plan.name}</h3>
              {plan.badge && (
                <span className="text-lit-text font-semibold whitespace-nowrap">
                  {plan.badge}
                </span>
              )}
            </div>
            {plan.description && (
              <p className="text-muted-foreground">{plan.description}</p>
            )}
            <p className="mt-6 mb-4 flex flex-wrap items-baseline gap-x-2.5">
              <span className="text-[3.75rem] leading-none tracking-[-0.04em]">
                {plan.price}
              </span>
              {plan.priceNote && (
                <span className="text-muted-foreground">{plan.priceNote}</span>
              )}
            </p>
            <p className="text-[1.0625rem] font-semibold">
              {plan.creditsLabel}
            </p>
            <div className="text-muted-foreground leading-relaxed">
              {plan.rate && <p>{plan.rate}</p>}
              {plan.billing && <p>{plan.billing}</p>}
            </div>
            <ul className="border-foreground/15 mt-5 mb-7 space-y-2 border-t pt-5">
              {plan.features.map((feature) => (
                <li key={feature}>{feature}</li>
              ))}
            </ul>
            <button
              type="button"
              className={cn(
                'focus-visible:ring-ring mt-auto h-12 w-full rounded-md font-semibold transition-[background-color,opacity] outline-none hover:opacity-85 focus-visible:ring-2 focus-visible:ring-offset-2 disabled:opacity-50',
                plan.featured ? 'bg-lit text-on-lit' : 'bg-accent'
              )}
              disabled={!!loadingId}
              onClick={() => onSelect(plan)}
            >
              {loadingId === plan.id ? pendingText : plan.buttonText}
            </button>
          </article>
        ))}
      </div>
    </div>
  );
}
