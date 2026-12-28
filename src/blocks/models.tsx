import { tDynamic } from '@/core/i18n/dynamic';
import { useRouter } from '@/core/i18n/navigation';
import {
  GENERATION_MODELS,
  generationCredits,
} from '@/config/generation-models';
import { saveStudioDraft } from '@/lib/studio-draft';
import { m } from '@/paraglide/messages.js';
import { Button } from '@/components/ui/button';

/** Every model, what it suits and what it costs, straight from the catalog. */
export function Models() {
  const router = useRouter();

  return (
    <section id="models" className="px-4 pt-24 sm:px-6 sm:pt-36">
      <div className="mx-auto max-w-[1352px]">
        <h2 className="display max-w-4xl text-3xl text-balance sm:text-5xl">
          {m['landing.models.title']()}
        </h2>
        <p className="text-muted-foreground mt-5 max-w-2xl text-lg leading-relaxed">
          {m['landing.models.description']()}
        </p>
        <ul className="mt-12">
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
                className="grid gap-x-8 gap-y-3 border-t py-7 md:grid-cols-[4fr_5fr_3fr_auto] md:items-center"
              >
                <h3 className="display text-2xl sm:text-3xl">{model.name}</h3>
                <p className="text-muted-foreground max-w-lg leading-relaxed">
                  {tDynamic(`landing.models.${key}`)}
                </p>
                <p className="text-sm">
                  <span className="block font-semibold">
                    {m['landing.models.credits']({ count })}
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
                <Button
                  variant="outline"
                  className="h-10 w-fit px-4"
                  aria-label={`${m['landing.models.use']()} ${model.name}`}
                  onClick={() => {
                    saveStudioDraft({
                      type: model.mediaType,
                      prompt: '',
                      model: model.id,
                    });
                    router.push(`/create?type=${model.mediaType}`);
                  }}
                >
                  {m['landing.models.use']()}
                </Button>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
