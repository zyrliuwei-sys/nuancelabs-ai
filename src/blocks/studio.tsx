import { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ImagePlus, Loader2, Volume2, X } from 'lucide-react';
import { toast } from 'sonner';

import { useSession } from '@/core/auth/client';
import { tDynamic } from '@/core/i18n/dynamic';
import { Link, useRouter } from '@/core/i18n/navigation';
import {
  generationCredits,
  getGenerationModel,
  MAX_PROMPT_LENGTH,
  modelsForMode,
  type GenerationMode,
  type MediaType,
} from '@/config/generation-models';
import { SHOWCASE, showcaseImage, type ShowcaseItem } from '@/config/showcase';
import { apiGet, apiPost, uploadImage } from '@/lib/api-client';
import { saveStudioDraft, takeStudioDraft } from '@/lib/studio-draft';
import { track } from '@/lib/track';
import { cn } from '@/lib/utils';
import { m } from '@/paraglide/messages.js';
import { useGenerations, type Generation } from '@/hooks/use-generations';
import { Creations } from '@/blocks/creations';
import { OptionPills } from '@/components/option-pills';
import { Button, buttonVariants } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';

const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
const PAGE_SIZE = 12;

type SourceImage = {
  preview: string;
  imageUrl?: string;
  sourceTaskId?: string;
};

/** The current value when the model supports it, otherwise the fallback. */
const keep = <T,>(value: T, allowed: T[], fallback: T) =>
  allowed.includes(value) ? value : fallback;

