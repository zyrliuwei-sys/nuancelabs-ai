import { m } from '@/paraglide/messages.js';

export function About() {
  return (
    <section id="about" className="px-4 pt-24 sm:px-6 sm:pt-36">
      <div className="mx-auto max-w-[1352px]">
        <h2 className="display text-3xl sm:text-5xl">
          {m['landing.about.title']()}
        </h2>
        <p className="mt-8 max-w-5xl text-xl leading-relaxed text-pretty sm:text-3xl sm:leading-snug">
          {m['landing.about.lead']()}
        </p>
        <div className="text-muted-foreground mt-10 grid max-w-5xl gap-6 leading-relaxed md:grid-cols-2 md:gap-12">
          <p>{m['landing.about.name']()}</p>
          <p>{m['landing.about.focus']()}</p>
        </div>
      </div>
    </section>
  );
}
