import { SeeApiError, SeeApiProvider } from '@/core/ai/seeapi-provider';
import { AITaskStatus as ProviderStatus } from '@/core/ai/types';
import type { AiTask } from '@/config/db/schema';
import {
  buildModelInput,
  getGenerationModel,
  modeNeedsImage,
  parseGenerationRequest,
  type GenerationModel,
  type GenerationOptions,
} from '@/config/generation-models';
import {
  AITaskStatus,
  countTasks,
  createTask,
  findTask,
  updateTask,
} from '@/modules/ai-tasks/service';
import { getAllConfigs } from '@/modules/config/service';
import { getStorage } from '@/modules/storage/service';

/** Runs in progress per user. Bounds spend and upstream load. */
export const MAX_OPEN_TASKS = 4;
/**
 * A run the provider never acknowledged is given up (and refunded) after this.
 * SeeAPI keeps idempotency keys for at least 24 hours, so every retry inside
 * the window lands on the original task instead of starting a second one.
 */
const SUBMIT_WINDOW_MS = 60 * 60 * 1000;

/** An error whose message is meant for the user. */
export class GenerationError extends Error {}

/** What the browser gets. Provider ids and raw results stay on the server. */
export interface GenerationView {
  id: string;
  mediaType: string;
  mode: string;
  model: string;
  modelName: string;
  prompt: string;
  status: string;
  credits: number;
  aspectRatio: string;
  resolution: string;
  duration: number | null;
  audio: boolean | null;
  urls: string[];
  createdAt: string;
}

async function getProvider(): Promise<SeeApiProvider | null> {
  const configs = await getAllConfigs();
  if (!configs.seeapi_api_key) return null;
  return new SeeApiProvider({
    apiKey: configs.seeapi_api_key,
    baseUrl: configs.seeapi_base_url,
  });
}

const parseJson = (value: string | null | undefined): any => {
  try {
    return value ? JSON.parse(value) : {};
  } catch {
    return {};
  }
};

const taskOptions = (task: AiTask): GenerationOptions =>
  parseJson(task.options as string | null);

export function toView(task: AiTask): GenerationView {
  const options = taskOptions(task);
  const urls = parseJson(task.taskResult as string | null).urls;
  return {
    id: task.id,
    mediaType: task.mediaType,
    mode: options.mode ?? '',
    model: task.model,
    modelName: getGenerationModel(task.model)?.name ?? task.model,
    prompt: task.prompt,
    status: task.status,
    credits: task.costCredits,
    aspectRatio: options.aspectRatio ?? '16:9',
    resolution: options.resolution ?? '',
    duration: options.duration ?? null,
    audio: options.audio ?? null,
    urls: Array.isArray(urls) ? urls : [],
    createdAt: new Date(task.createdAt).toISOString(),
  };
}

/**
 * The source image must be one of the user's own finished images, or a file
 * in this site's storage. Arbitrary URLs are refused: the provider would
 * fetch whatever address a caller sent.
 */
async function resolveSourceImage(
  userId: string,
  body: any,
  model: GenerationModel
): Promise<string> {
  if (typeof body?.sourceTaskId === 'string' && body.sourceTaskId) {
    const source = await findTask(body.sourceTaskId);
    const url =
      source?.userId === userId && source.mediaType === 'image'
        ? toView(source).urls[0]
        : undefined;
    if (!url) throw new GenerationError('That image is no longer available');
    return url;
  }

  const imageUrl = typeof body?.imageUrl === 'string' ? body.imageUrl : '';
  if (!imageUrl) throw new GenerationError('Add an image first');
  const storage = await getStorage();
  if (!storage)
    throw new GenerationError('Image uploads are not available right now');
  // Every upload is `<public base>/<md5>.<ext>`.
  const base = (storage.getPublicUrl({ key: '' }) || '').replace(/\/+$/, '');
  const file = imageUrl.startsWith(`${base}/`)
    ? imageUrl.slice(base.length + 1)
    : '';
  const extension = /^[a-f0-9]{32}\.([a-z]+)$/.exec(file)?.[1];
  if (!base.startsWith('https://') || !extension)
    throw new GenerationError('Upload the image again');
  if (!model.imageFormats.includes(extension))
    throw new GenerationError(
      `${model.name} accepts ${model.imageFormats.join(', ').toUpperCase()} images`
    );
  return imageUrl;
}

