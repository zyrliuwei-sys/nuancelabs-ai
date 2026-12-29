import { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AudioLines, ImagePlus, Loader2, Volume2, X } from 'lucide-react';
import { toast } from 'sonner';

import { useSession } from '@/core/auth/client';
import { tDynamic } from '@/core/i18n/dynamic';
import { Link, useRouter } from '@/core/i18n/navigation';
import {
  STUDIO_TABS,
  type StudioPreset,
  type StudioTab,
} from '@/config/effects';
import {
  fitDuration,
  formatName,
  generationCredits,
  getGenerationModel,
  MAX_IMAGE_COUNT,
  MAX_PROMPT_LENGTH,
  modelForLength,
  modelsForMode,
  modeMediaType,
  modeNeedsImage,
  type GenerationMode,
  type GenerationModel,
  type MediaType,
} from '@/config/generation-models';
import { apiGet, apiPost, uploadAudio, uploadImage } from '@/lib/api-client';
import {
  MAX_AUDIO_BYTES,
  MAX_AUDIO_SECONDS,
  MIN_AUDIO_SECONDS,
} from '@/lib/audio-file';
import { orList } from '@/lib/or-list';
import { currentPathWithQuery } from '@/lib/redirect';
import { saveStudioDraft, takeStudioDraft } from '@/lib/studio-draft';
import { track } from '@/lib/track';
import { cn } from '@/lib/utils';
import { m } from '@/paraglide/messages.js';
import { useGenerations, type Generation } from '@/hooks/use-generations';
import { Creations } from '@/blocks/creations';
import { EffectPicker, PromptPicker } from '@/blocks/studio-library';
import { OptionPills } from '@/components/option-pills';
import { Button, buttonVariants } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
} from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';

const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
const PAGE_SIZE = 12;
const PANELS = ['effects', 'inspiration', 'history'] as const;
type Panel = (typeof PANELS)[number];

type SourceImage = {
  preview: string;
  imageUrl?: string;
  sourceTaskId?: string;
};

const submitClass =
  'bg-lit text-on-lit focus-visible:ring-ring flex h-14 w-full items-center justify-center rounded-md text-lg font-semibold transition-opacity outline-none hover:opacity-85 focus-visible:ring-2 focus-visible:ring-offset-2 disabled:opacity-60';

const fieldLabel = 'mb-2 block';
const dropClass =
  'bg-muted text-muted-foreground hover:bg-accent focus-visible:ring-ring flex w-full items-center gap-3 rounded-md px-4 py-3.5 text-left leading-snug transition-colors outline-none focus-visible:ring-2';

/** The current value when the model supports it, otherwise the fallback. */
const keep = <T,>(value: T, allowed: T[], fallback: T) =>
  allowed.includes(value) ? value : fallback;

/** The current model if it can make a clip this long, else the cheapest one. */
const pickModel = (mode: GenerationMode, current: string, seconds: number) => {
  const model = modelsForMode(mode).find((item) => item.id === current);
  return model && Math.max(...model.durations) >= seconds
    ? model.id
    : modelForLength(mode, seconds)?.id;
};

/** Length of a sound file in seconds, read by the browser. */
const audioSeconds = (file: File) =>
  new Promise<number>((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const element = new Audio();
    const done = (finish: () => void) => () => {
      URL.revokeObjectURL(url);
      finish();
    };
    element.onloadedmetadata = done(() => resolve(element.duration));
    element.onerror = done(() => reject(new Error(m['studio.sound_format']())));
    element.preload = 'metadata';
    element.src = url;
  });

function ModelOption({ model }: { model: GenerationModel }) {
  return (
    <span className="block min-w-0 text-left">
      <span className="block font-semibold">{model.name}</span>
      <span className="text-muted-foreground block leading-snug">
        {tDynamic(`studio.models.${model.id.replaceAll('-', '_')}`)}
      </span>
    </span>
  );
}

/**
 * The generator. On its own page it shows everything; `embedded` on an effect,
 * tool or model page it starts from that page's preset and shows shorter lists.
 */
