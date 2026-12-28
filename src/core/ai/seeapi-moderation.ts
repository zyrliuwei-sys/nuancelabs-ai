import { z } from 'zod';

// https://www.seeapi.com/docs/text-nsfw-filter/text-moderation
const textCategories = [
  'sexual_explicit',
  'sexual_suggestive',
  'sexual_minors',
] as const;

export type ReviewInput =
  | { kind: 'text'; text: string }
  | { kind: 'image'; url: string; resolution?: string }
  | { kind: 'video'; url: string };

export type ReviewResult =
  | { status: 'pending'; id: string; retryAfterMs: number }
  | { status: 'passed' | 'blocked' | 'unavailable' };

export function reviewRequest(input: ReviewInput) {
  const provider = 'seeapi';
  switch (input.kind) {
    case 'text':
      return {
        provider,
        model: 'text-nsfw-filter',
        endpoint: 'text-moderation',
        input: { text: input.text, categories: textCategories, threshold: 0.3 },
      };
    case 'image': {
      // 2.0 only takes JPEG/PNG up to 32 MP. Use the URL filter for WebP,
      // unlabelled assets and 8K. Never retry a rejection on another model.
      const v2 =
        input.resolution !== '8K' &&
        /\.(png|jpe?g)$/i.test(input.url.split(/[?#]/)[0]);
      return {
        provider,
        model: v2 ? 'nsfw-filter-2' : 'nsfw-filter',
        endpoint: 'image-moderation',
        input: {
          image_url: input.url,
          strict_special_care: true,
          ...(v2 ? { threshold: 0.5 } : { threshold_offset: 0 }),
        },
      };
    }
    case 'video':
      return {
        provider,
        model: 'video-nsfw-filter',
        endpoint: 'video-moderation',
        input: {
          video_url: input.url,
          num_frames: 32,
          strict_special_care: true,
          threshold_offset: 0,
          return_frames: 'none',
        },
      };
  }
}

const assessment = z.object({
  flagged: z.boolean(),
  reason: z.string().optional(),
  categories: z.unknown().optional(),
  output: z.unknown().optional(),
});
const inference = z.object({
  id: z.string().min(1),
  object: z.literal('inference'),
  provider: z.literal('seeapi'),
  model: z.string(),
  endpoint: z.string(),
  status: z.string(),
  error: z.null().optional(),
  result: z.object({ type: z.literal('json'), data: assessment }).nullish(),
});
const textReport = z.record(z.string(), z.object({ flagged: z.boolean() }));
const imageReport = z.object({
  nsfw: z.array(z.string()),
  special_care: z.array(z.string()),
});
const videoReport = z.object({
  scope: z.literal('sampled_frames'),
  sampling_complete: z.literal(true),
  checked_frames: z.number().int().positive(),
  nsfw_detected: z.boolean(),
  flagged_frame_count: z.number().int().nonnegative(),
  frames: z.array(
    z.object({
      nsfw_detected: z.boolean(),
      nsfw: z.array(z.string()),
      special: z.array(z.string()).optional(),
    })
  ),
});

// Only a complete negative assessment for the requested task can pass.
// Neither HTTP 200 nor a successful execution is a content verdict.
export function readReview(
  body: unknown,
  expected: ReturnType<typeof reviewRequest>,
  id: string | undefined,
  retryAfterMs: number
): ReviewResult {
  const invalid = { status: 'unavailable' } as const;
  const blocked = { status: 'blocked' } as const;
  const parsed = inference.safeParse(body);
  if (!parsed.success) return invalid;
  const task = parsed.data;
  if (
    (id !== undefined && task.id !== id) ||
    task.model !== expected.model ||
    task.endpoint !== expected.endpoint
  )
    return invalid;
  if (task.status === 'processing' || task.status === 'queued')
    return { status: 'pending', id: task.id, retryAfterMs };
  if (task.status !== 'succeeded' || !task.result) return invalid;
  const data = task.result.data;
  if (data.flagged || data.reason === 'content_policy_blocked') return blocked;

  if (expected.endpoint === 'text-moderation') {
    const report = textReport.safeParse(data.categories);
    if (!report.success || textCategories.some((name) => !report.data[name]))
      return invalid;
    if (textCategories.some((name) => report.data[name].flagged))
      return blocked;
  } else if (expected.endpoint === 'image-moderation') {
    const report = imageReport.safeParse(data.categories);
    if (!report.success) return invalid;
    if (report.data.nsfw.length || report.data.special_care.length)
      return blocked;
  } else {
    const report = videoReport.safeParse(data.output);
    if (!report.success) return invalid;
    const output = report.data;
    if (output.checked_frames !== output.frames.length) return invalid;
    if (
      output.nsfw_detected ||
      output.flagged_frame_count ||
      output.frames.some(
        (f) => f.nsfw_detected || f.nsfw.length || f.special?.length
      )
    )
      return blocked;
  }
  return { status: 'passed' };
}
