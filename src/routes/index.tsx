import { createFileRoute } from '@tanstack/react-router';

import { envConfigs } from '@/config';
import { jsonLd, publicPageHead } from '@/lib/seo';
import { m } from '@/paraglide/messages.js';
import { About } from '@/blocks/about';
import { CTA } from '@/blocks/cta';
import { Effects } from '@/blocks/effects';
import { FAQ, faqItems } from '@/blocks/faq';
import { Features } from '@/blocks/features';
import { Footer } from '@/blocks/footer';
import { Header } from '@/blocks/header';
import { Hero } from '@/blocks/hero';
import { Models } from '@/blocks/models';
import { Pricing } from '@/blocks/pricing';
import { PromptGuide } from '@/blocks/prompt-guide';
import { Steps } from '@/blocks/steps';
import { Uses } from '@/blocks/uses';

function HomePage() {
  return (
    <div className="bg-background text-foreground flex min-h-screen flex-col">
      <Header overlay support />
      <main>
        <Hero />
        <About />
        <Features />
        <Effects />
        <Steps />
        <PromptGuide />
        <Models />
        <Uses />
        <Pricing />
        <FAQ />
        <CTA />
      </main>
      <Footer />
    </div>
  );
}

export const Route = createFileRoute('/')({
  head: () => {
    const app = envConfigs.app_name;
    const title = m['landing.meta.title']();
    const description = m['landing.meta.description']();
    const url = new URL('/', envConfigs.app_url).href;
    // What the page is, for search engines. Only facts shown on the page.
    const structuredData = {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'Organization',
          '@id': `${url}#organization`,
          name: app,
          url,
          logo: {
            '@type': 'ImageObject',
            url: `${envConfigs.app_url}/logo.png`,
            width: 512,
            height: 512,
          },
          email: m['common.support.email'](),
        },
        {
          '@type': 'WebSite',
          name: app,
          url,
          description,
          publisher: { '@id': `${url}#organization` },
        },
        {
          '@type': 'FAQPage',
          mainEntity: faqItems().map(({ question, answer }) => ({
            '@type': 'Question',
            name: question,
            acceptedAnswer: { '@type': 'Answer', text: answer },
          })),
        },
      ],
    };
    return {
      ...publicPageHead('/', title, description),
      scripts: [jsonLd(structuredData)],
    };
  },
  component: HomePage,
});
