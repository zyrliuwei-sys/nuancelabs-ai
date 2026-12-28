import type {
  StorageConfigs,
  StorageDownloadUploadOptions,
  StorageProvider,
  StorageUploadOptions,
  StorageUploadResult,
} from '.';

interface BucketBinding {
  head(key: string): Promise<unknown>;
  get(key: string): Promise<{ body: ReadableStream<Uint8Array> } | null>;
  put(
    key: string,
    body: Uint8Array,
    options: {
      httpMetadata: { contentType: string; contentDisposition: string };
    }
  ): Promise<unknown>;
}

/** Resolve the same provider for real uploads and the admin storage test. */
export function r2FromSettings(settings: Record<string, string>) {
  const bucket = settings.r2_bucket_name;
  if (!bucket) return null;

  let binding: BucketBinding | undefined;
  if (settings.r2_use_binding === 'true') {
    // A binding always targets one bucket. Never silently redirect writes
    // to another bucket or fall back to old keys if its name is changed.
    const { __CF_ENV__: env } = globalThis as typeof globalThis & {
      __CF_ENV__?: { BUCKET?: BucketBinding; R2_BUCKET_NAME?: string };
    };
    if (!env?.BUCKET || env.R2_BUCKET_NAME !== bucket) {
      throw new Error(
        'Check the BUCKET binding and R2_BUCKET_NAME in Wrangler.'
      );
    }
    binding = env.BUCKET;
  } else if (!settings.r2_access_key || !settings.r2_secret_key) {
    return null;
  }

  return new R2Provider(
    {
      accountId: settings.r2_account_id || '',
      accessKeyId: binding ? '' : settings.r2_access_key,
      secretAccessKey: binding ? '' : settings.r2_secret_key,
      bucket,
      uploadPath: settings.r2_upload_path,
      region: 'auto',
      endpoint: settings.r2_endpoint,
      publicDomain: settings.r2_domain?.replace(/\/+$/, ''),
    },
    binding
  );
}

/**
 * R2 storage provider configs
 * @docs https://developers.cloudflare.com/r2/
 */
export interface R2Configs extends StorageConfigs {
  accountId: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucket: string;
  uploadPath?: string;
  region?: string;
  endpoint?: string;
  publicDomain?: string;
}

/**
 * R2 storage provider implementation
 * @website https://www.cloudflare.com/products/r2/
 */
export class R2Provider implements StorageProvider {
  readonly name = 'r2';
  configs: R2Configs;

  constructor(
    configs: R2Configs,
    private readonly binding?: BucketBinding
  ) {
    this.configs = configs;
  }

  private getUploadPath() {
    let uploadPath = this.configs.uploadPath || 'uploads';
    if (uploadPath.startsWith('/')) {
      uploadPath = uploadPath.slice(1);
    }
    if (uploadPath.endsWith('/')) {
      uploadPath = uploadPath.slice(0, -1);
    }
    return uploadPath;
  }

  private getEndpoint() {
    return (
      this.configs.endpoint ||
      `https://${this.configs.accountId}.r2.cloudflarestorage.com`
    );
  }

  async readPrivateFile(key: string) {
    if (!this.binding || this.configs.publicDomain) return null;
    const object = await this.binding.get(`${this.getUploadPath()}/${key}`);
    return object?.body ?? null;
  }

  getPublicUrl = (options: { key: string; bucket?: string }) => {
    const uploadBucket = options.bucket || this.configs.bucket;
    const uploadPath = this.getUploadPath();
    if (
      this.binding &&
      (!this.configs.publicDomain || uploadBucket !== this.configs.bucket)
    ) {
      return undefined;
    }
    const url = `${this.getEndpoint()}/${uploadBucket}/${uploadPath}/${options.key}`;
    return this.configs.publicDomain
      ? `${this.configs.publicDomain}/${uploadPath}/${options.key}`
      : url;
  };

