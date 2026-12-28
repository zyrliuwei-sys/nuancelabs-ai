import { ArrowRight } from 'lucide-react';

import { Link } from '@/core/i18n/navigation';
import { m } from '@/paraglide/messages.js';
import { getLocale } from '@/paraglide/runtime.js';
import { BlogCard } from '@/components/blog-card';
import { SectionHeading } from '@/components/section-heading';
import { formatPostDate, type BlogPost } from '@/content/posts';

// Latest-posts landing section. Posts arrive via props (fetched in the
// landing route's loader through the blog server functions) so this block
// stays free of database imports.
export function Blog({ posts }: { posts: BlogPost[] }) {
  const locale = getLocale();

  if (posts.length === 0) return null;

  return (
    <section id="blog" className="pad section-gap">
      <div>
        <SectionHeading
          className="mb-10 sm:mb-12"
          title={m['landing.blog.title']()}
          text={m['landing.blog.description']()}
        />
        <div className="grid gap-x-5 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
          {posts.map((post) => (
            <BlogCard
              key={post.slug}
              href={`/blog/${post.slug}`}
              title={post.title}
              description={post.description}
              image={post.image}
              date={formatPostDate(post.createdAt, locale)}
              authorName={post.authorName}
              authorImage={post.authorImage}
              badge={post.sponsored ? m['blog.sponsored']() : undefined}
            />
          ))}
        </div>
        <div className="mt-10">
          <Link
            href="/blog"
            className="text-lit-text inline-flex items-center gap-2 font-semibold underline-offset-4 hover:underline"
          >
            {m['landing.blog.view_all']()}
            <ArrowRight className="size-4" />
          </Link>
        </div>
      </div>
    </section>
  );
}
