import { normalizeSeeApiConfigs } from '@/config/seeapi';

import {
  readReview,
  reviewRequest,
  type ReviewInput,
  type ReviewResult,
} from './seeapi-moderation';
import {
  AITaskStatus,
  type AIConfigs,
  type AIGenerateParams,
  type AIProvider,
  type AITaskResult,
} from './types';

/**
 * A SeeAPI call failed. `retryable` means the outcome is unknown or temporary
 * (timeout, 409, 429, 5xx): keep the task and send the same request again with
 * the same idempotency key. Otherwise the request was refused for good.
 */
export class SeeApiError extends Error {
  constructor(
    message: string,
    readonly retryable: boolean,
    readonly status?: number
  ) {
    super(message);
    this.name = 'SeeApiError';
  }
}

/** Image and video generation through SeeAPI's asynchronous task API. */
export class SeeApiProvider implements AIProvider {
  readonly name = 'seeapi';
  configs: AIConfigs;
  private baseUrl: string;
  private apiKey: string;

  constructor(configs: { apiKey: string; baseUrl?: string }) {
    const values = normalizeSeeApiConfigs({
      seeapi_base_url: configs.baseUrl || '',
      seeapi_api_key: configs.apiKey,
    });
    this.configs = {};
    this.baseUrl = values.seeapi_base_url;
    this.apiKey = values.seeapi_api_key;
  }

  private async request(path: string, init: RequestInit): Promise<Response> {
    let response: Response;
    try {
      response = await fetch(`${this.baseUrl}${path}`, {
        ...init,
        headers: {
          Accept: 'application/json',
          Authorization: `Bearer ${this.apiKey}`,
          ...init.headers,
        },
        // Workers reject 'error'. A 3xx is not followed and fails the ok check.
        redirect: 'manual',
        signal: init.signal ?? AbortSignal.timeout(25_000),
      });
    } catch {
      throw new SeeApiError('SeeAPI could not be reached', true);
    }
    if (!response.ok) {
      // Error bodies can carry account details. Keep only the status.
      await response.body?.cancel();
      const { status } = response;
      throw new SeeApiError(
        `SeeAPI request failed (HTTP ${status})`,
        status === 408 || status === 409 || status === 429 || status >= 500,
        status
      );
    }
    return response;
  }

  private async generation(path: string, init: RequestInit) {
    const response = await this.request(path, init);
    const data: any = await response.json().catch(() => null);
    if (!data?.generation?.id)
      throw new SeeApiError('SeeAPI returned an unexpected response', true);
    return data.generation;
  }

  /** Inferences use their own API and return a top-level task object. */
  async review(
    input: ReviewInput,
    request: { key: string } | { id: string },
    signal?: AbortSignal
  ): Promise<ReviewResult> {
    const body = reviewRequest(input);
    const response =
      'id' in request
        ? await this.request(
            `/v1/inferences/${encodeURIComponent(request.id)}`,
            {
              method: 'GET',
              signal,
            }
          )
        : await this.request('/v1/inferences', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Idempotency-Key': request.key,
            },
            body: JSON.stringify(body),
            signal,
          });
    const seconds = Number(response.headers.get('Retry-After'));
    return readReview(
      await response.json().catch(() => null),
      body,
      'id' in request ? request.id : undefined,
      Number.isFinite(seconds) && seconds > 0 ? seconds * 1000 : 2000
    );
  }

  /**
   * `options`: `{ endpoint, input, idempotencyKey }`. Reuse the key only to
   * retry the identical request; SeeAPI then returns the original task.
   */
  async generate({
    params,
  }: {
    params: AIGenerateParams;
  }): Promise<AITaskResult> {
    const { endpoint, input, idempotencyKey } = params.options ?? {};
    if (!params.model || !endpoint || !idempotencyKey)
      throw new Error('model, endpoint and idempotencyKey are required');
    const generation = await this.generation('/v1/generations', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Idempotency-Key': idempotencyKey,
      },
      body: JSON.stringify({ model: params.model, endpoint, input }),
    });
    return { taskId: generation.id, taskStatus: AITaskStatus.PROCESSING };
  }

  async query({ taskId }: { taskId: string }): Promise<AITaskResult> {
    const generation = await this.generation(
      `/v1/generations/${encodeURIComponent(taskId)}`,
      { method: 'GET' }
    );
    if (generation.id !== taskId)
      throw new SeeApiError('SeeAPI returned a different generation', true);
    const assets: any[] = Array.isArray(generation.result?.assets)
      ? generation.result.assets
      : [];
    const urls = (type: string) =>
      assets
        .filter(
          (asset) =>
            asset?.type === type &&
            typeof asset.url === 'string' &&
            /^https:\/\//.test(asset.url)
        )
        .map((asset) => asset.url as string);
    const statuses: Record<string, AITaskStatus> = {
      processing: AITaskStatus.PROCESSING,
      succeeded: AITaskStatus.SUCCESS,
      failed: AITaskStatus.FAILED,
      canceled: AITaskStatus.FAILED,
      refunded: AITaskStatus.FAILED,
      expired: AITaskStatus.FAILED,
    };
    return {
      taskId,
      // An unknown state is not a failure: keep polling.
      taskStatus: statuses[generation.status] ?? AITaskStatus.PROCESSING,
      taskInfo: {
        videos: urls('video').map((videoUrl) => ({ videoUrl })),
        images: urls('image').map((imageUrl) => ({ imageUrl })),
        status: generation.status,
      },
    };
  }
}
