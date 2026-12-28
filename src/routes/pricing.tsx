import { createFileRoute } from '@tanstack/react-router';

import { tDynamic } from '@/core/i18n/dynamic';
import { envConfigs } from '@/config';
import {
  GENERATION_MODELS,
  generationCredits,
} from '@/config/generation-models';
import { m } from '@/paraglide/messages.js';
import { Footer } from '@/blocks/footer';
import { Header } from '@/blocks/header';
import { Pricing } from '@/blocks/pricing';

export const Route = createFileRoute('/pricing')({
  head: () => {
    return {
      meta: [
        { title: m['pricing_page.title']() },
        {
          name: 'description',
          content: m['pricing_page.description'](),
        },
      ],
      links: [{ rel: 'canonical', href: `${envConfigs.app_url}/pricing` }],
    };
  },
  component: PricingPage,
});

const RESOLUTIONS = ['480p', '720p', '1080p', '1K', '2K', '4K'];
const NOTES = ['spend', 'fail', 'keep'];

function PricingPage() {
  return (
    <div className="bg-background text-foreground flex min-h-dvh flex-col">
      <Header />
      <main className="flex-1 [&>#pricing]:pt-12 sm:[&>#pricing]:pt-20">
        <Pricing as="h1" />
        <ModelCosts />
        <section className="px-4 py-24 sm:px-6 sm:py-36">
          <dl className="mx-auto max-w-[1352px] space-y-10">
            {NOTES.map((id) => (
              <div key={id} className="grid gap-2 md:grid-cols-2 md:gap-8">
                <dt className="display text-2xl">
                  {tDynamic(`pricing_page.notes.${id}.title`)}
                </dt>
                <dd className="text-muted-foreground max-w-lg text-lg leading-relaxed">
                  {tDynamic(`pricing_page.notes.${id}.description`)}
                </dd>
              </div>
            ))}
          </dl>
        </section>
      </main>
      <Footer />
    </div>
  );
}

/** Credits per model and resolution, from the catalog that charges them. */
function ModelCosts() {
  const groups = [
    {
      models: GENERATION_MODELS.filter((model) => model.mediaType === 'video'),
      resolutions: RESOLUTIONS.slice(0, 3),
    },
    {
      models: GENERATION_MODELS.filter((model) => model.mediaType === 'image'),
      resolutions: RESOLUTIONS.slice(3),
    },
  ];
  return (
    <section className="px-4 pt-24 sm:px-6 sm:pt-36">
      <div className="mx-auto max-w-[1352px]">
        <h2 className="display text-3xl sm:text-5xl">
          {m['pricing_page.costs_title']()}
        </h2>
        <p className="text-muted-foreground mt-5 max-w-2xl text-lg leading-relaxed">
          {m['pricing_page.costs_description']()}
        </p>
        {groups.map(({ models, resolutions }) => (
          <div key={resolutions[0]} className="mt-12 overflow-x-auto">
            <table className="w-full min-w-[34rem] table-fixed text-left tabular-nums">
              <thead>
                <tr className="text-muted-foreground text-sm">
                  <th scope="col" className="w-2/5 pb-3 font-medium">
                    {m['pricing_page.model']()}
                  </th>
                  {resolutions.map((resolution) => (
                    <th
                      key={resolution}
                      scope="col"
                      className="pb-3 font-medium"
                    >
                      {resolution}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {models.map((model) => (
                  <tr key={model.id} className="border-t">
                    <th scope="row" className="py-4 pr-4 font-semibold">
                      {model.name}
                      <span className="text-muted-foreground block text-sm font-normal">
                        {model.durations[0]
                          ? m['pricing_page.per_clip']({
                              seconds: model.durations[0],
                            })
                          : m['pricing_page.per_image']()}
                      </span>
                    </th>
                    {resolutions.map((resolution) => (
                      <td key={resolution} className="py-4">
                        {Object.hasOwn(model.credits, resolution)
                          ? generationCredits(model, {
                              resolution,
                              duration: model.durations[0],
                            })
                          : '-'}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ))}
      </div>
    </section>
  );
}