export function Studio({ initialType }: { initialType: MediaType }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { data: session, isPending: sessionPending } = useSession();
  const signedIn = !!session?.user;
  const fileRef = useRef<HTMLInputElement>(null);
  const promptRef = useRef<HTMLTextAreaElement>(null);

  const [type, setType] = useState<MediaType>(initialType);
  const [prompt, setPrompt] = useState('');
  const [modelId, setModelId] = useState('');
  const [aspectRatio, setAspectRatio] = useState('16:9');
  const [resolution, setResolution] = useState('');
  const [duration, setDuration] = useState(0);
  const [audio, setAudio] = useState(true);
  const [image, setImage] = useState<SourceImage | null>(null);
  const [filter, setFilter] = useState<'all' | MediaType>('all');
  const [pages, setPages] = useState(1);

  // Whatever was picked before, the request only ever holds values the
  // current model supports.
  const mode: GenerationMode = `${image ? 'image' : 'text'}-to-${type}`;
  const models = modelsForMode(mode);
  const model = models.find((item) => item.id === modelId) ?? models[0];
  const settings = {
    aspectRatio: keep(aspectRatio, model.aspectRatios, model.aspectRatios[0]),
    resolution: keep(
      resolution,
      Object.keys(model.credits),
      model.defaultResolution
    ),
    duration: model.durations.length
      ? keep(duration, model.durations, model.defaultDuration!)
      : undefined,
  };
  const cost = generationCredits(model, settings);
  const ratioFromImage = !!image && !!model.adaptiveFromImage;

  // The header links here with another type while the page is already open.
  useEffect(() => setType(initialType), [initialType]);

  useEffect(() => {
    const draft = takeStudioDraft();
    if (!draft) return;
    setType(draft.type);
    setPrompt(draft.prompt.slice(0, MAX_PROMPT_LENGTH));
    if (draft.model) setModelId(draft.model);
    if (draft.aspectRatio) setAspectRatio(draft.aspectRatio);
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

  const createMutation = useMutation({
    mutationFn: () =>
      apiPost<Generation>('/api/generations', {
        mode,
        model: model.id,
        prompt,
        ...settings,
        audio,
        imageUrl: image?.imageUrl,
        sourceTaskId: image?.sourceTaskId,
      }),
    onSuccess: (item) => {
      setFilter('all');
      queryClient.invalidateQueries({ queryKey: ['generations'] });
      queryClient.invalidateQueries({ queryKey: ['user-credits'] });
      if (item.status === 'failed') toast.error(m['studio.not_started']());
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

  function goToSignIn() {
    saveStudioDraft({
      type,
      prompt,
      model: model.id,
      aspectRatio: settings.aspectRatio,
    });
    router.push(
      `/sign-in?callbackUrl=${encodeURIComponent(`/create?type=${type}`)}`
    );
  }

  function submit() {
    if (!prompt.trim()) {
      toast.error(m['studio.prompt_required']());
      promptRef.current?.focus();
      return;
    }
    if (!signedIn) return goToSignIn();
    createMutation.mutate();
  }

  function pickFile(file?: File) {
    if (fileRef.current) fileRef.current.value = '';
    if (!file) return;
    if (!signedIn) {
      toast.message(m['studio.sign_in_to_upload']());
      return;
    }
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      toast.error(m['studio.image_format']());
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

  function applyExample(item: ShowcaseItem) {
    setType(item.type);
    setImage(null);
    setAspectRatio(item.aspectRatio);
    setPrompt(tDynamic(`showcase.${item.id}.prompt`));
    focusComposer();
  }

  function reuse(item: Generation) {
    setType(item.mediaType);
    setImage(null);
    setPrompt(item.prompt);
    if (getGenerationModel(item.model)) setModelId(item.model);
    setAspectRatio(item.aspectRatio);
    setResolution(item.resolution);
    if (item.duration) setDuration(item.duration);
    focusComposer();
  }

  function animate(item: Generation) {
    setType('video');
    setAspectRatio(item.aspectRatio);
    setImage({ preview: item.urls[0], sourceTaskId: item.id });
    setPrompt('');
    toast.message(m['studio.animate_hint']());
    focusComposer();
  }

  const items = list.data?.items ?? [];
  const total = list.data?.total ?? 0;

  return (
    <div className="mx-auto grid w-full max-w-[1400px] items-start gap-6 px-4 py-6 sm:px-6 lg:grid-cols-[400px_minmax(0,1fr)]">
      <form
        className="bg-card flex flex-col overflow-hidden rounded-3xl border lg:sticky lg:top-20 lg:max-h-[calc(100dvh-6rem)]"
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        <div className="min-h-0 flex-1 space-y-6 overflow-y-auto p-5">
          <h1 className="sr-only">{m['studio.title']()}</h1>
          <div className="bg-muted grid grid-cols-2 gap-1 rounded-lg p-1">
            {(['video', 'image'] as const).map((value) => (
              <button
                key={value}
                type="button"
                aria-pressed={type === value}
                onClick={() => {
                  setType(value);
                  setImage(null);
                }}
                className={cn(
                  'h-9 rounded-lg text-sm font-semibold transition-colors',
                  type === value
                    ? 'bg-card text-foreground shadow-sm'
                    : 'text-muted-foreground hover:text-foreground'
                )}
              >
                {tDynamic(`studio.type_${value}`)}
              </button>
            ))}
          </div>

          <div>
            <label
              htmlFor="prompt"
              className="mb-2 block text-sm font-semibold"
            >
              {m['studio.prompt']()}
            </label>
            <Textarea
              id="prompt"
              ref={promptRef}
              value={prompt}
              maxLength={MAX_PROMPT_LENGTH}
              onChange={(event) => setPrompt(event.target.value)}
              placeholder={
                image && type === 'video'
                  ? m['studio.placeholder_motion']()
                  : tDynamic(`studio.placeholder_${type}`)
              }
              className="min-h-32 resize-y rounded-2xl p-4 text-base leading-relaxed md:text-sm"
            />
          </div>

          <div>
            <p className="mb-2 text-sm font-semibold">
              {type === 'video'
                ? m['studio.first_frame']()
                : m['studio.reference']()}
            </p>
            {image ? (
              <div className="bg-muted relative overflow-hidden rounded-2xl">
                <img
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
                className="border-input hover:border-primary hover:bg-accent/40 focus-visible:ring-ring/50 flex w-full items-center gap-3 rounded-2xl border border-dashed p-4 text-left transition-colors outline-none focus-visible:ring-3"
              >
                {uploadMutation.isPending ? (
                  <Loader2 className="text-primary size-5 shrink-0 animate-spin" />
                ) : (
                  <ImagePlus className="text-primary size-5 shrink-0" />
                )}
                <span className="text-muted-foreground text-sm">
                  {tDynamic(`studio.image_hint_${type}`)}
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
          </div>

          {models.length > 1 && (
            <fieldset>
              <legend className="mb-2 text-sm font-semibold">
                {m['studio.model']()}
              </legend>
              <div className="grid gap-1.5">
                {models.map((item) => (
                  <label
                    key={item.id}
                    className="hover:bg-muted/60 has-checked:border-primary has-checked:bg-primary/8 has-focus-visible:ring-ring/50 flex cursor-pointer items-center justify-between gap-3 rounded-xl border px-4 py-2.5 transition-colors has-focus-visible:ring-3"
                  >
                    <input
                      type="radio"
                      name="model"
                      className="sr-only"
                      checked={item.id === model.id}
                      onChange={() => setModelId(item.id)}
                    />
                    <span>
                      <span className="block text-sm font-semibold">
                        {item.name}
                      </span>
                      <span className="text-muted-foreground block text-xs">
                        {tDynamic(
                          `studio.models.${item.id.replaceAll('-', '_')}`
                        )}
                      </span>
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>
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

          {model.audio && (
            <label className="flex cursor-pointer items-center justify-between gap-3 text-sm font-semibold">
              <span className="flex items-center gap-2">
                <Volume2 className="size-4" />
                {m['studio.audio']()}
              </span>
              <Switch checked={audio} onCheckedChange={setAudio} />
            </label>
          )}
        </div>
        <div className="shrink-0 space-y-2 border-t p-5">
          {short ? (
            <Link
              href="/pricing"
              className={cn(buttonVariants(), 'h-12 w-full rounded-lg')}
              onClick={() =>
                track('paywall_hit', { feature: type, credits: cost })
              }
            >
              {m['studio.get_credits']()}
            </Link>
          ) : (
            <Button
              type="submit"
              className="h-12 w-full rounded-lg text-base font-semibold"
              disabled={
                createMutation.isPending ||
                uploadMutation.isPending ||
                sessionPending
              }
            >
              {createMutation.isPending && <Loader2 className="animate-spin" />}
              {signedIn || sessionPending
                ? tDynamic(`studio.generate_${type}`)
                : m['studio.sign_in']()}
            </Button>
          )}
          <p className="text-muted-foreground flex justify-between text-xs">
            <span>{m['studio.cost']({ count: cost })}</span>
            {balance !== undefined && (
              <span>{m['studio.balance']({ count: balance })}</span>
            )}
          </p>
        </div>
      </form>

      <section aria-label={m['studio.creations']()} className="min-w-0">
        {signedIn && (
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-xl font-bold tracking-tight">
              {m['studio.creations']()}
            </h2>
            <OptionPills
              hideLabel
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
          </div>
        )}
        {sessionPending || (signedIn && list.isPending) ? (
          <div className="grid gap-4 sm:grid-cols-2">
            {[0, 1].map((key) => (
              <Skeleton key={key} className="aspect-video rounded-2xl" />
            ))}
          </div>
        ) : signedIn && list.isError ? (
          <div className="rounded-2xl border p-8 text-center text-sm">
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
            items={signedIn ? items : []}
            onAnimate={animate}
            onReuse={reuse}
            empty={<Examples onPick={applyExample} />}
          />
        )}
        {signedIn && total > items.length && (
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
      </section>
    </div>
  );
}

function Examples({ onPick }: { onPick: (item: ShowcaseItem) => void }) {
  return (
    <div>
      <h2 className="text-xl font-bold tracking-tight">
        {m['studio.examples_title']()}
      </h2>
      <p className="text-muted-foreground mt-1 mb-5 text-sm">
        {m['studio.examples_description']()}
      </p>
      <div className="grid gap-x-4 gap-y-6 sm:grid-cols-2 xl:grid-cols-3">
        {SHOWCASE.slice(0, 6).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => onPick(item)}
            className="group focus-visible:ring-ring/50 self-start rounded-2xl text-left outline-none focus-visible:ring-3"
          >
            <span className="bg-muted block aspect-video overflow-hidden rounded-2xl">
              <img
                src={showcaseImage(item.id)}
                alt=""
                loading="lazy"
                className="size-full object-cover transition-transform duration-500 group-hover:scale-[1.03] motion-reduce:transition-none"
              />
            </span>
            <span className="mt-3 block text-sm font-semibold">
              {tDynamic(`showcase.${item.id}.title`)}
            </span>
            <span className="text-muted-foreground mt-1 line-clamp-3 text-sm">
              {tDynamic(`showcase.${item.id}.prompt`)}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}