export function Studio({
  preset,
  initialPrompt = '',
  embedded,
  onTabChange,
}: {
  preset: StudioPreset;
  initialPrompt?: string;
  embedded?: boolean;
  /** Lets the page keep its address in step with the open tab. */
  onTabChange?: (tab: StudioTab) => void;
}) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { data: session, isPending: sessionPending } = useSession();
  const signedIn = !!session?.user;
  const fileRef = useRef<HTMLInputElement>(null);
  const soundRef = useRef<HTMLInputElement>(null);
  const promptRef = useRef<HTMLTextAreaElement>(null);

  const [tab, setTab] = useState<StudioTab>(preset.tab);
  const [prompt, setPrompt] = useState(initialPrompt);
  const [modelId, setModelId] = useState(preset.model ?? '');
  const [aspectRatio, setAspectRatio] = useState(preset.aspectRatio ?? '16:9');
  const [resolution, setResolution] = useState('');
  const [duration, setDuration] = useState(preset.duration ?? 0);
  const [audio, setAudio] = useState(true);
  const [count, setCount] = useState(1);
  const [image, setImage] = useState<SourceImage | null>(null);
  const [sound, setSound] = useState<{ url: string; name: string } | null>(
    null
  );
  /** The chosen effect only makes sense with a sound file. */
  const [needsSound, setNeedsSound] = useState(!!preset.audio);
  const [filter, setFilter] = useState<'all' | MediaType>('all');
  const [pages, setPages] = useState(1);
  const [chosenPanel, setPanel] = useState<Panel | null>(null);

  // Whatever was picked before, the request only ever holds values the
  // current model supports.
  const type = modeMediaType(tab);
  const usesImage = modeNeedsImage(tab);
  const withSound = type === 'video' && (!!sound || needsSound);
  const mode: GenerationMode = withSound ? 'reference-to-video' : tab;
  const models = modelsForMode(mode);
  const model = models.find((item) => item.id === modelId) ?? models[0];
  const settings = {
    aspectRatio: keep(aspectRatio, model.aspectRatios, model.aspectRatios[0]),
    resolution: keep(
      resolution,
      Object.keys(model.credits),
      model.defaultResolution
    ),
    duration: fitDuration(model, duration),
  };
  const versions = type === 'image' ? count : 1;
  const cost = generationCredits(model, settings) * versions;
  const imageFormats = orList(model.imageFormats.map(formatName));
  const ratioFromImage = mode === 'image-to-video' && !!model.adaptiveFromImage;

  /** Fill the form from an effect, a gallery prompt or a saved draft. */
  function apply(next: StudioPreset, text: string) {
    setTab(next.tab);
    setNeedsSound(!!next.audio);
    if (!next.audio) setSound(null);
    setPrompt(text.slice(0, MAX_PROMPT_LENGTH));
    if (next.aspectRatio) setAspectRatio(next.aspectRatio);
    setDuration(next.duration ?? 0);
    const wanted =
      next.model ??
      (next.duration ? pickModel(next.tab, modelId, next.duration) : undefined);
    if (wanted) setModelId(wanted);
  }

  // The header links here with another mode while the page is already open.
  useEffect(() => setTab(preset.tab), [preset.tab]);

  // Without this, that link does nothing once another tab was picked here.
  useEffect(() => {
    if (tab !== preset.tab) onTabChange?.(tab);
  }, [tab]);

  useEffect(() => {
    const draft = takeStudioDraft();
    if (!draft) return;
    apply(draft, draft.prompt);
    if (draft.source) setImage(draft.source);
  }, []);

  const balanceQuery = useQuery({
    queryKey: ['user-credits', 'balance'],
    queryFn: () => apiGet<{ balance: number }>('/api/credits'),
    enabled: signedIn,
  });
  const balance = balanceQuery.data?.balance;
  const short = balance !== undefined && balance < cost;

  const list = useGenerations({
    type: filter,
    pageSize: PAGE_SIZE * pages,
    enabled: signedIn,
  });

  const uploadMutation = useMutation({
    mutationFn: uploadImage,
    onSuccess: (imageUrl) => setImage({ preview: imageUrl, imageUrl }),
    onError: (error: Error) => toast.error(error.message),
  });

  const soundMutation = useMutation({
    mutationFn: async (file: File) => {
      const seconds = await audioSeconds(file);
      if (seconds < MIN_AUDIO_SECONDS || seconds > MAX_AUDIO_SECONDS)
        throw new Error(m['studio.sound_length']());
      return { url: await uploadAudio(file), name: file.name };
    },
    onSuccess: setSound,
    onError: (error: Error) => toast.error(error.message),
  });
  const uploading = uploadMutation.isPending || soundMutation.isPending;

  // Images made here can be used without uploading them again.
  const ownImages = useGenerations({
    type: 'image',
    pageSize: 6,
    enabled: signedIn && usesImage && !image,
  });
  const ownReady = (ownImages.data?.items ?? []).filter(
    (item) => item.status === 'success' && item.urls[0]
  );

  const createMutation = useMutation({
    mutationFn: () =>
      apiPost<{ items: Generation[] }>('/api/generations', {
        mode,
        model: model.id,
        prompt,
        ...settings,
        audio,
        count: versions,
        audioUrl: withSound ? sound?.url : undefined,
        ...(usesImage && {
          imageUrl: image?.imageUrl,
          sourceTaskId: image?.sourceTaskId,
        }),
      }),
    onSuccess: ({ items }) => {
      setFilter('all');
      setPanel('history');
      queryClient.invalidateQueries({ queryKey: ['generations'] });
      queryClient.invalidateQueries({ queryKey: ['user-credits'] });
      if (items.every((item) => item.status === 'failed'))
        toast.error(m['studio.not_started']());
      else toast.success(m['studio.started']());
    },
    onError: (error: Error) => {
      if (error.message === 'Insufficient credits') {
        track('paywall_hit', { feature: type, credits: cost });
        balanceQuery.refetch();
      }
      toast.error(error.message);
    },
  });

  // Someone without a session who wants to create is most likely new. The
  // sign-up page links to sign-in and keeps the way back for everyone else.
  function goToAuth(page: 'sign-up' | 'sign-in' = 'sign-up') {
    saveStudioDraft({
      tab,
      prompt,
      model: model.id,
      aspectRatio: settings.aspectRatio,
      duration: settings.duration,
      audio: needsSound,
    });
    router.push(
      `/${page}?callbackUrl=${encodeURIComponent(currentPathWithQuery('/create'))}`
    );
  }

  function submit() {
    if (!signedIn) return goToAuth();
    if (!prompt.trim()) {
      toast.error(m['studio.prompt_required']());
      promptRef.current?.focus();
      return;
    }
    if (usesImage && !image) {
      toast.error(m['studio.image_required']());
      return;
    }
    if (withSound && !sound) {
      toast.error(m['studio.audio_required']());
      return;
    }
    createMutation.mutate();
  }

  function pickSound(file?: File) {
    if (soundRef.current) soundRef.current.value = '';
    if (!file) return;
    if (!signedIn) {
      toast.message(m['studio.sign_up_to_upload_sound']());
      return;
    }
    if (file.size > MAX_AUDIO_BYTES) {
      toast.error(m['studio.sound_size']());
      return;
    }
    soundMutation.mutate(file);
  }

  function pickFile(file?: File) {
    if (fileRef.current) fileRef.current.value = '';
    if (!file) return;
    if (!signedIn) {
      toast.message(m['studio.sign_up_to_upload']());
      return;
    }
    const format = file.type.replace('image/', '').replace('jpeg', 'jpg');
    if (!model.imageFormats.includes(format)) {
      toast.error(
        m['studio.image_format']({ model: model.name, formats: imageFormats })
      );
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      toast.error(m['studio.image_size']());
      return;
    }
    uploadMutation.mutate(file);
  }

  function focusComposer() {
    promptRef.current?.focus({ preventScroll: true });
    promptRef.current?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }

  function fill(next: StudioPreset, text: string) {
    apply(next, text);
    toast.message(m['studio.applied']());
    focusComposer();
  }

  function reuse(item: Generation) {
    apply(
      {
        tab: `text-to-${item.mediaType}`,
        model: getGenerationModel(item.model)?.id,
        aspectRatio: item.aspectRatio,
        duration: item.duration ?? undefined,
      },
      item.prompt
    );
    setResolution(item.resolution);
    focusComposer();
  }

  function startFrom(
    item: Generation,
    next: 'image-to-video' | 'image-to-image'
  ) {
    apply({ tab: next, aspectRatio: item.aspectRatio }, '');
    setImage({ preview: item.urls[0], sourceTaskId: item.id });
    toast.message(
      next === 'image-to-video'
        ? m['studio.animate_hint']()
        : m['studio.edit_hint']()
    );
    focusComposer();
  }

  const items = list.data?.items ?? [];
  const total = list.data?.total ?? 0;
  const panel: Panel =
    chosenPanel ?? (signedIn && !embedded && total > 0 ? 'history' : 'effects');

  return (
    <div className="grid w-full items-start border-t lg:grid-cols-[25rem_minmax(0,1fr)]">
      <form
        className="flex min-w-0 flex-col sm:overflow-hidden lg:sticky lg:top-18 lg:h-[calc(100dvh-4.5rem)] lg:border-r"
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        <div className="min-h-0 flex-1 space-y-5 p-5 sm:overflow-y-auto sm:p-6">
          {!embedded && <h1 className="sr-only">{m['studio.title']()}</h1>}
          <div
            role="group"
            aria-label={m['studio.tabs_label']()}
            className="bg-muted grid grid-cols-2 gap-0.5 rounded-md p-0.75"
          >
            {STUDIO_TABS.map((value) => (
              <button
                key={value}
                type="button"
                aria-pressed={tab === value}
                onClick={() => {
                  setTab(value);
                  setNeedsSound(false);
                }}
                className={cn(
                  'focus-visible:ring-ring h-10.5 rounded-sm font-medium whitespace-nowrap transition-colors outline-none focus-visible:ring-2',
                  tab === value
                    ? 'bg-foreground text-background'
                    : 'text-muted-foreground hover:text-foreground'
                )}
              >
                {tDynamic(`studio.tab.${value}`)}
              </button>
            ))}
          </div>

          <div>
            <div className="mb-2 flex items-baseline justify-between">
              <label htmlFor="prompt">{m['studio.prompt']()}</label>
              <Link
                href="/prompts"
                className="phone-tap text-lit-text font-semibold underline-offset-4 hover:underline"
              >
                {m['studio.browse_prompts']()}
              </Link>
            </div>
            <Textarea
              id="prompt"
              ref={promptRef}
              value={prompt}
              maxLength={MAX_PROMPT_LENGTH}
              onChange={(event) => setPrompt(event.target.value)}
              placeholder={
                tab === 'image-to-video'
                  ? m['studio.placeholder_motion']()
                  : tab === 'image-to-image'
                    ? m['studio.placeholder_edit']()
                    : tDynamic(`studio.placeholder_${type}`)
              }
              className="bg-muted! min-h-36 resize-y border-0 px-4 py-3.5 text-[1.0625rem] leading-relaxed shadow-none focus-visible:ring-2 md:text-[1.0625rem]"
            />
          </div>

          {usesImage && (
            <div>
              <p className={fieldLabel}>
                {type === 'image'
                  ? m['studio.reference']()
                  : withSound
                    ? m['studio.subject']()
                    : m['studio.first_frame']()}
              </p>
              {image ? (
                <div className="bg-muted relative overflow-hidden rounded-md">
                  <img
                    data-clarity-mask="True"
                    src={image.preview}
                    alt=""
                    className="mx-auto max-h-48 object-contain"
                  />
                  <Button
                    type="button"
                    variant="secondary"
                    size="icon-sm"
                    className="absolute top-2 right-2"
                    aria-label={m['studio.remove_image']()}
                    onClick={() => setImage(null)}
                  >
                    <X />
                  </Button>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={uploadMutation.isPending}
                  onClick={() => fileRef.current?.click()}
                  onDragOver={(event) => event.preventDefault()}
                  onDrop={(event) => {
                    event.preventDefault();
                    pickFile(event.dataTransfer.files[0]);
                  }}
                  className={dropClass}
                >
                  {uploadMutation.isPending ? (
                    <Loader2 className="text-foreground size-5 shrink-0 animate-spin" />
                  ) : (
                    <ImagePlus className="text-foreground size-5 shrink-0" />
                  )}
                  <span>
                    {type === 'image'
                      ? m['studio.image_hint_image']({ formats: imageFormats })
                      : m['studio.image_hint_video']({ formats: imageFormats })}
                  </span>
                </button>
              )}
              <input
                ref={fileRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(event) => pickFile(event.target.files?.[0])}
              />
              {!image && ownReady.length > 0 && (
                <div className="mt-3">
                  <p className="text-muted-foreground mb-2 text-xs">
                    {m['studio.pick_own']()}
                  </p>
                  <div className="grid grid-cols-6 gap-1.5">
                    {ownReady.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        aria-label={item.prompt}
                        onClick={() =>
                          setImage({
                            preview: item.urls[0],
                            sourceTaskId: item.id,
                          })
                        }
                        className="bg-muted focus-visible:ring-ring/50 aspect-square overflow-hidden rounded-md outline-none focus-visible:ring-3"
                      >
                        <img
                          src={item.urls[0]}
                          alt=""
                          className="size-full object-cover"
                        />
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {type === 'video' && (
            <div>
              <p className={fieldLabel}>
                {needsSound
                  ? m['studio.sound_file_required']()
                  : m['studio.sound_file']()}
              </p>
              {sound ? (
                <div className="bg-muted flex items-center gap-3 rounded-md py-2 pr-2 pl-4">
                  <AudioLines className="text-foreground size-5 shrink-0" />
                  <span className="min-w-0 flex-1 truncate text-sm">
                    {sound.name}
                  </span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label={m['studio.remove_sound']()}
                    onClick={() => setSound(null)}
                  >
                    <X />
                  </Button>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={soundMutation.isPending}
                  onClick={() => soundRef.current?.click()}
                  onDragOver={(event) => event.preventDefault()}
                  onDrop={(event) => {
                    event.preventDefault();
                    pickSound(event.dataTransfer.files[0]);
                  }}
                  className={dropClass}
                >
                  {soundMutation.isPending ? (
                    <Loader2 className="text-foreground size-5 shrink-0 animate-spin" />
                  ) : (
                    <AudioLines className="text-foreground size-5 shrink-0" />
                  )}
                  <span>{m['studio.sound_hint']()}</span>
                </button>
              )}
              <input
                ref={soundRef}
                type="file"
                accept="audio/mpeg,audio/wav,.mp3,.wav"
                className="hidden"
                onChange={(event) => pickSound(event.target.files?.[0])}
              />
            </div>
          )}

          {models.length > 1 && (
            <div>
              <span id="studio-model" className={fieldLabel}>
                {withSound ? m['studio.sound_models']() : m['studio.model']()}
              </span>
              <Select
                value={model.id}
                onValueChange={(value) => value && setModelId(value)}
              >
                <SelectTrigger
                  aria-labelledby="studio-model"
                  className="bg-muted! hover:bg-accent! h-auto! w-full rounded-md border-0 px-4 py-3 text-base whitespace-normal"
                >
                  <ModelOption model={model} />
                </SelectTrigger>
                <SelectContent alignItemWithTrigger={false}>
                  {models.map((item) => (
                    <SelectItem
                      key={item.id}
                      value={item.id}
                      className="py-2.5 pl-4 text-base whitespace-normal"
                    >
                      <ModelOption model={item} />
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          {ratioFromImage ? (
            <p className="text-muted-foreground text-sm">
              {m['studio.ratio_from_image']()}
            </p>
          ) : (
            <OptionPills
              label={m['studio.aspect_ratio']()}
              value={settings.aspectRatio}
              onChange={setAspectRatio}
              options={model.aspectRatios.map((value) => {
                const [w, h] = value.split(':').map(Number);
                const scale = 14 / Math.max(w, h);
                return {
                  value,
                  label: (
                    <>
                      <span
                        aria-hidden="true"
                        className="rounded-[2px] border-[1.5px] border-current"
                        style={{ width: w * scale, height: h * scale }}
                      />
                      {value}
                    </>
                  ),
                };
              })}
            />
          )}

          {type === 'image' && (
            <OptionPills
              label={m['studio.count']()}
              value={count}
              onChange={setCount}
              options={Array.from({ length: MAX_IMAGE_COUNT }, (_, index) => ({
                value: index + 1,
                label: index + 1,
              }))}
            />
          )}

          {settings.duration !== undefined && (
            <OptionPills
              label={m['studio.length']()}
              value={settings.duration}
              onChange={setDuration}
              options={model.durations.map((value) => ({
                value,
                label: m['studio.seconds']({ count: value }),
              }))}
            />
          )}

          <OptionPills
            label={m['studio.resolution']()}
            value={settings.resolution}
            onChange={setResolution}
            options={Object.keys(model.credits).map((value) => ({
              value,
              label: value,
            }))}
          />

          {model.audio && !withSound && (
            <label className="flex cursor-pointer items-center justify-between gap-3">
              <span className="flex items-center gap-2">
                <Volume2 className="size-4" />
                {m['studio.audio']()}
              </span>
              <Switch checked={audio} onCheckedChange={setAudio} />
            </label>
          )}
        </div>
        <div className="max-sm:bg-background shrink-0 px-5 pt-3 pb-4 max-sm:sticky max-sm:bottom-0 max-sm:z-10 max-sm:border-t max-sm:pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-6">
          {short ? (
            <Link
              href="/pricing"
              className={submitClass}
              onClick={() =>
                track('paywall_hit', { feature: type, credits: cost })
              }
            >
              {m['studio.get_credits']()}
            </Link>
          ) : (
            <button
              type="submit"
              className={submitClass}
              disabled={createMutation.isPending || uploading || sessionPending}
            >
              {createMutation.isPending && (
                <Loader2 className="mr-2 size-5 animate-spin" />
              )}
              {createMutation.isPending
                ? m['studio.checking_inputs']()
                : signedIn || sessionPending
                  ? versions > 1
                    ? m['studio.generate_images']({ count: versions })
                    : tDynamic(`studio.generate_${type}`)
                  : m['studio.sign_up']()}
            </button>
          )}
          <p className="text-muted-foreground mt-2.5 flex justify-between gap-4">
            <span>
              {m['studio.cost']({ count: cost.toLocaleString('en-US') })}
            </span>
            {balance !== undefined && (
              <span>
                {m['studio.balance']({
                  count: balance.toLocaleString('en-US'),
                })}
              </span>
            )}
          </p>
        </div>
      </form>

      <section
        aria-label={m['studio.panel_label']()}
        className="min-w-0 px-5 pt-5 pb-12 max-lg:border-t sm:px-6 xl:px-8"
      >
        <div className="mb-2.5 flex flex-wrap gap-x-5 gap-y-2 sm:gap-x-7">
          {PANELS.map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={panel === value}
              onClick={() => setPanel(value)}
              className={cn(
                'focus-visible:ring-ring min-h-10 border-b-2 pb-1 text-[1.3125rem] font-medium transition-colors outline-none focus-visible:ring-2',
                panel === value
                  ? 'border-lit'
                  : 'text-muted-foreground hover:text-foreground border-transparent'
              )}
            >
              {tDynamic(`studio.panel.${value}`)}
            </button>
          ))}
        </div>
        {panel === 'effects' ? (
          <EffectPicker limit={embedded ? 9 : undefined} onPick={fill} />
        ) : panel === 'inspiration' ? (
          <PromptPicker limit={embedded ? 6 : undefined} onPick={fill} />
        ) : !signedIn && !sessionPending ? (
          <div className="bg-card mt-5 rounded-lg px-6 py-20 text-center">
            <p className="text-muted-foreground">
              {m['studio.history_signed_out']()}
            </p>
            <Button
              variant="outline"
              className="mt-4"
              onClick={() => goToAuth('sign-in')}
            >
              {m['studio.history_sign_in']()}
            </Button>
          </div>
        ) : (
          <div className="pt-3">
            <OptionPills
              hideLabel
              className="mb-5"
              label={m['studio.filter']()}
              value={filter}
              onChange={(value) => {
                setFilter(value);
                setPages(1);
              }}
              options={(['all', 'video', 'image'] as const).map((value) => ({
                value,
                label: tDynamic(`studio.filter_${value}`),
              }))}
            />
            {list.isPending ? (
              <div className="grid gap-4 sm:grid-cols-2">
                {[0, 1].map((key) => (
                  <Skeleton key={key} className="aspect-video" />
                ))}
              </div>
            ) : list.isError ? (
              <div className="border p-8 text-center">
                <p>{list.error.message}</p>
                <Button
                  variant="outline"
                  className="mt-4"
                  onClick={() => list.refetch()}
                >
                  {m['studio.retry']()}
                </Button>
              </div>
            ) : (
              <Creations
                items={items}
                onAnimate={(item) => startFrom(item, 'image-to-video')}
                onEdit={(item) => startFrom(item, 'image-to-image')}
                onReuse={reuse}
                empty={
                  <div className="bg-card rounded-lg px-6 py-20 text-center">
                    <p className="font-semibold">{m['studio.empty_title']()}</p>
                    <p className="text-muted-foreground mt-1 text-sm">
                      {m['studio.empty_description']()}
                    </p>
                  </div>
                }
              />
            )}
            {total > items.length && (
              <div className="mt-6 flex justify-center">
                {pages < 4 ? (
                  <Button
                    variant="outline"
                    disabled={list.isFetching}
                    onClick={() => setPages(pages + 1)}
                  >
                    {m['studio.load_more']()}
                  </Button>
                ) : (
                  <Link
                    href="/settings/creations"
                    className={buttonVariants({ variant: 'outline' })}
                  >
                    {m['studio.view_all']()}
                  </Link>
                )}
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
