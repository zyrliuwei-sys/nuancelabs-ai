/**
 * Models offered in the studio. Shared by the browser (pickers, credit
 * estimate) and the server (validation, the credits actually charged), so the
 * price a user sees is the price they pay. The server never trusts a cost,
 * endpoint or model id from the request; it looks everything up here.
 *
 * `credits` follow SeeAPI's published rates one to one (1 credit here = 1
 * SeeAPI credit, rounded up per run). Update them when the upstream price
 * changes: https://www.seeapi.com/api-pricing/
 */

export type MediaType = 'video' | 'image';
export const GENERATION_MODES = [
  'text-to-video',
  'image-to-video',
  'text-to-image',
  'image-to-image',
] as const;
export type GenerationMode = (typeof GENERATION_MODES)[number];

export interface GenerationModel {
  id: string;
  name: string;
  mediaType: MediaType;
  modes: GenerationMode[];
  aspectRatios: string[];
  /** Resolution -> credits, per second or per run (see `billing`). */
  credits: Record<string, number>;
  billing: 'second' | 'run';
  /** Selectable clip lengths in seconds. Videos only. */
  durations: number[];
  defaultDuration?: number;
  defaultResolution: string;
  /** The model has an audio switch. */
  audio?: boolean;
  /** How the endpoint takes the source image. */
  imageField: 'first_frame_image' | 'input_images';
  /** Image runs follow the source image's shape instead of a chosen ratio. */
  adaptiveFromImage?: boolean;
  /** Source image formats the endpoint accepts (file extensions). */
  imageFormats: string[];
}

export const GENERATION_MODELS: GenerationModel[] = [
  {
    id: 'veo-3-1-lite',
    name: 'Veo 3.1 Lite',
    mediaType: 'video',
    modes: ['text-to-video', 'image-to-video'],
    aspectRatios: ['16:9', '9:16'],
    credits: { '720p': 40, '1080p': 50 },
    billing: 'run',
    durations: [4, 6, 8],
    defaultDuration: 8,
    defaultResolution: '720p',
    imageField: 'input_images',
    imageFormats: ['jpg', 'png', 'webp'],
  },
  {
    id: 'kling-4-0',
    name: 'Kling 4.0',
    mediaType: 'video',
    modes: ['text-to-video', 'image-to-video'],
    aspectRatios: ['16:9', '9:16', '1:1', '4:3', '3:4', '21:9'],
    credits: { '720p': 38.1, '1080p': 56.8 },
    billing: 'second',
    durations: [5, 10, 15],
    defaultDuration: 5,
    defaultResolution: '720p',
    imageField: 'first_frame_image',
    imageFormats: ['jpg', 'png'],
  },
  {
    id: 'seedance-2-5-flash',
    name: 'Seedance 2.5 Flash',
    mediaType: 'video',
    modes: ['text-to-video', 'image-to-video'],
    aspectRatios: ['16:9', '9:16', '1:1', '4:3', '3:4', '21:9'],
    credits: { '480p': 24.69, '720p': 54.72 },
    billing: 'second',
    durations: [5, 10, 15],
    defaultDuration: 5,
    defaultResolution: '480p',
    audio: true,
    imageField: 'first_frame_image',
    adaptiveFromImage: true,
    imageFormats: ['jpg', 'png', 'webp'],
  },
  {
    id: 'seedance-2-5',
    name: 'Seedance 2.5',
    mediaType: 'video',
    modes: ['text-to-video', 'image-to-video'],
    aspectRatios: ['16:9', '9:16', '1:1', '4:3', '3:4', '21:9'],
    credits: { '480p': 38, '720p': 85, '1080p': 211 },
    billing: 'second',
    durations: [5, 10, 15],
    defaultDuration: 5,
    defaultResolution: '720p',
    audio: true,
    imageField: 'first_frame_image',
    adaptiveFromImage: true,
    imageFormats: ['jpg', 'png', 'webp'],
  },
  {
    id: 'nano-banana-2',
    name: 'Nano Banana 2',
    mediaType: 'image',
    modes: ['text-to-image', 'image-to-image'],
    aspectRatios: ['16:9', '9:16', '1:1', '4:3', '3:4', '21:9'],
    credits: { '1K': 12, '2K': 18, '4K': 26 },
    billing: 'run',
    durations: [],
    defaultResolution: '1K',
    imageField: 'input_images',
    imageFormats: ['jpg', 'png', 'webp'],
  },
];

