import type { ReactNode } from 'react';

import { tDynamic } from '@/core/i18n/dynamic';
import { Link } from '@/core/i18n/navigation';
import { envConfigs } from '@/config';
import {
  effectImage,
  EFFECTS,
  getEffect,
  STUDIO_TABS,
  TAB_PATHS,
  type StudioPreset,
} from '@/config/effects';
import {
  fitDuration,
  GENERATION_MODELS,
  generationCredits,
  getGenerationModel,
  modelsForMode,
  modeNeedsImage,
} from '@/config/generation-models';
import { clipOf } from '@/config/showcase';
import { publicPageHead } from '@/lib/seo';
import { m } from '@/paraglide/messages.js';
import { Footer } from '@/blocks/footer';
import { Header } from '@/blocks/header';
import { Studio } from '@/blocks/studio';
import { EffectCard } from '@/components/effect-card';
import { MovingPicture } from '@/components/moving-picture';
import { SectionHeading } from '@/components/section-heading';

/** Which texts the page reads: `<kind>.<id>.*` in messages/en.json. */
type Kind = 'effects' | 'tools' | 'model_pages';

/** Title, description and address for a tool page's head. */
export function toolPageHead(kind: Kind, id: string, path: string) {
  const title = `${tDynamic(`${kind}.${id}.title`)} | ${envConfigs.app_name}`;
  const text = tDynamic(`${kind}.${id}.description`);
  const description = text.includes(envConfigs.app_name)
    ? text
    : m['tool_page.meta_description']({ description: text });
  return publicPageHead(path, title, description, {
    image: kind === 'effects' ? effectImage(id) : undefined,
  });
}

/** The studio with one thing already set up, and what to know about it. */
export function ToolPage({
  kind,
  id,
  preset,
}: {
  kind: Kind;
  id: string;
  preset: StudioPreset;
}) {
  const text = (field: string) => tDynamic(`${kind}.${id}.${field}`);
  const name = text('name');
  return (
    <div className="bg-background text-foreground flex min-h-dvh flex-col">
      <Header />
      <main className="flex-1 pb-20 sm:pb-28">
        <div className="pad pt-10 pb-10 sm:pt-14">
          <SectionHeading
            as="h1"
            title={text('title')}
            text={text('description')}
          />
        </div>
        <Studio
          key={`${kind}/${id}`}
          embedded
          preset={preset}
          initialPrompt={text('prompt')}
        />
        <div className="pad">
          <section className="section-gap grid items-start gap-x-16 gap-y-10 lg:grid-cols-2">
            <div>
              <h2 className="display type-h2">
                {m['tool_page.about_title']({ name })}
              </h2>
              <p className="mt-6 max-w-xl text-lg leading-relaxed">
                {text('about')}
              </p>
            </div>
            {kind === 'effects' && (
              <MovingPicture
                src={effectImage(id)}
                clip={clipOf(effectImage(id))}
                alt=""
                className="aspect-[4/3] w-full object-cover"
              />
            )}
          </section>
          <section className="section-gap grid gap-x-16 gap-y-8 lg:grid-cols-2">
            <h2 className="display type-h2">{m['tool_page.tips_title']()}</h2>
            <ul>
              {[1, 2, 3].map((number) => (
                <li
                  key={number}
                  className="border-t py-5 text-lg leading-relaxed"
                >
                  {text(`tip_${number}`)}
                </li>
              ))}
            </ul>
          </section>
          <Questions name={name} preset={preset} />
          <More kind={kind} id={id} />
        </div>
      </main>
      <Footer />
    </div>
  );
}

