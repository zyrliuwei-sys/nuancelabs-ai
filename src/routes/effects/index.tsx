import { createFileRoute } from '@tanstack/react-router';

import { tDynamic } from '@/core/i18n/dynamic';
import { EFFECT_GROUPS, effectImage, EFFECTS } from '@/config/effects';
import { clipOf } from '@/config/showcase';
import { publicPageHead } from '@/lib/seo';
import { m } from '@/paraglide/messages.js';
import { Footer } from '@/blocks/footer';
import { Header } from '@/blocks/header';
import { EffectCard } from '@/components/effect-card';
import { SectionHeading } from '@/components/section-heading';

export const Route = createFileRoute('/effects/')({
  head: () =>
    publicPageHead(
      '/effects',
      m['effects_page.meta_title'](),
      m['effects_page.description']()
    ),
  component: EffectsPage,
});

function EffectsPage() {
  return (
    <div className="bg-background text-foreground flex min-h-dvh flex-col">
      <Header />
      <main className="pad w-full flex-1 pt-10 pb-20 sm:pt-14 sm:pb-28">
        <SectionHeading
          as="h1"
          title={m['effects_page.title']()}
          text={m['effects_page.description']()}
        />
        {EFFECT_GROUPS.map((group) => (
          <section key={group} className="pt-16 sm:pt-20">
            <h2 className="display type-h2 mb-7">
              {tDynamic(`effects_page.groups.${group}`)}
            </h2>
            <div className="grid grid-cols-2 gap-x-3 gap-y-9 sm:gap-x-5 md:grid-cols-3 lg:grid-cols-4">
              {EFFECTS.filter((effect) => effect.group === group).map(
                (effect) => (
                  <EffectCard
                    key={effect.id}
                    href={`/effects/${effect.id}`}
                    image={effectImage(effect.id)}
                    clip={clipOf(effectImage(effect.id))}
                    name={tDynamic(`effects.${effect.id}.name`)}
                    description={tDynamic(`effects.${effect.id}.description`)}
                  />
                )
              )}
            </div>
          </section>
        ))}
        <p className="text-muted-foreground mt-12">
          {m['effects_page.note']()}
        </p>
      </main>
      <Footer />
    </div>
  );
}
