import { normalizeSeeApiConfigs } from '@/config/seeapi';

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

  private async request(path: string, init: RequestInit): Promise<any> {
    let response: Response;
    try {
      response = await fetch(`${this.baseUrl}${path}`, {
        ...init,
        headers: {
          Accept: 'application/json',
          Authorization: `Bearer ${this.apiKey}`,
          ...init.headers,
        },
        redirect: 'error',
        signal: AbortSignal.timeout(25_000),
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
    const data = await response.json().catch(() => null);
    if (!data?.generation?.id)
      throw new SeeApiError('SeeAPI returned an unexpected response', true);
    return data.generation;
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
    const generation = await this.request('/v1/generations', {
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
    const generation = await this.request(
      `/v1/generations/${encodeURIComponent(taskId)}`,
      { method: 'GET' }
    );
    const assets: any[] = Array.isArray(generation.result?.assets)
      ? generation.result.assets
      : [];
    const urls = (type: string) =>
      assets
        .filter(
          (asset) => asset?.type === type && /^https:\/\//.test(asset.url ?? '')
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