/** Answers worked out from the catalog, so they cannot drift from it. */
function Questions({ name, preset }: { name: string; preset: StudioPreset }) {
  const mode = preset.audio ? 'reference-to-video' : preset.tab;
  const models = preset.model
    ? [getGenerationModel(preset.model)!]
    : modelsForMode(mode);
  const cheapest = models
    .map((model) => ({
      name: model.name,
      count: generationCredits(model, {
        resolution: Object.keys(model.credits)[0],
        duration: preset.duration
          ? fitDuration(model, preset.duration)
          : model.durations[0],
      }),
    }))
    .sort((a, b) => a.count - b.count)[0];
  const [model] = models;
  const video = model.mediaType === 'video';
  const items: [string, string][] = [
    [
      m['tool_page.need_q'](),
      preset.audio
        ? modeNeedsImage(preset.tab)
          ? m['tool_page.need_portrait']()
          : m['tool_page.need_audio']()
        : modeNeedsImage(preset.tab)
          ? m['tool_page.need_image']()
          : m['tool_page.need_text'](),
    ],
    [
      m['tool_page.cost_q'](),
      m['tool_page.cost_a']({ count: cheapest.count, model: cheapest.name }),
    ],
    ...(models.length === 1
      ? ([
          [
            m['tool_page.sizes_q'](),
            video
              ? m['tool_page.sizes_video']({
                  resolutions: Object.keys(model.credits).join(', '),
                  durations: model.durations.join(', '),
                  ratios: model.aspectRatios.join(', '),
                })
              : m['tool_page.sizes_image']({
                  resolutions: Object.keys(model.credits).join(', '),
                  ratios: model.aspectRatios.join(', '),
                }),
          ],
        ] as [string, string][])
      : []),
    [m['tool_page.fail_q'](), m['tool_page.fail_a']()],
  ];
  return (
    <section className="section-gap grid gap-x-16 gap-y-8 lg:grid-cols-2">
      <h2 className="display type-h2">{m['tool_page.questions']({ name })}</h2>
      <dl>
        {items.map(([question, answer]) => (
          <div key={question} className="border-t py-5">
            <dt className="text-[1.1875rem] font-medium">{question}</dt>
            <dd className="text-muted-foreground mt-1.5 leading-relaxed">
              {answer}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function More({ kind, id }: { kind: Kind; id: string }) {
  if (kind === 'effects') {
    const group = getEffect(id)?.group;
    const others = EFFECTS.filter((effect) => effect.id !== id);
    const related = [
      ...others.filter((effect) => effect.group === group),
      ...others.filter((effect) => effect.group !== group),
    ].slice(0, 4);
    return (
      <Section title={m['tool_page.more_effects']()}>
        <div className="grid grid-cols-2 gap-x-3 gap-y-8 lg:grid-cols-4">
          {related.map((effect) => (
            <EffectCard
              key={effect.id}
              href={`/effects/${effect.id}`}
              image={effectImage(effect.id)}
              clip={clipOf(effectImage(effect.id))}
              name={tDynamic(`effects.${effect.id}.name`)}
            />
          ))}
        </div>
      </Section>
    );
  }
  const links =
    kind === 'tools'
      ? STUDIO_TABS.filter((tab) => tab !== id).map((tab) => ({
          id: tab as string,
          href: TAB_PATHS[tab],
        }))
      : GENERATION_MODELS.filter((model) => model.id !== id).map((model) => ({
          id: model.id,
          href: `/models/${model.id}`,
        }));
  return (
    <Section
      title={
        kind === 'tools'
          ? m['tool_page.more_tools']()
          : m['tool_page.more_models']()
      }
    >
      <ul className="grid gap-x-8 sm:grid-cols-2 lg:grid-cols-3">
        {links.map((link) => (
          <li key={link.id} className="border-t">
            <Link
              href={link.href}
              className="group block py-5 outline-none focus-visible:underline"
            >
              <span className="display type-h3 underline-offset-4 group-hover:underline">
                {tDynamic(`${kind}.${link.id}.name`)}
              </span>
              <span className="text-muted-foreground mt-1.5 block leading-relaxed">
                {tDynamic(`${kind}.${link.id}.description`)}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </Section>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="section-gap">
      <h2 className="display type-h2 mb-10">{title}</h2>
      {children}
    </section>
  );
}
