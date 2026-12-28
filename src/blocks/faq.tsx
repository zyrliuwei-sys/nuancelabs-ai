import { envConfigs } from '@/config';
import { m } from '@/paraglide/messages.js';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';

/** Questions and answers, shared with the page's structured data. */
export function faqItems() {
  const app = envConfigs.app_name;
  return [
    {
      question: m['landing.faq.start.question'](),
      answer: m['landing.faq.start.answer'](),
    },
    {
      question: m['landing.faq.credits.question'](),
      answer: m['landing.faq.credits.answer'](),
    },
    {
      question: m['landing.faq.failed.question'](),
      answer: m['landing.faq.failed.answer'](),
    },
    {
      question: m['landing.faq.image.question'](),
      answer: m['landing.faq.image.answer'](),
    },
    {
      question: m['landing.faq.sound.question'](),
      answer: m['landing.faq.sound.answer'](),
    },
    {
      question: m['landing.faq.rights.question'](),
      answer: m['landing.faq.rights.answer'](),
    },
    {
      question: m['landing.faq.brand.question'](),
      answer: m['landing.faq.brand.answer']({ app }),
    },
    {
      question: m['landing.faq.support.question'](),
      answer: m['landing.faq.support.answer']({
        email: m['common.support.email'](),
      }),
    },
  ];
}

export function FAQ() {
  return (
    <section id="faq" className="pad section-gap">
      <div className="grid items-start gap-x-10 gap-y-10 lg:grid-cols-[4fr_8fr]">
        <h2 className="display type-h2 lg:sticky lg:top-28">
          {m['landing.faq.title']()}
        </h2>
        <Accordion className="w-full border-b">
          {faqItems().map(({ question, answer }) => (
            <AccordionItem
              key={question}
              value={question}
              className="border-t not-last:border-b-0"
            >
              <AccordionTrigger className="cursor-pointer items-center py-4.5 text-left text-[1.1875rem] leading-snug font-medium hover:no-underline">
                {question}
              </AccordionTrigger>
              {/* Kept in the page while closed, so find-in-page and search
                  engines can read it. */}
              <AccordionContent
                keepMounted
                className="text-muted-foreground max-w-2xl pb-5 text-base leading-relaxed"
              >
                {answer}
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </div>
    </section>
  );
}
