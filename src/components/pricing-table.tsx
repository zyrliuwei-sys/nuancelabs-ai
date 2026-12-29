import { useId, useState, type ReactNode } from 'react';
import { Check } from 'lucide-react';

import { cn } from '@/lib/utils';

export interface PricingPlan {
  id: string;
  name: string;
  description?: string;
  /** One decorative picture across the top of the card. */
  image?: { src: string; position?: string };
  /** Main price, already formatted. */
  price: string;
  /** The higher price this one replaces, struck through. */
  oldPrice?: { label: string; value: string };
  /** Small text after the price, e.g. "a month". */
  priceNote?: string;
  /** What is charged and when, e.g. "$180 billed once a year". */
  billing?: string;
  /** The credits this plan gives, e.g. "4,000", and the words after it. */
  credits: string;
  creditsNote: string;
  /** What the credits make, one line per kind of result. */
  yields: ReactNode[];
  /** Price per 1,000 credits, so plans can be compared. */
  rate?: string;
  /** How that rate compares with the smallest plan, e.g. "6% less". */
  rateNote?: string;
  featured?: boolean;
  badge?: string;
  features: ReactNode[];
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

/** A switch between billing types over three plan cards. */
export function PricingTable({
  groups,
  defaultGroup,
  label,
  pendingText,
  moreText,
  lessText,
  loadingId,
  onSelect,
}: {
  groups: PricingGroup[];
  defaultGroup?: string;
  /** Accessible name of the switch. */
  label: string;
  pendingText: string;
  /** A phone shows three features per plan and the rest behind this button. */
  moreText: string;
  lessText: string;
  /** The plan whose checkout is opening. */
  loadingId?: string | null;
  onSelect: (plan: PricingPlan) => void;
}) {
  const name = useId();
  const [active, setActive] = useState(defaultGroup ?? groups[0].key);
  const [allFeatures, setAllFeatures] = useState(false);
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

      <div className="mt-6 grid gap-4 lg:grid-cols-3">
        {current.plans.map((plan, place) => (
          <article
            // By place, so the picture stays put when the switch changes.
            key={place}
            aria-label={plan.name}
            className={cn(
              'bg-card flex flex-col overflow-hidden rounded-lg border p-5 sm:p-6',
              plan.featured && 'border-lit-text ring-lit-text ring-1'
            )}
          >
            {plan.image && (
              <img
                src={plan.image.src}
                alt=""
                loading="lazy"
                decoding="async"
                className="mb-5 h-32 w-full rounded-sm object-cover max-sm:hidden"
                style={{ objectPosition: plan.image.position }}
              />
            )}
            <div className="flex min-h-8 items-center justify-between gap-3">
              <h3 className="display type-h2">{plan.name}</h3>
              {plan.badge && (
                <span className="bg-lit text-on-lit rounded-sm px-2 py-1 text-sm font-semibold whitespace-nowrap">
                  {plan.badge}
                </span>
              )}
            </div>
            {plan.description && (
              <p className="text-muted-foreground mt-1">{plan.description}</p>
            )}

            <p className="mt-6 flex flex-wrap items-baseline gap-x-2.5">
              {plan.oldPrice && (
                <s className="text-muted-foreground text-2xl">
                  <span className="sr-only">{plan.oldPrice.label} </span>
                  {plan.oldPrice.value}
                </s>
              )}
              <span className="text-5xl leading-none font-medium tracking-[-0.04em]">
                {plan.price}
              </span>
              {plan.priceNote && (
                <span className="text-muted-foreground">{plan.priceNote}</span>
              )}
            </p>
            {plan.billing && (
              <p className="text-muted-foreground mt-2">{plan.billing}</p>
            )}
            <button
              type="button"
              className={cn(
                'focus-visible:ring-ring focus-visible:ring-offset-card mt-5 h-12 w-full rounded-md font-semibold transition-[background-color,opacity] outline-none hover:opacity-85 focus-visible:ring-2 focus-visible:ring-offset-2 disabled:opacity-50',
                plan.featured
                  ? 'bg-lit text-on-lit'
                  : 'bg-foreground text-background'
              )}
              disabled={!!loadingId}
              onClick={() => onSelect(plan)}
            >
              {loadingId === plan.id ? pendingText : plan.buttonText}
            </button>

            <div className="bg-muted mt-5 rounded-md p-4">
              <p className="flex flex-wrap items-baseline gap-x-2">
                <span className="text-2xl font-semibold tracking-tight">
                  {plan.credits}
                </span>
                <span className="text-muted-foreground">
                  {plan.creditsNote}
                </span>
              </p>
              {/* Branches from the credits to what they make. */}
              <ul className="mt-1 ml-1.5">
                {plan.yields.map((line, index) => (
                  <li
                    key={index}
                    className="before:border-muted-foreground/50 relative pt-2 pl-5 text-[0.9375rem] leading-snug text-balance before:absolute before:top-0 before:left-0 before:h-[1.2rem] before:w-3 before:rounded-bl-sm before:border-b before:border-l"
                  >
                    {line}
                  </li>
                ))}
              </ul>
              {plan.rate && (
                <p className="text-muted-foreground mt-4 flex min-h-7 flex-wrap items-center justify-between gap-2 text-[0.9375rem]">
                  {plan.rate}
                  {plan.rateNote && (
                    <span className="bg-lit/25 text-foreground rounded-sm px-1.5 py-0.5 font-semibold">
                      {plan.rateNote}
                    </span>
                  )}
                </p>
              )}
            </div>

            <ul className="mt-5 space-y-2.5">
              {plan.features.map((feature, index) => (
                <li
                  key={index}
                  className={cn(
                    'flex gap-3 leading-snug',
                    index > 2 && !allFeatures && 'max-sm:hidden'
                  )}
                >
                  <Check
                    aria-hidden
                    className="text-lit-text mt-0.5 size-4.5 shrink-0"
                  />
                  <span className="text-balance">{feature}</span>
                </li>
              ))}
            </ul>
            {plan.features.length > 3 && (
              <button
                type="button"
                aria-expanded={allFeatures}
                aria-label={`${allFeatures ? lessText : moreText}: ${plan.name}`}
                className="focus-visible:ring-ring mt-2 min-h-10 self-start underline underline-offset-4 outline-none focus-visible:ring-2 sm:hidden"
                onClick={() => setAllFeatures(!allFeatures)}
              >
                {allFeatures ? lessText : moreText}
              </button>
            )}
          </article>
        ))}
      </div>
    </div>
  );
}