  exists = async (options: { key: string; bucket?: string }) => {
    try {
      const uploadBucket = options.bucket || this.configs.bucket;
      if (!uploadBucket) return false;
      const uploadPath = this.getUploadPath();
      if (this.binding) {
        return (
          uploadBucket === this.configs.bucket &&
          Boolean(await this.binding.head(`${uploadPath}/${options.key}`))
        );
      }
      const url = `${this.getEndpoint()}/${uploadBucket}/${uploadPath}/${options.key}`;

      const { AwsClient } = await import('aws4fetch');
      const client = new AwsClient({
        accessKeyId: this.configs.accessKeyId,
        secretAccessKey: this.configs.secretAccessKey,
        region: this.configs.region || 'auto',
      });

      const response = await client.fetch(
        new Request(url, {
          method: 'HEAD',
        })
      );

      return response.ok;
    } catch {
      return false;
    }
  };

  async uploadFile(
    options: StorageUploadOptions
  ): Promise<StorageUploadResult> {
    try {
      const uploadBucket = options.bucket || this.configs.bucket;
      if (!uploadBucket) {
        return {
          success: false,
          error: 'Bucket is required',
          provider: this.name,
        };
      }

      const bodyArray =
        options.body instanceof Buffer
          ? new Uint8Array(options.body)
          : options.body;

      const uploadPath = this.getUploadPath();

      if (this.binding) {
        if (uploadBucket !== this.configs.bucket) {
          throw new Error('R2 binding does not match the requested bucket');
        }
        const path = `${uploadPath}/${options.key}`;
        await this.binding.put(path, bodyArray, {
          httpMetadata: {
            contentType: options.contentType || 'application/octet-stream',
            contentDisposition: options.disposition || 'inline',
          },
        });
        return {
          success: true,
          location: `r2://${uploadBucket}/${path}`,
          bucket: uploadBucket,
          uploadPath,
          key: options.key,
          filename: options.key.split('/').pop(),
          url: this.getPublicUrl(options),
          provider: this.name,
        };
      }

      // R2 endpoint format: https://<accountId>.r2.cloudflarestorage.com
      // Use custom endpoint if provided, otherwise use default
      const url = `${this.getEndpoint()}/${uploadBucket}/${uploadPath}/${options.key}`;

      const { AwsClient } = await import('aws4fetch');

      // R2 uses "auto" as region for S3 API compatibility
      const client = new AwsClient({
        accessKeyId: this.configs.accessKeyId,
        secretAccessKey: this.configs.secretAccessKey,
        region: this.configs.region || 'auto',
      });

      const headers: Record<string, string> = {
        'Content-Type': options.contentType || 'application/octet-stream',
        'Content-Disposition': options.disposition || 'inline',
        'Content-Length': bodyArray.length.toString(),
      };

      const request = new Request(url, {
        method: 'PUT',
        headers,
        body: bodyArray as any,
      });

      const response = await client.fetch(request);

      if (!response.ok) {
        return {
          success: false,
          error: `Upload failed: ${response.statusText}`,
          provider: this.name,
        };
      }

      const publicUrl =
        this.getPublicUrl({ key: options.key, bucket: uploadBucket }) || url;

      return {
        success: true,
        location: url,
        bucket: uploadBucket,
        uploadPath: uploadPath,
        key: options.key,
        filename: options.key.split('/').pop(),
        url: publicUrl,
        provider: this.name,
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
        provider: this.name,
      };
    }
  }

  async downloadAndUpload(
    options: StorageDownloadUploadOptions
  ): Promise<StorageUploadResult> {
    try {
      const response = await fetch(options.url);
      if (!response.ok) {
        return {
          success: false,
          error: `HTTP error! status: ${response.status}`,
          provider: this.name,
        };
      }

      if (!response.body) {
        return {
          success: false,
          error: 'No body in response',
          provider: this.name,
        };
      }

      const arrayBuffer = await response.arrayBuffer();
      const body = new Uint8Array(arrayBuffer);

      return this.uploadFile({
        body,
        key: options.key,
        bucket: options.bucket,
        contentType: options.contentType,
        disposition: options.disposition,
      });
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
        provider: this.name,
      };
    }
  }
}

/**
 * Create R2 provider with configs
 */
export function createR2Provider(configs: R2Configs): R2Provider {
  return new R2Provider(configs);
}
