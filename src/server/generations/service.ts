import { SeeApiError, SeeApiProvider } from '@/core/ai/seeapi-provider';
import { AITaskStatus as ProviderStatus } from '@/core/ai/types';
import type { AiTask } from '@/config/db/schema';
import {
  buildModelInput,
  formatName,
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
import { orList } from '@/lib/or-list';

import {
  beginOutputReview,
  InputReviewError,
  reviewInputs,
  reviewOutputs,
} from './moderation';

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
  safety?: 'checking' | 'blocked' | 'unavailable';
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

const taskOptions = (
  task: AiTask
): GenerationOptions & { inputsChecked?: boolean } =>
  parseJson(task.options as string | null);

export function toView(task: AiTask): GenerationView {
  const options = taskOptions(task);
  const result = parseJson(task.taskResult);
  const approved =
    task.status === AITaskStatus.SUCCESS && result?.moderation === 'passed';
  const safety =
    task.status === AITaskStatus.PROCESSING && result?.review
      ? 'checking'
      : result?.moderation === 'blocked' || result?.moderation === 'unavailable'
        ? result.moderation
        : undefined;
  return {
    id: task.id,
    mediaType: task.mediaType,
    mode: options.mode ?? '',
    model: task.model,
    modelName: getGenerationModel(task.model)?.name ?? task.model,
    prompt: task.prompt,
    status: task.status,
    safety,
    credits: task.costCredits,
    aspectRatio: options.aspectRatio ?? '16:9',
    resolution: options.resolution ?? '',
    duration: options.duration ?? null,
    audio: options.audio ?? null,
    urls: approved && Array.isArray(result.urls) ? result.urls : [],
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
): Promise<{ url: string; resolution?: string }> {
  if (typeof body?.sourceTaskId === 'string' && body.sourceTaskId) {
    const source = await findTask(body.sourceTaskId);
    const view =
      source?.userId === userId &&
      !source.deletedAt &&
      source.mediaType === 'image'
        ? toView(source)
        : undefined;
    if (!view?.urls[0])
      throw new GenerationError('That image is no longer available');
    return { url: view.urls[0], resolution: view.resolution };
  }

  if (typeof body?.imageUrl !== 'string' || !body.imageUrl)
    throw new GenerationError('Add an image first');
  const extension = await uploadExtension(body.imageUrl);
  if (!extension) throw new GenerationError('Upload the image again');
  if (!model.imageFormats.includes(extension))
    throw new GenerationError(
      `${model.name} works with ${orList(model.imageFormats.map(formatName))} images`
    );
  return { url: body.imageUrl };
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
  const provider = await getProvider();
  if (!provider) throw new GenerationError('Generation is not available yet');
  const byReference = options.mode === 'reference-to-video';
  if (byReference) options.audioUrl = await resolveSourceAudio(body);
  let sourceResolution: string | undefined;
  if (
    modeNeedsImage(options.mode) ||
    (byReference && (body.imageUrl || body.sourceTaskId))
  ) {
    const source = await resolveSourceImage(userId, body, model);
    options.imageUrl = source.url;
    sourceResolution = source.resolution;
  }
  const checkCapacity = async () => {
    if ((await countTasks({ userId, open: true })) + count > MAX_OPEN_TASKS)
      throw new GenerationError(
        `You can run ${MAX_OPEN_TASKS} generations at a time. Wait for one to finish.`
      );
  };
  await checkCapacity();
  // All or nothing for the usual case. Each charge below is still guarded, so
  // a concurrent request can only make this start fewer, never overdraw.
  if ((await getBalance(userId)) < credits * count)
    throw new GenerationError('Insufficient credits');

  await reviewInputs(provider, prompt, options.imageUrl, sourceResolution);
  // Other runs may have filled the user's slots while a reference was checked.
  await checkCapacity();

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
          options: { ...options, inputsChecked: true },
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
      } catch {
        // The task is saved; the next poll moves it forward.
        console.error('generation submit failed:', task.id);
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
  if (task.taskResult !== null) {
    await reviewOutputs(task, provider, parseJson(task.taskResult)?.review);
    return (await findTask(task.id)) ?? task;
  }
  if (!provider) return task;

  try {
    if (task.taskId) {
      const result = await provider.query({ taskId: task.taskId });
      if (result.taskStatus === ProviderStatus.PROCESSING) return task;
      const urls = [
        ...(task.mediaType === 'video'
          ? (result.taskInfo?.videos ?? []).map((video) => video.videoUrl)
          : (result.taskInfo?.images ?? []).map((image) => image.imageUrl)),
      ].filter((url): url is string => !!url);
      // Finished without a file is a failure too: refund it.
      const ok =
        result.taskStatus === ProviderStatus.SUCCESS && urls.length > 0;
      if (ok)
        await beginOutputReview(
          task,
          provider,
          urls,
          taskOptions(task).resolution
        );
      else
        await updateTask({
          taskId: task.id,
          status: AITaskStatus.FAILED,
          expectedTaskResult: null,
        });
    } else {
      const model = getGenerationModel(task.model);
      const age = Date.now() - new Date(task.createdAt).getTime();
      if (!model || age > SUBMIT_WINDOW_MS) {
        await updateTask({ taskId: task.id, status: AITaskStatus.FAILED });
      } else {
        const options = taskOptions(task);
        // Pending runs created before input checks were enabled also need a pass.
        if (options.inputsChecked !== true)
          await reviewInputs(provider, task.prompt, options.imageUrl);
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
    if (error instanceof InputReviewError) {
      await updateTask({
        taskId: task.id,
        status: AITaskStatus.FAILED,
        expectedTaskResult: null,
        taskResult: {
          moderation:
            error.reason === 'unavailable' ? 'unavailable' : 'blocked',
        },
      });
      return (await findTask(task.id)) ?? task;
    }
    if (!(error instanceof SeeApiError)) throw error;
    console.error('Generation provider error', {
      taskId: task.id,
      retryable: error.retryable,
    });
    // Unknown outcome: keep the task, the next poll retries it. A failed
    // lookup says nothing about the run itself, so it never fails the task.
    if (error.retryable || task.taskId) return task;
    await updateTask({ taskId: task.id, status: AITaskStatus.FAILED });
  }
  return (await findTask(task.id)) ?? task;
}
