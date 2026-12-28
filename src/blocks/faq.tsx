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
  ];
}

export function FAQ() {
  return (
    <section id="faq" className="px-4 py-24 sm:px-6 sm:py-36">
      <div className="mx-auto max-w-4xl">
        <h2 className="display text-3xl sm:text-5xl">
          {m['landing.faq.title']()}
        </h2>
        <Accordion className="mt-10 w-full">
          {faqItems().map(({ question, answer }) => (
            <AccordionItem key={question} value={question}>
              <AccordionTrigger className="cursor-pointer py-6 text-left text-lg font-semibold hover:no-underline">
                {question}
              </AccordionTrigger>
              {/* Kept in the page while closed, so find-in-page and search
                  engines can read it. */}
              <AccordionContent
                keepMounted
                className="text-muted-foreground max-w-2xl pb-6 text-base leading-relaxed"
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
