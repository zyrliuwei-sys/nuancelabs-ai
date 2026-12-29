import { useEffect } from 'react';

import { usePathname } from '@/core/i18n/navigation';
import { safeEmbedSetting } from '@/lib/embed-ids';

type ClarityQueue = ((...args: unknown[]) => void) & { q?: unknown[][] };

/**
 * Microsoft Clarity records visits, so it never starts on a dashboard page.
 * A recording that began on a public page can still move into one: AppLayout
 * and GenerationCard are masked with `data-clarity-mask`.
 */
export function Clarity({
  projectId: raw,
  allowed,
  consentMode,
}: {
  projectId: string;
  /** False until the visitor accepts, when the cookie banner is on. */
  allowed: boolean;
  consentMode: boolean;
}) {
  const projectId = safeEmbedSetting('clarity_project_id', raw);
  const dashboard = /^\/(admin|settings)(\/|$)/.test(usePathname());

  useEffect(() => {
    const page = window as Window & { clarity?: ClarityQueue };
    if (!projectId || !allowed || dashboard || page.clarity) return;
    const queue: ClarityQueue = (...args) => {
      (queue.q ??= []).push(args);
    };
    page.clarity = queue;
    if (consentMode)
      queue('consentv2', {
        ad_Storage: 'granted',
        analytics_Storage: 'granted',
      });
    const script = document.createElement('script');
    script.id = 'clarity-loader';
    script.async = true;
    script.src = `https://www.clarity.ms/tag/${projectId}`;
    document.head.append(script);
  }, [projectId, allowed, dashboard, consentMode]);

  return null;
}
