/**
 * Models offered in the studio. Shared by the browser (pickers, credit
 * estimate) and the server (validation, the credits actually charged), so the
 * price a user sees is the price they pay. The server never trusts a cost,
 * endpoint or model id from the request; it looks everything up here.
 *
 * `credits` are SeeAPI's published rates: what one run costs us. Users pay
 * CREDIT_MULTIPLIER times that (see `generationCredits`). Update the rates when
 * the upstream price changes: https://www.seeapi.com/api-pricing/
 */

/** User credits charged for each SeeAPI credit a run costs. */
export const CREDIT_MULTIPLIER = 8;

export type MediaType = 'video' | 'image';
export const GENERATION_MODES = [
  'text-to-video',
  'image-to-video',
  'text-to-image',
  'image-to-image',
  // A clip guided by a sound file, with an optional picture of the subject.
  'reference-to-video',
] as const;
export type GenerationMode = (typeof GENERATION_MODES)[number];

export interface GenerationModel {
  id: string;
  name: string;
  mediaType: MediaType;
  modes: GenerationMode[];
  aspectRatios: string[];
  /** Resolution -> SeeAPI credits, per second or per run (see `billing`). */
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
  /**
   * Image runs follow the source image's shape instead of a chosen ratio.
   * 'omit': the endpoint has no ratio field at all.
   */
  adaptiveFromImage?: 'adaptive' | 'omit';
  /** Endpoint ids that differ from the mode name. */
  endpoints?: Partial<Record<GenerationMode, string>>;
  /** Source image formats the endpoint accepts (file extensions). */
  imageFormats: string[];
  /** Not offered yet: hidden everywhere and refused by the server. */
  held?: boolean;
}

const ALL_MODELS: GenerationModel[] = [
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
    id: 'kling-4-5-preview',
    name: 'Kling 4.5 Preview',
    mediaType: 'video',
    modes: ['text-to-video', 'image-to-video'],
    aspectRatios: ['16:9', '9:16', '1:1', '4:3', '3:4', '21:9'],
    credits: { '480p': 11.98, '1080p': 48.19 },
    billing: 'second',
    durations: [5, 10, 15, 30],
    defaultDuration: 5,
    defaultResolution: '480p',
    imageField: 'first_frame_image',
    adaptiveFromImage: 'omit',
    imageFormats: ['jpg', 'png'],
  },
  {
    id: 'seedance-2-5-flash',
    name: 'Seedance 2.5 Flash',
    mediaType: 'video',
    modes: ['text-to-video', 'image-to-video', 'reference-to-video'],
    aspectRatios: ['16:9', '9:16', '1:1', '4:3', '3:4', '21:9'],
    credits: { '480p': 24.69, '720p': 54.72 },
    billing: 'second',
    durations: [5, 8, 10, 12, 15],
    defaultDuration: 5,
    defaultResolution: '480p',
    audio: true,
    imageField: 'first_frame_image',
    adaptiveFromImage: 'adaptive',
    imageFormats: ['jpg', 'png', 'webp'],
  },
  {
    id: 'seedance-2-5',
    name: 'Seedance 2.5',
    mediaType: 'video',
    modes: ['text-to-video', 'image-to-video', 'reference-to-video'],
    aspectRatios: ['16:9', '9:16', '1:1', '4:3', '3:4', '21:9'],
    credits: { '480p': 38, '720p': 85, '1080p': 211 },
    billing: 'second',
    durations: [5, 8, 10, 12, 15],
    defaultDuration: 5,
    defaultResolution: '720p',
    audio: true,
    imageField: 'first_frame_image',
    adaptiveFromImage: 'adaptive',
    imageFormats: ['jpg', 'png', 'webp'],
  },
  {
    id: 'seedance-2-6',
    name: 'Seedance 2.6',
    // Held until it has had a real test run.
    held: true,
    mediaType: 'video',
    modes: ['text-to-video', 'image-to-video', 'reference-to-video'],
    aspectRatios: ['16:9', '9:16', '1:1', '4:3', '3:4', '21:9'],
    credits: { '720p': 89, '1080p': 224 },
    billing: 'second',
    durations: [5, 8, 10, 12, 15],
    defaultDuration: 5,
    defaultResolution: '720p',
    audio: true,
    imageField: 'first_frame_image',
    adaptiveFromImage: 'adaptive',
    imageFormats: ['jpg', 'png', 'webp'],
  },
  {
    id: 'nano-banana-3',
    name: 'Nano Banana 3',
    mediaType: 'image',
    modes: ['text-to-image', 'image-to-image'],
    aspectRatios: [
      '16:9',
      '9:16',
      '1:1',
      '4:3',
      '3:4',
      '3:2',
      '2:3',
      '5:4',
      '4:5',
      '21:9',
    ],
    credits: { '1K': 10.68, '2K': 16.02, '4K': 24.04, '8K': 48.06 },
    billing: 'run',
    durations: [],
    defaultResolution: '1K',
    imageField: 'input_images',
    imageFormats: ['jpg', 'png', 'webp'],
    endpoints: { 'image-to-image': 'image-edit' },
  },
  {
    id: 'nano-banana-2',
    name: 'Nano Banana 2',
    mediaType: 'image',
    modes: ['text-to-image', 'image-to-image'],
    aspectRatios: [
      '16:9',
      '9:16',
      '1:1',
      '4:3',
      '3:4',
      '3:2',
      '2:3',
      '5:4',
      '4:5',
      '21:9',
    ],
    credits: { '1K': 12, '2K': 18, '4K': 26 },
    billing: 'run',
    durations: [],
    defaultResolution: '1K',
    imageField: 'input_images',
    imageFormats: ['jpg', 'png', 'webp'],
  },
];

