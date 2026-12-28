import { createFileRoute } from '@tanstack/react-router';

import { privatePageHead, publicPageHead } from '@/lib/seo';
import { m } from '@/paraglide/messages.js';
import { Footer } from '@/blocks/footer';
import { GuestPostLanding } from '@/blocks/guest-post';
import { Header } from '@/blocks/header';
import { getGuestPostsOpenFn } from '@/content/posts/server';

export const Route = createFileRoute('/guest-post')({
  loader: () => getGuestPostsOpenFn(),
  head: ({ loaderData }) =>
    loaderData
      ? publicPageHead(
          '/guest-post',
          m['guest_posts.landing.title'](),
          m['guest_posts.landing.description']()
        )
      : privatePageHead(m['guest_posts.landing.title']()),
  component: GuestPostPage,
});

function GuestPostPage() {
  return (
    <div className="bg-background text-foreground flex min-h-screen flex-col">
      <Header />
      <main className="flex-1">
        <GuestPostLanding />
      </main>
      <Footer />
    </div>
  );
}