export const MAX_PROMPT_LENGTH = 2000;

export const modeMediaType = (mode: GenerationMode): MediaType =>
  mode.endsWith('video') ? 'video' : 'image';
export const modeNeedsImage = (mode: GenerationMode) =>
  mode.startsWith('image-to');

export function getGenerationModel(id: string): GenerationModel | undefined {
  return GENERATION_MODELS.find((model) => model.id === id);
}

export function modelsForMode(mode: GenerationMode): GenerationModel[] {
  return GENERATION_MODELS.filter((model) => model.modes.includes(mode));
}

/** Credits for one run. Whole credits, always rounded up. */
export function generationCredits(
  model: GenerationModel,
  options: { resolution: string; duration?: number }
): number {
  const rate = model.credits[options.resolution];
  if (!rate) throw new Error('Unsupported resolution');
  if (model.billing === 'run') return Math.ceil(rate);
  if (!options.duration) throw new Error('Unsupported duration');
  // toFixed first: 24.69 * 100 must not round up on floating point dust.
  return Math.ceil(Number((rate * options.duration).toFixed(4)));
}

export interface GenerationOptions {
  mode: GenerationMode;
  aspectRatio: string;
  resolution: string;
  duration?: number;
  audio?: boolean;
  imageUrl?: string;
}

export interface GenerationRequest {
  model: GenerationModel;
  prompt: string;
  options: GenerationOptions;
  credits: number;
}

/**
 * Validate an untrusted request against the catalog. Returns the normalized
 * request, or an error message that is safe to show to the user. The source
 * image is checked separately because that needs the database.
 */
export function parseGenerationRequest(
  body: any
): GenerationRequest | { error: string } {
  const mode = GENERATION_MODES.find((value) => value === body?.mode);
  if (!mode) return { error: 'Choose what to create' };
  const model =
    typeof body.model === 'string' ? getGenerationModel(body.model) : undefined;
  if (!model || !model.modes.includes(mode))
    return { error: 'This model is not available for the selected mode' };

  const prompt = typeof body.prompt === 'string' ? body.prompt.trim() : '';
  if (!prompt) return { error: 'Write a prompt first' };
  if (prompt.length > MAX_PROMPT_LENGTH)
    return { error: `Keep the prompt under ${MAX_PROMPT_LENGTH} characters` };

  if (!model.aspectRatios.includes(body.aspectRatio))
    return { error: 'Unsupported aspect ratio' };
  if (!Object.hasOwn(model.credits, String(body.resolution)))
    return { error: 'Unsupported resolution' };
  const isVideo = model.mediaType === 'video';
  if (isVideo && !model.durations.includes(body.duration))
    return { error: 'Unsupported duration' };

  const options: GenerationOptions = {
    mode,
    aspectRatio: body.aspectRatio,
    resolution: String(body.resolution),
    ...(isVideo ? { duration: body.duration as number } : {}),
    ...(model.audio ? { audio: body.audio !== false } : {}),
  };
  return { model, prompt, options, credits: generationCredits(model, options) };
}

/** The SeeAPI `input` object. Deterministic, so a retry sends the same body. */
export function buildModelInput(
  model: GenerationModel,
  prompt: string,
  options: GenerationOptions
): Record<string, unknown> {
  const fromImage = modeNeedsImage(options.mode);
  return {
    prompt,
    aspect_ratio:
      fromImage && model.adaptiveFromImage ? 'adaptive' : options.aspectRatio,
    resolution: options.resolution,
    ...(options.duration ? { duration_seconds: options.duration } : {}),
    ...(model.audio
      ? { generate_audio: options.audio !== false, nsfw_checker: true }
      : {}),
    ...(fromImage && options.imageUrl
      ? {
          [model.imageField]:
            model.imageField === 'input_images'
              ? [options.imageUrl]
              : options.imageUrl,
        }
      : {}),
  };
}