export const GENERATION_MODELS = ALL_MODELS.filter((model) => !model.held);

export const MAX_PROMPT_LENGTH = 2000;
/** Images one request can ask for. Each is charged and refunded on its own. */
export const MAX_IMAGE_COUNT = 4;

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

/**
 * The offered clip length closest to a wish: the next longer one, or the
 * longest. Undefined for image models.
 */
export function fitDuration(
  model: GenerationModel,
  wanted?: number
): number | undefined {
  if (!wanted) return model.defaultDuration;
  return (
    model.durations.find((value) => value >= wanted) ?? model.durations.at(-1)
  );
}

/** The cheapest model of a mode that can make a clip of this length. */
export function modelForLength(
  mode: GenerationMode,
  seconds: number
): GenerationModel | undefined {
  const cost = (model: GenerationModel) =>
    generationCredits(model, {
      resolution: model.defaultResolution,
      duration: fitDuration(model, seconds),
    });
  return modelsForMode(mode)
    .filter((model) => Math.max(0, ...model.durations) >= seconds)
    .sort((a, b) => cost(a) - cost(b))[0];
}

/** Credits a user pays for one run. Whole credits, always rounded up. */
/** An image format the way people write it. */
export const formatName = (format: string) =>
  format === 'webp' ? 'WebP' : format.toUpperCase();

export function generationCredits(
  model: GenerationModel,
  options: { resolution: string; duration?: number }
): number {
  const rate = model.credits[options.resolution];
  if (!rate) throw new Error('Unsupported resolution');
  const seconds = model.billing === 'run' ? 1 : options.duration;
  if (!seconds) throw new Error('Unsupported duration');
  // toFixed first: 24.69 * 100 must not round up on floating point dust.
  return Math.ceil(Number((rate * seconds * CREDIT_MULTIPLIER).toFixed(4)));
}

/** Default-size images these credits cover, whichever image model is picked. */
export function imagesCovered(credits: number): number {
  const costs = GENERATION_MODELS.filter(
    (model) => model.mediaType === 'image'
  ).map((model) =>
    generationCredits(model, { resolution: model.defaultResolution })
  );
  return Math.floor(credits / Math.max(...costs));
}

/** The longest single clip a number of credits can pay for. */
export function longestClip(
  credits: number,
  resolution: string
): { model: GenerationModel; seconds: number } | undefined {
  return GENERATION_MODELS.flatMap((model) =>
    model.credits[resolution]
      ? model.durations.map((seconds) => ({
          model,
          seconds,
          cost: generationCredits(model, { resolution, duration: seconds }),
        }))
      : []
  )
    .filter((clip) => clip.cost <= credits)
    .sort((a, b) => b.seconds - a.seconds || a.cost - b.cost)[0];
}

export interface GenerationOptions {
  mode: GenerationMode;
  aspectRatio: string;
  resolution: string;
  duration?: number;
  audio?: boolean;
  imageUrl?: string;
  /** Sound the clip should follow ('reference-to-video'). */
  audioUrl?: string;
}

export interface GenerationRequest {
  model: GenerationModel;
  prompt: string;
  options: GenerationOptions;
  /** Credits for one result. */
  credits: number;
  /** Results asked for. Always 1 for video. */
  count: number;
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
  const count = body.count ?? 1;
  if (
    !Number.isInteger(count) ||
    count < 1 ||
    count > (isVideo ? 1 : MAX_IMAGE_COUNT)
  )
    return { error: 'Unsupported number of results' };

  const options: GenerationOptions = {
    mode,
    aspectRatio: body.aspectRatio,
    resolution: String(body.resolution),
    ...(isVideo ? { duration: body.duration as number } : {}),
    ...(model.audio
      ? { audio: mode === 'reference-to-video' || body.audio !== false }
      : {}),
  };
  return {
    model,
    prompt,
    options,
    credits: generationCredits(model, options),
    count,
  };
}

/** The SeeAPI `input` object. Deterministic, so a retry sends the same body. */
export function buildModelInput(
  model: GenerationModel,
  prompt: string,
  options: GenerationOptions
): Record<string, unknown> {
  const fromImage = modeNeedsImage(options.mode);
  const shape = fromImage ? model.adaptiveFromImage : undefined;
  return {
    prompt,
    ...(shape === 'omit' ? {} : { aspect_ratio: shape ?? options.aspectRatio }),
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
    ...(options.mode === 'reference-to-video'
      ? {
          reference_audio: [options.audioUrl],
          ...(options.imageUrl ? { reference_images: [options.imageUrl] } : {}),
        }
      : {}),
  };
}

export const modelEndpoint = (model: GenerationModel, mode: GenerationMode) =>
  model.endpoints?.[mode] ?? mode;
