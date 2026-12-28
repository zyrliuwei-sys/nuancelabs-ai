import { createFileRoute } from '@tanstack/react-router';
import { requireCreator } from '@/server/generations/access';
import { InputReviewError } from '@/server/generations/moderation';
import {
  GenerationError,
  startGenerations,
  toView,
} from '@/server/generations/service';

import { countTasks, getTasks } from '@/modules/ai-tasks/service';
import { enforceMinIntervalRateLimit } from '@/lib/rate-limit';
import { respData, respErr, respPage } from '@/lib/resp';
import { m } from '@/paraglide/messages.js';

async function GET({ request }: { request: Request }) {
  try {
    const access = await requireCreator(request);
    if ('error' in access) return respErr(access.error);

    const { searchParams } = new URL(request.url);
    const page = Math.max(1, parseInt(searchParams.get('page') || '1') || 1);
    const limit = Math.min(
      50,
      Math.max(1, parseInt(searchParams.get('pageSize') || '12') || 12)
    );
    const type = searchParams.get('type');
    const mediaType = type === 'video' || type === 'image' ? type : undefined;
    const [tasks, total] = await Promise.all([
      getTasks({ userId: access.userId, mediaType, page, limit }),
      countTasks({ userId: access.userId, mediaType }),
    ]);
    return respPage(tasks.map(toView), total);
  } catch {
    console.error('Could not list generations');
    return respErr('Could not load your creations');
  }
}

async function POST({ request }: { request: Request }) {
  const limited = enforceMinIntervalRateLimit(request, {
    intervalMs: 500,
    keyPrefix: 'generate',
  });
  if (limited) return limited;
  try {
    const access = await requireCreator(request, { checkInvite: true });
    if ('error' in access) return respErr(access.error);
    const userLimited = enforceMinIntervalRateLimit(request, {
      intervalMs: 2000,
      keyPrefix: 'generate',
      extraKey: access.userId,
    });
    if (userLimited) return userLimited;

    const body = await request.json().catch(() => null);
    return respData({ items: await startGenerations(access.userId, body) });
  } catch (error) {
    if (error instanceof InputReviewError) {
      if (error.reason === 'prompt')
        return respErr(m['studio.prompt_blocked']());
      if (error.reason === 'image') return respErr(m['studio.image_blocked']());
      return respErr(m['studio.check_unavailable']());
    }
    if (error instanceof GenerationError) return respErr(error.message);
    console.error('Could not start generation');
    return respErr('Could not start the generation. Try again.');
  }
}

export const Route = createFileRoute('/api/generations')({
  server: { handlers: { GET, POST } },
});
