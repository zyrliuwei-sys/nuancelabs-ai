import { useState } from 'react';
import { createFileRoute } from '@tanstack/react-router';
import { Copy } from 'lucide-react';
import { toast } from 'sonner';

import { tDynamic } from '@/core/i18n/dynamic';
import { useRouter } from '@/core/i18n/navigation';
import {
  GALLERY_PROMPTS,
  PROMPT_CATEGORIES,
  type GalleryPrompt,
  type PromptCategory,
} from '@/config/prompts';
import { publicPageHead } from '@/lib/seo';
import { saveStudioDraft } from '@/lib/studio-draft';
import { m } from '@/paraglide/messages.js';
import { Footer } from '@/blocks/footer';
import { Header } from '@/blocks/header';
import { OptionPills } from '@/components/option-pills';
import { SectionHeading } from '@/components/section-heading';
import { Button } from '@/components/ui/button';

export const Route = createFileRoute('/prompts')({
  head: () =>
    publicPageHead(
      '/prompts',
      m['prompts_page.meta_title'](),
      m['prompts_page.meta_description']()
    ),
  component: PromptsPage,
});

function PromptsPage() {
  const router = useRouter();
  const [category, setCategory] = useState<'all' | PromptCategory>('all');
  const shown = PROMPT_CATEGORIES.filter(
    (value) => category === 'all' || value === category
  );

  async function copy(id: string) {
    try {
      await navigator.clipboard.writeText(tDynamic(`prompts.${id}.prompt`));
      toast.success(m['prompts_page.copied']());
    } catch {
      toast.error(m['prompts_page.copy_failed']());
    }
  }

  function use({ id, aspectRatio, duration }: GalleryPrompt) {
    saveStudioDraft({
      tab: 'text-to-video',
      prompt: tDynamic(`prompts.${id}.prompt`),
      aspectRatio,
      duration,
    });
    router.push('/create?mode=text-to-video');
  }

  return (
    <div className="bg-background text-foreground flex min-h-dvh flex-col">
      <Header />
      <main className="pad w-full flex-1 pt-10 pb-20 sm:pt-14 sm:pb-28">
        <SectionHeading
          as="h1"
          title={m['prompts_page.title']()}
          text={`${m['prompts_page.description']({ count: GALLERY_PROMPTS.length })} ${m['prompts_page.brackets']()}`}
        />
        <OptionPills
          hideLabel
          className="mt-10"
          label={m['prompts_page.filter']()}
          value={category}
          onChange={setCategory}
          options={(['all', ...PROMPT_CATEGORIES] as const).map((value) => ({
            value,
            label:
              value === 'all'
                ? m['prompts_page.all']()
                : tDynamic(`prompts_page.categories.${value}`),
          }))}
        />
        {shown.map((value) => (
          <section key={value} className="pt-14">
            <h2 className="display type-h2 mb-8">
              {tDynamic(`prompts_page.categories.${value}`)}
            </h2>
            <ul className="grid gap-x-10 md:grid-cols-2 xl:grid-cols-3">
              {GALLERY_PROMPTS.filter((item) => item.category === value).map(
                (item) => (
                  <li
                    key={item.id}
                    className="flex flex-col border-t pt-5 pb-9"
                  >
                    <h3 className="display type-h3">
                      {tDynamic(`prompts.${item.id}.title`)}
                    </h3>
                    <p className="text-muted-foreground mt-0.5">
                      {item.aspectRatio},{' '}
                      {m['studio.seconds']({ count: item.duration })}
                    </p>
                    <p className="mt-4 mb-6 leading-relaxed">
                      {tDynamic(`prompts.${item.id}.prompt`)}
                    </p>
                    <div className="mt-auto flex gap-2">
                      <Button
                        variant="secondary"
                        className="h-11 px-5 text-base font-semibold"
                        onClick={() => use(item)}
                      >
                        {m['prompts_page.use']()}
                      </Button>
                      <Button
                        variant="ghost"
                        className="h-11 px-4 text-base"
                        onClick={() => copy(item.id)}
                      >
                        <Copy />
                        {m['prompts_page.copy']()}
                      </Button>
                    </div>
                  </li>
                )
              )}
            </ul>
          </section>
        ))}
      </main>
      <Footer />
    </div>
  );
}
