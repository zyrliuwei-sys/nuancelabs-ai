import { tDynamic } from '@/core/i18n/dynamic';
import { Link, useRouter } from '@/core/i18n/navigation';
import {
  GENERATION_MODELS,
  generationCredits,
} from '@/config/generation-models';
import { saveStudioDraft } from '@/lib/studio-draft';
import { m } from '@/paraglide/messages.js';
import { SectionHeading } from '@/components/section-heading';

/**
 * Every model, what it suits and what it costs, straight from the catalog. On
 * a phone each row is just the name and cost, and opens the model's page.
 */
export function Models() {
  const router = useRouter();

  return (
    <section id="models" className="pad section-gap scroll-mt-8">
      <SectionHeading
        title={m['landing.models.title']()}
        text={m['landing.models.description']()}
      />
      <ul className="mt-10 border-b sm:mt-12">
        {GENERATION_MODELS.map((model) => {
          const key = model.id.replaceAll('-', '_');
          const duration = model.defaultDuration;
          const count = generationCredits(model, {
            resolution: model.defaultResolution,
            duration,
          });
          return (
            <li
              key={model.id}
              className="relative grid grid-cols-[1fr_auto] items-center gap-x-8 gap-y-1.5 border-t py-4 lg:grid-cols-[3fr_5fr_2.4fr_auto]"
            >
              <h3 className="display type-h3">
                <Link
                  href={`/models/${model.id}`}
                  className="underline-offset-4 hover:underline max-sm:after:absolute max-sm:after:inset-0"
                >
                  {model.name}
                </Link>
              </h3>
              <p className="text-muted-foreground max-w-lg leading-normal max-lg:order-1 max-lg:col-span-2 max-sm:hidden">
                {tDynamic(`landing.models.${key}`)}
              </p>
              <p className="leading-snug">
                <span className="block font-semibold">
                  {m['landing.models.credits']({
                    count: count.toLocaleString('en-US'),
                  })}
                </span>
                <span className="text-muted-foreground">
                  {duration
                    ? m['landing.models.clip_cost']({
                        seconds: duration,
                        resolution: model.defaultResolution,
                      })
                    : m['landing.models.image_cost']({
                        resolution: model.defaultResolution,
                      })}
                </span>
              </p>
              <button
                type="button"
                className="text-lit-text focus-visible:ring-ring min-h-10 w-fit py-1 font-semibold underline-offset-4 outline-none hover:underline focus-visible:ring-2 max-lg:order-2 max-sm:hidden"
                aria-label={`${m['landing.models.use']()} ${model.name}`}
                onClick={() => {
                  saveStudioDraft({
                    tab: `text-to-${model.mediaType}`,
                    prompt: '',
                    model: model.id,
                  });
                  router.push(`/create?mode=text-to-${model.mediaType}`);
                }}
              >
                {m['landing.models.use']()}
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
