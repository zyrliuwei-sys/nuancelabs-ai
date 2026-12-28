import { SeeApiError, SeeApiProvider } from '@/core/ai/seeapi-provider';
import { AITaskStatus as ProviderStatus } from '@/core/ai/types';
import type { AiTask } from '@/config/db/schema';
import {
  buildModelInput,
  getGenerationModel,
  modelEndpoint,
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
import { getBalance } from '@/modules/credits/service';
import { getStorage } from '@/modules/storage/service';

/** Runs in progress per user. Bounds spend and upstream load. */
export const MAX_OPEN_TASKS = 8;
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

  if (typeof body?.imageUrl !== 'string' || !body.imageUrl)
    throw new GenerationError('Add an image first');
  const extension = await uploadExtension(body.imageUrl);
  if (!extension) throw new GenerationError('Upload the image again');
  if (!model.imageFormats.includes(extension))
    throw new GenerationError(
      `${model.name} accepts ${model.imageFormats.join(', ').toUpperCase()} images`
    );
  return body.imageUrl;
}

/** The sound must be a file this site stored, for the same reason. */
async function resolveSourceAudio(body: any): Promise<string> {
  if (typeof body?.audioUrl !== 'string' || !body.audioUrl)
    throw new GenerationError('Add a sound file first');
  const extension = await uploadExtension(body.audioUrl);
  if (extension !== 'mp3' && extension !== 'wav')
    throw new GenerationError('Upload the sound file again');
  return body.audioUrl;
}

/** The extension of a file in this site's storage, or '' for any other URL. */
async function uploadExtension(url: string): Promise<string> {
  const storage = await getStorage();
  if (!storage)
    throw new GenerationError('Uploads are not available right now');
  // Every upload is `<public base>/<md5>.<ext>`.
  const base = (storage.getPublicUrl({ key: '' }) || '').replace(/\/+$/, '');
  if (!base.startsWith('https://') || !url.startsWith(`${base}/`)) return '';
  const file = url.slice(base.length + 1);
  return /^[a-f0-9]{32}\.([a-z0-9]+)$/.exec(file)?.[1] ?? '';
}

/**
 * Validate, charge and submit a request. Every result is its own task with its
 * own charge, so one that fails refunds only itself.
 */
export async function startGenerations(
  userId: string,
  body: any
): Promise<GenerationView[]> {
  const parsed = parseGenerationRequest(body);
  if ('error' in parsed) throw new GenerationError(parsed.error);
  const { model, prompt, options, credits, count } = parsed;

  // Before charging: nothing can run without a provider key.
  if (!(await getProvider()))
    throw new GenerationError('Generation is not available yet');
  const byReference = options.mode === 'reference-to-video';
  if (byReference) options.audioUrl = await resolveSourceAudio(body);
  if (
    modeNeedsImage(options.mode) ||
    (byReference && (body.imageUrl || body.sourceTaskId))
  )
    options.imageUrl = await resolveSourceImage(userId, body, model);
  if ((await countTasks({ userId, open: true })) + count > MAX_OPEN_TASKS)
    throw new GenerationError(
      `You can run ${MAX_OPEN_TASKS} generations at a time. Wait for one to finish.`
    );
  // All or nothing for the usual case. Each charge below is still guarded, so
  // a concurrent request can only make this start fewer, never overdraw.
  if (count > 1 && (await getBalance(userId)) < credits * count)
    throw new GenerationError('Insufficient credits');

  const tasks: AiTask[] = [];
  for (let i = 0; i < count; i++) {
    try {
      tasks.push(
        await createTask({
          userId,
          mediaType: model.mediaType,
          provider: 'seeapi',
          model: model.id,
          prompt,
          costCredits: credits,
          options,
        })
      );
    } catch (error: any) {
      // Whatever was already charged must still be submitted and returned.
      if (tasks.length) break;
      if (error?.message === 'Insufficient credits')
        throw new GenerationError('Insufficient credits');
      throw error;
    }
  }
  return Promise.all(
    tasks.map(async (task) => {
      try {
        return toView(await advance(task));
      } catch (error) {
        // The task is saved; the next poll moves it forward.
        console.error('generation submit failed:', task.id, error);
        return toView(task);
      }
    })
  );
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
              endpoint: modelEndpoint(model, options.mode),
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
