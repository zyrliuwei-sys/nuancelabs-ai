import { createFileRoute } from '@tanstack/react-router';

import { tDynamic } from '@/core/i18n/dynamic';
import {
  GENERATION_MODELS,
  generationCredits,
} from '@/config/generation-models';
import { publicPageHead } from '@/lib/seo';
import { m } from '@/paraglide/messages.js';
import { Footer } from '@/blocks/footer';
import { Header } from '@/blocks/header';
import { Pricing } from '@/blocks/pricing';
import { SectionHeading } from '@/components/section-heading';

export const Route = createFileRoute('/pricing')({
  head: () =>
    publicPageHead(
      '/pricing',
      m['pricing_page.title'](),
      m['pricing_page.description']()
    ),
  component: PricingPage,
});

const RESOLUTIONS = ['480p', '720p', '1080p', '1K', '2K', '4K', '8K'];
const NOTES = ['spend', 'fail', 'keep'];

function PricingPage() {
  return (
    <div className="bg-background text-foreground flex min-h-dvh flex-col">
      <Header />
      <main className="flex-1 [&>#pricing]:pt-10 sm:[&>#pricing]:pt-14">
        <Pricing as="h1" />
        <ModelCosts />
        <section className="pad section-gap pb-20 sm:pb-28">
          <dl className="space-y-0">
            {NOTES.map((id) => (
              <div
                key={id}
                className="grid gap-3 border-t py-6 md:grid-cols-2 md:gap-8"
              >
                <dt className="display type-h3">
                  {tDynamic(`pricing_page.notes.${id}.title`)}
                </dt>
                <dd className="text-muted-foreground max-w-xl leading-relaxed">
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
    <section className="pad section-gap">
      <div>
        <SectionHeading
          title={m['pricing_page.costs_title']()}
          text={m['pricing_page.costs_description']()}
        />
        {groups.map(({ models, resolutions }) => (
          <div key={resolutions[0]} className="mt-12 overflow-x-auto">
            <table className="w-full min-w-[34rem] table-fixed text-left tabular-nums">
              <thead>
                <tr className="text-muted-foreground">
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
                    <th scope="row" className="display type-h3 py-3.5 pr-4">
                      {model.name}
                      <span className="text-muted-foreground block text-base font-normal tracking-normal">
                        {model.durations[0]
                          ? m['pricing_page.per_clip']({
                              seconds: model.durations[0],
                            })
                          : m['pricing_page.per_image']()}
                      </span>
                    </th>
                    {resolutions.map((resolution) => (
                      <td key={resolution} className="py-3.5 text-lg">
                        {Object.hasOwn(model.credits, resolution)
                          ? generationCredits(model, {
                              resolution,
                              duration: model.durations[0],
                            }).toLocaleString('en-US')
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