/** Validate, charge and submit one generation. */
export async function startGeneration(
  userId: string,
  body: unknown
): Promise<GenerationView> {
  const parsed = parseGenerationRequest(body);
  if ('error' in parsed) throw new GenerationError(parsed.error);
  const { model, prompt, options, credits } = parsed;

  // Before charging: nothing can run without a provider key.
  if (!(await getProvider()))
    throw new GenerationError('Generation is not available yet');
  if (modeNeedsImage(options.mode))
    options.imageUrl = await resolveSourceImage(userId, body, model);
  if ((await countTasks({ userId, open: true })) >= MAX_OPEN_TASKS)
    throw new GenerationError(
      `You can run ${MAX_OPEN_TASKS} generations at a time. Wait for one to finish.`
    );

  let task: AiTask;
  try {
    task = await createTask({
      userId,
      mediaType: model.mediaType,
      provider: 'seeapi',
      model: model.id,
      prompt,
      costCredits: credits,
      options,
    });
  } catch (error: any) {
    if (error?.message === 'Insufficient credits')
      throw new GenerationError('Insufficient credits');
    throw error;
  }
  return toView(await advance(task));
}

/** Move an unfinished task forward: submit it, or fetch its latest state. */
export async function refreshGeneration(task: AiTask): Promise<GenerationView> {
  const open =
    task.status === AITaskStatus.PENDING ||
    task.status === AITaskStatus.PROCESSING;
  return toView(open ? await advance(task) : task);
}

async function advance(task: AiTask): Promise<AiTask> {
  const provider = await getProvider();
  if (!provider) return task;

  try {
    if (task.taskId) {
      const result = await provider.query({ taskId: task.taskId });
      if (result.taskStatus === ProviderStatus.PROCESSING) return task;
      const urls = [
        ...(task.mediaType === 'video'
          ? (result.taskInfo?.videos ?? []).map((video) => video.videoUrl)
          : (result.taskInfo?.images ?? []).map((image) => image.imageUrl)),
      ].filter(Boolean);
      // Finished without a file is a failure too: refund it.
      const ok =
        result.taskStatus === ProviderStatus.SUCCESS && urls.length > 0;
      await updateTask({
        taskId: task.id,
        status: ok ? AITaskStatus.SUCCESS : AITaskStatus.FAILED,
        taskResult: ok ? { urls } : undefined,
      });
    } else {
      const model = getGenerationModel(task.model);
      const age = Date.now() - new Date(task.createdAt).getTime();
      if (!model || age > SUBMIT_WINDOW_MS) {
        await updateTask({ taskId: task.id, status: AITaskStatus.FAILED });
      } else {
        const options = taskOptions(task);
        const { taskId } = await provider.generate({
          params: {
            mediaType: task.mediaType as any,
            model: model.id,
            prompt: task.prompt,
            options: {
              endpoint: options.mode,
              input: buildModelInput(model, task.prompt, options),
              idempotencyKey: task.id,
            },
          },
        });
        await updateTask({
          taskId: task.id,
          status: AITaskStatus.PROCESSING,
          providerTaskId: taskId,
        });
      }
    }
  } catch (error) {
    if (!(error instanceof SeeApiError)) throw error;
    console.error('generation provider error:', task.id, error.message);
    // Unknown outcome: keep the task, the next poll retries it. A failed
    // lookup says nothing about the run itself, so it never fails the task.
    if (error.retryable || task.taskId) return task;
    await updateTask({ taskId: task.id, status: AITaskStatus.FAILED });
  }
  return (await findTask(task.id)) ?? task;
}
