import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { Pause, Play } from 'lucide-react';

import { tDynamic } from '@/core/i18n/dynamic';
import { useRouter } from '@/core/i18n/navigation';
import { MAX_PROMPT_LENGTH, type MediaType } from '@/config/generation-models';
import {
  clipOf,
  HERO_SCENES,
  INITIAL_SCENE_ID,
  sceneImage,
} from '@/config/showcase';
import { saveStudioDraft } from '@/lib/studio-draft';
import { cn } from '@/lib/utils';
import { m } from '@/paraglide/messages.js';

/** The scene's own prompt; a still has no camera move. */
const scenePrompt = (id: string, type: MediaType) =>
  [
    tDynamic(`landing.scene_prompts.${id}`),
    type === 'video' && tDynamic(`landing.scene_prompts.${id}_camera`),
  ]
    .filter(Boolean)
    .join(' ');

/**
 * One scene fills the screen. The strip under the prompt cuts to another one,
 * and the prompt and the page's light (--lit) follow the picture.
 */
export function Hero() {
  const router = useRouter();
  const [type, setType] = useState<MediaType>('video');
  const [scene, setScene] = useState(
    HERO_SCENES.find((item) => item.id === INITIAL_SCENE_ID)!
  );
  /** What the visitor typed. Null while the scene's prompt is showing. */
  const [typed, setTyped] = useState<string | null>(null);
  const prompt = typed ?? scenePrompt(scene.id, type);

  useEffect(() => {
    const root = document.documentElement.style;
    root.setProperty('--lit', scene.light);
    return () => {
      root.removeProperty('--lit');
    };
  }, [scene]);

  const clip = clipOf(sceneImage(scene.id));
  const video = useRef<HTMLVideoElement>(null);
  const [play, setPlay] = useState(false);
  const [loaded, setLoaded] = useState(false);

  // On small screens the poster is the first paint. Only fetch a clip on
  // request. Also respect reduced motion, data saver and slow connections.
  useEffect(() => {
    const media = matchMedia(
      '(min-width: 48rem) and (prefers-reduced-motion: no-preference)'
    );
    const connection = (
      navigator as Navigator & {
        connection?: { saveData?: boolean; effectiveType?: string };
      }
    ).connection;
    const update = () =>
      setPlay(
        media.matches &&
          !connection?.saveData &&
          !['slow-2g', '2g', '3g'].includes(connection?.effectiveType ?? '')
      );
    update();
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);

  useEffect(() => {
    const element = video.current;
    if (!element || !play) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        void element.play().catch((error: DOMException) => {
          if (error.name !== 'AbortError') setPlay(false);
        });
      } else element.pause();
    });
    observer.observe(element);
    return () => {
      observer.disconnect();
      element.pause();
    };
  }, [play, clip]);

  function openStudio() {
    const tab = `text-to-${type}` as const;
    saveStudioDraft({ tab, prompt });
    router.push(`/create?mode=${tab}`);
  }

  return (
    // Always dark: some scenes are night, and the header sits on them too.
    <section
      className="dark bg-background text-foreground pb-8 sm:pb-12"
      // Also set here, so the first paint already has the scene's light.
      style={{ '--lit': scene.light } as CSSProperties}
    >
      <div className="relative h-[clamp(28.75rem,44vw,44rem)]">
        <img
          src={sceneImage(scene.id)}
          alt={tDynamic(`landing.scenes.${scene.id}`)}
          width={1280}
          height={720}
          fetchPriority="high"
          className="absolute inset-0 size-full object-cover"
          style={{ objectPosition: scene.position }}
        />
        {clip && (play || loaded) && (
          <video
            key={clip}
            ref={video}
            src={clip}
            muted
            loop
            playsInline
            aria-hidden
            disablePictureInPicture
            preload="none"
            onPlaying={() => setLoaded(true)}
            className={cn(
              'absolute inset-0 size-full object-cover transition-opacity motion-reduce:transition-none',
              !loaded && 'opacity-0'
            )}
            style={{ objectPosition: scene.position }}
          />
        )}
        <div aria-hidden className="fade-to-page" />
        {clip && (
          <div className="pad absolute inset-x-0 top-24 flex justify-end">
            <button
              type="button"
              className="bg-background/75 text-foreground focus-visible:ring-ring hover:bg-background grid size-11 place-items-center rounded-full backdrop-blur-sm focus-visible:ring-2"
              onClick={() => setPlay(!play)}
              aria-label={
                play ? m['landing.hero.pause']() : m['landing.hero.play']()
              }
            >
              {play ? (
                <Pause className="size-5" />
              ) : (
                <Play className="size-5" />
              )}
            </button>
          </div>
        )}
      </div>
      <div className="pad relative -mt-30 sm:-mt-48">
        <div className="grid items-end gap-x-10 gap-y-3.5 lg:grid-cols-[8fr_4fr]">
          <h1 className="display type-h1 text-balance">
            {m['landing.hero.headline']()}
          </h1>
          <p className="text-[1.0625rem] leading-relaxed lg:pb-1.5">
            {m['landing.hero.subheadline']()}
          </p>
        </div>
        <form
          className="bg-popover has-[textarea:focus-visible]:ring-ring mt-7 grid items-center gap-x-5 gap-y-3.5 rounded-lg p-3.5 has-[textarea:focus-visible]:ring-2 lg:grid-cols-[auto_minmax(0,1fr)_auto]"
          onSubmit={(event) => {
            event.preventDefault();
            openStudio();
          }}
        >
          <div className="bg-background flex w-fit gap-0.5 rounded-md p-0.75">
            {(['video', 'image'] as const).map((value) => (
              <button
                key={value}
                type="button"
                aria-pressed={type === value}
                onClick={() => setType(value)}
                className={cn(
                  'focus-visible:ring-ring h-10 rounded-sm px-4 font-medium transition-colors outline-none focus-visible:ring-2',
                  type === value
                    ? 'bg-foreground text-background'
                    : 'text-muted-foreground hover:text-foreground'
                )}
              >
                {tDynamic(`studio.type_${value}`)}
              </button>
            ))}
          </div>
          <textarea
            aria-label={m['studio.prompt']()}
            rows={2}
            value={prompt}
            maxLength={MAX_PROMPT_LENGTH}
            onChange={(event) => setTyped(event.target.value)}
            onKeyDown={(event) => {
              if (
                event.key === 'Enter' &&
                !event.shiftKey &&
                !event.nativeEvent.isComposing
              ) {
                event.preventDefault();
                openStudio();
              }
            }}
            placeholder={tDynamic(`studio.placeholder_${type}`)}
            className="placeholder:text-muted-foreground field-sizing-content max-h-32 w-full resize-none bg-transparent text-lg leading-snug outline-none"
          />
          <button
            type="submit"
            className="bg-lit text-on-lit focus-visible:ring-ring h-14 rounded-md px-6 text-[1.0625rem] font-semibold whitespace-nowrap transition-[background-color,opacity] duration-500 outline-none hover:opacity-85 focus-visible:ring-2 focus-visible:ring-offset-2"
          >
            {tDynamic(`landing.hero.cta_${type}`)}
          </button>
        </form>
        <fieldset className="mt-5">
          <legend className="sr-only">{m['landing.hero.scenes']()}</legend>
          <div className="flex h-15 gap-0.75 sm:h-23">
            {HERO_SCENES.map((item) => (
              <label
                key={item.id}
                className={cn(
                  'group has-focus-visible:outline-ring relative min-w-0 flex-1 cursor-pointer overflow-hidden transition-[flex-grow] duration-500 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 motion-reduce:transition-none',
                  item === scene && 'grow-[2.6]'
                )}
              >
                <input
                  type="radio"
                  name="hero-scene"
                  className="sr-only"
                  aria-label={tDynamic(`landing.scenes.${item.id}`)}
                  checked={item === scene}
                  onChange={() => {
                    setLoaded(false);
                    setScene(item);
                    // An emptied field goes back to following the pictures.
                    if (!typed?.trim()) setTyped(null);
                  }}
                />
                <img
                  src={sceneImage(item.id)}
                  width={160}
                  height={90}
                  loading="lazy"
                  fetchPriority="low"
                  alt=""
                  className={cn(
                    'size-full object-cover transition-opacity duration-300',
                    item !== scene && 'opacity-55 group-hover:opacity-85'
                  )}
                  style={{ objectPosition: item.position }}
                />
                {item === scene && (
                  <span
                    aria-hidden
                    className="bg-lit absolute inset-x-0 bottom-0 h-0.75"
                  />
                )}
              </label>
            ))}
          </div>
        </fieldset>
      </div>
    </section>
  );
}
