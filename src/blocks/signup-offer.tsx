import { Link } from '@/core/i18n/navigation';
import { cn } from '@/lib/utils';
import { m } from '@/paraglide/messages.js';
import { usePublicConfig } from '@/hooks/use-public-config';

/**
 * The free images a new account gets. Renders nothing while signup credits
 * are off, so the page never promises something the server won't give.
 */
export function SignupOffer({
  action,
  className,
}: {
  /** Add a link to the sign-up page. */
  action?: boolean;
  className?: string;
}) {
  const { data: configs } = usePublicConfig();
  const count = Number(configs?.signup_free_images) || 0;
  if (!count) return null;
  const days = configs?.signup_free_days;
  return (
    <p className={cn('text-muted-foreground', className)}>
      <strong className="text-foreground font-semibold">
        {count === 1
          ? m['common.signup_offer.one']()
          : m['common.signup_offer.many']({ count })}
      </strong>{' '}
      {days && `${m['common.signup_offer.days']({ count: days })} `}
      {m['common.signup_offer.limit']()}
      {action && (
        <>
          {' '}
          <Link
            href="/sign-up"
            className="text-foreground underline underline-offset-4"
          >
            {m['common.signup_offer.action']()}
          </Link>
        </>
      )}
    </p>
  );
}
