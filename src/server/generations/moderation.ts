import { z } from 'zod';

import type { ReviewInput, ReviewResult } from '@/core/ai/seeapi-moderation';
import { SeeApiError, type SeeApiProvider } from '@/core/ai/seeapi-provider';
import type { AiTask } from '@/config/db/schema';
import { AITaskStatus, updateTask } from '@/modules/ai-tasks/service';
import { getUuid } from '@/lib/hash';

export class InputReviewError extends Error {
  constructor(readonly reason: 'prompt' | 'image' | 'unavailable') {
    super(reason);
  }
}

// No user credits or generation tasks until all supplied inputs pass. An
// entire image batch shares this check. Bound the time spent in the POST.
export async function reviewInputs(
  provider: SeeApiProvider,
  prompt: string,
  imageUrl?: string,
  imageResolution?: string
) {
  const inputs: ReviewInput[] = [{ kind: 'text', text: prompt }];
  if (imageUrl)
    inputs.push({ kind: 'image', url: imageUrl, resolution: imageResolution });
  const deadline = Date.now() + 45_000;
  try {
    for (const input of inputs) {
      const key = getUuid();
      let id: string | undefined;
      let delay = 2000;
      while (true) {
        const remaining = deadline - Date.now();
        if (remaining <= 0) throw new InputReviewError('unavailable');
        const result = await provider.review(
          input,
          id ? { id } : { key },
          AbortSignal.timeout(Math.min(remaining, 25_000))
        );
        if (result.status === 'passed') break;
        if (result.status === 'blocked')
          throw new InputReviewError(
            input.kind === 'text' ? 'prompt' : 'image'
          );
        if (result.status !== 'pending')
          throw new InputReviewError('unavailable');
        id = result.id;
        const wait = Math.max(delay, result.retryAfterMs);
        if (Date.now() + wait >= deadline)
          throw new InputReviewError('unavailable');
        await new Promise((resolve) => setTimeout(resolve, wait));
        delay = Math.min(delay * 1.5, 6000);
      }
    }
  } catch (error) {
    if (error instanceof InputReviewError) throw error;
    throw new InputReviewError('unavailable');
  }
}

const reviewState = z.object({
  files: z.array(z.url({ protocol: /^https$/ })).nonempty(),
  resolution: z.string().optional(),
  index: z.number().int().nonnegative(),
  startedAt: z.number(),
  id: z.string().min(1).optional(),
  pollAfter: z.number().optional(),
});
type OutputReview = z.infer<typeof reviewState>;
const REVIEW_WINDOW_MS = 15 * 60_000;

// Keep the exact candidate URLs private in the existing task record while
// reviewing. Only the terminal success write publishes the approved files.
export async function reviewOutputs(
  task: AiTask,
  provider: SeeApiProvider | null,
  state: unknown
) {
  const save = (status: AITaskStatus, taskResult: object) =>
    updateTask({
      taskId: task.id,
      expectedTaskResult: task.taskResult,
      status,
      taskResult,
    });
  const fail = (reason: 'blocked' | 'unavailable') =>
    save(AITaskStatus.FAILED, { moderation: reason });

  const parsed = reviewState.safeParse(state);
  if (!parsed.success || parsed.data.index >= parsed.data.files.length)
    return fail('unavailable');
  const review = parsed.data;
  const expired = () => Date.now() - review.startedAt >= REVIEW_WINDOW_MS;
  if (!provider || (review.pollAfter && Date.now() < review.pollAfter)) {
    if (expired()) return fail('unavailable');
    return;
  }
  while (review.index < review.files.length) {
    // Resume an accepted check even if the user came back much later, but
    // never submit another paid check after the retry window.
    if (!review.id && expired()) return fail('unavailable');
    const url = review.files[review.index];
    const input: ReviewInput =
      task.mediaType === 'video'
        ? { kind: 'video', url }
        : { kind: 'image', url, resolution: review.resolution };
    let result: ReviewResult;
    try {
      result = await provider.review(
        input,
        review.id
          ? { id: review.id }
          : { key: `review-${task.id}-${review.index}` }
      );
    } catch (error) {
      if (!(error instanceof SeeApiError)) throw error;
      if (!error.retryable || expired()) return fail('unavailable');
      review.pollAfter = Date.now() + 5000;
      return save(AITaskStatus.PROCESSING, { review });
    }
    if (result.status === 'pending') {
      if (expired()) return fail('unavailable');
      review.id = result.id;
      review.pollAfter = Date.now() + result.retryAfterMs;
      return save(AITaskStatus.PROCESSING, { review });
    }
    if (result.status !== 'passed') return fail(result.status);
    review.index++;
    delete review.id;
    delete review.pollAfter;
  }
  return save(AITaskStatus.SUCCESS, {
    moderation: 'passed',
    urls: review.files,
  });
}

export async function beginOutputReview(
  task: AiTask,
  provider: SeeApiProvider,
  files: string[],
  resolution?: string
) {
  // Freeze the assets before submitting the first check. A later generation
  // lookup may rotate a signed URL, and retries must have identical bodies.
  const review: OutputReview = {
    files,
    resolution,
    index: 0,
    startedAt: Date.now(),
  };
  const taskResult = { review };
  const claimed = await updateTask({
    taskId: task.id,
    status: AITaskStatus.PROCESSING,
    expectedTaskResult: null,
    taskResult,
  });
  if (claimed)
    await reviewOutputs(
      { ...task, taskResult: JSON.stringify(taskResult) },
      provider,
      review
    );
}
