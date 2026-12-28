import type { ReactNode } from 'react';
import { createFileRoute } from '@tanstack/react-router';
import { Download } from 'lucide-react';

import { envConfigs } from '@/config';
import { LIGHTS, TONES } from '@/config/brand';
import { publicPageHead } from '@/lib/seo';
import { cn } from '@/lib/utils';
import { m } from '@/paraglide/messages.js';
import { Footer } from '@/blocks/footer';
import { Header } from '@/blocks/header';
import { buttonVariants } from '@/components/ui/button';

export const Route = createFileRoute('/brand')({
  head: () =>
    publicPageHead(
      '/brand',
      m['brand.title'](),
      m['brand.description']({ app: envConfigs.app_name })
    ),
  component: BrandPage,
});

function Section({
  title,
  text,
  children,
}: {
  title: string;
  text: string;
  children: ReactNode;
}) {
  return (
    <section className="section-gap">
      <h2 className="display type-h2">{title}</h2>
      <p className="text-muted-foreground mt-3 max-w-2xl leading-relaxed">
        {text}
      </p>
      <div className="mt-10">{children}</div>
    </section>
  );
}

// Each logo sits on the surface it is made for, in both color modes.
const LOGOS = [
  { file: 'logo-on-light.svg', label: 'on_light', surface: 'bg-tone-1' },
  { file: 'logo-on-dark.svg', label: 'on_dark', surface: 'bg-tone-6' },
  { file: 'mark.svg', label: 'mark', surface: 'bg-tone-3' },
] as const;

function BrandPage() {
  const app = envConfigs.app_name;
  return (
    <div className="bg-background text-foreground flex min-h-dvh flex-col">
      <Header />
      <main className="pad w-full flex-1 pt-10 pb-20 sm:pt-14 sm:pb-28">
        <h1 className="display type-h1">{m['brand.title']()}</h1>
        <div className="mt-12 grid gap-6 md:grid-cols-[2fr_3fr] md:gap-16">
          <h2 className="display type-h3">{m['brand.idea_title']()}</h2>
          <p className="text-lg leading-relaxed">{m['brand.idea']()}</p>
        </div>

        <Section title={m['brand.logo_title']()} text={m['brand.logo']()}>
          <ul className="grid gap-4 md:grid-cols-[2fr_2fr_1fr]">
            {LOGOS.map(({ file, label, surface }) => (
              <li key={file}>
                <div
                  className={cn(
                    'flex h-56 items-center justify-center rounded-xl p-8',
                    surface
                  )}
                >
                  <img
                    src={`/brand/${file}`}
                    alt={`${app}, ${m[`brand.${label}`]()}`}
                    className="max-h-14 max-w-full"
                  />
                </div>
                <div className="mt-3 flex items-center justify-between gap-3 text-sm">
                  <span className="font-medium">{m[`brand.${label}`]()}</span>
                  <a
                    href={`/brand/${file}`}
                    download
                    aria-label={`${m['brand.download']()}: ${m[`brand.${label}`]()}`}
                    className={buttonVariants({ variant: 'ghost', size: 'sm' })}
                  >
                    <Download />
                    SVG
                  </a>
                </div>
              </li>
            ))}
          </ul>
        </Section>

        <Section title={m['brand.color_title']()} text={m['brand.color']()}>
          <ul className="grid grid-cols-3 overflow-hidden rounded-xl sm:grid-cols-6">
            {TONES.map(({ cssVariable, hex }, index) => (
              <li
                key={cssVariable}
                className={cn(
                  'flex h-40 items-end p-4 text-sm font-medium sm:h-72',
                  index < 4 ? 'text-tone-6' : 'text-white'
                )}
                style={{ background: `var(${cssVariable})` }}
              >
                {hex}
              </li>
            ))}
          </ul>
        </Section>

        <Section title={m['brand.type_title']()} text={m['brand.type']()}>
          <p className="display type-h1">{m['brand.type_sample']()}</p>
          <p className="text-muted-foreground mt-6 max-w-3xl text-lg break-words">
            ABCDEFGHIJKLMNOPQRSTUVWXYZ abcdefghijklmnopqrstuvwxyz 0123456789
          </p>
        </Section>

        <Section title={m['brand.picture_title']()} text={m['brand.picture']()}>
          <ul className="grid grid-cols-2 gap-4 md:grid-cols-3">
            {LIGHTS.map(({ id, image }) => (
              <li key={id}>
                <img
                  src={image}
                  alt={m[`landing.light.${id}`]()}
                  loading="lazy"
                  className="bg-muted aspect-[3/2] w-full rounded-xl object-cover object-[57%_50%]"
                />
                <p className="mt-2 text-sm font-medium">
                  {m[`landing.light.${id}`]()}
                </p>
              </li>
            ))}
          </ul>
        </Section>

        <Section title={m['brand.voice_title']()} text={m['brand.voice']()}>
          <div className="grid gap-10 text-lg leading-relaxed md:grid-cols-2">
            <div>
              <h3 className="text-base font-semibold">
                {m['brand.voice_yes']()}
              </h3>
              <p className="mt-3">{m['brand.voice_yes_1']()}</p>
              <p className="mt-1">{m['brand.voice_yes_2']()}</p>
            </div>
            <div>
              <h3 className="text-base font-semibold">
                {m['brand.voice_no']()}
              </h3>
              <p className="text-muted-foreground mt-3 line-through">
                {m['brand.voice_no_1']()}
              </p>
              <p className="text-muted-foreground mt-1 line-through">
                {m['brand.voice_no_2']()}
              </p>
            </div>
          </div>
        </Section>
      </main>
      <Footer />
    </div>
  );
}
