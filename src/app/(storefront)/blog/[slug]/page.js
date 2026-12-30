import { notFound } from "next/navigation";
import { siteConfig } from "@/config/site";
import { findPost, posts } from "@/content/blog";
import { PostCard, PostFacts } from "@/components/storefront/blog/post-card";
import { Breadcrumbs } from "@/components/storefront/breadcrumbs";
import { JsonLd } from "@/components/storefront/json-ld";
import { MotionScope } from "@/components/storefront/motion/motion-scope";
import { Photo } from "@/components/storefront/motion/photo";
import { TextLink } from "@/components/storefront/text-link";

// Every post is built ahead, and any other address is a real 404.
export const ensureStatic = "navigation";
export const instant = false;
export const generateStaticParams = () => posts.map(({ slug }) => ({ slug }));

export async function generateMetadata({ params }) {
  const found = findPost((await params).slug);
  if (!found) return {};
  const { title, summary, slug, cover, published } = found.post;
  return {
    title,
    description: summary,
    alternates: { canonical: `/blog/${slug}` },
    openGraph: {
      type: "article",
      siteName: siteConfig.name,
      title,
      description: summary,
      publishedTime: published,
      images: [{ url: cover.src, alt: cover.alt }],
    },
  };
}

export default async function PostPage({ params }) {
  const found = findPost((await params).slug);
  if (!found) notFound();
  const { post, Body } = found;
  const more = posts.filter(({ slug }) => slug !== post.slug).slice(0, 2);

  return (
    <MotionScope>
      <JsonLd
        data={{
          "@type": "BlogPosting",
          headline: post.title,
          description: post.summary,
          datePublished: post.published,
          image: new URL(post.cover.src, siteConfig.url).href,
          mainEntityOfPage: new URL(`/blog/${post.slug}`, siteConfig.url).href,
          author: { "@type": "Organization", name: siteConfig.name, url: siteConfig.url },
          publisher: { "@type": "Organization", name: siteConfig.name, url: siteConfig.url },
        }}
      />
      <article>
        <header className="page-gutter">
          <div className="mx-auto max-w-page">
            <Breadcrumbs trail={[{ label: "Blog", href: "/blog" }]} current={post.title} />
            <div className="mt-6 grid gap-x-6 gap-y-6 md:grid-cols-12 md:items-end">
              <h1 className="animate-focus-in type-title text-balance md:col-span-8 lg:text-[clamp(3rem,5.4vw,5.5rem)]">
                {post.title}
              </h1>
              <PostFacts post={post} className="md:col-span-4 md:justify-end" />
            </div>
          </div>
        </header>
        <Photo
          src={post.cover.src}
          alt={post.cover.alt}
          sizes="100vw"
          preload
          parallax
          className="mt-8 h-[70vw] max-h-[44rem] md:mt-12 md:h-[46vw]"
        />
        <div className="page-gutter pt-12 md:pt-20">
          <div className="mx-auto grid max-w-page gap-x-6 gap-y-10 md:grid-cols-12">
            <nav aria-label="In this post" className="md:sticky md:top-24 md:col-span-3 md:self-start">
              <h2 className="text-muted-foreground lowercase">In this post</h2>
              <ul className="mt-2">
                {post.sections.map(({ id, title }) => (
                  <li key={id}>
                    <a
                      href={`#${id}`}
                      className="inline-flex min-h-11 items-center underline-offset-4 hover:underline md:min-h-8"
                    >
                      {title}
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
            <div className="long-read md:col-span-8 md:col-start-5">
              <p className="lead">{post.summary}</p>
              <Body />
            </div>
          </div>
        </div>
      </article>
      <section aria-labelledby="more-title" className="page-gutter pt-28 md:pt-40">
        <div className="mx-auto max-w-page">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <h2 id="more-title" className="type-title" data-motion="title">
              <span className="text-muted-foreground">Keep</span> reading
            </h2>
            <TextLink href="/shop">Shop all</TextLink>
          </div>
          <div className="mt-8 grid gap-x-6 gap-y-12 md:mt-12 md:grid-cols-2">
            {more.map((other) => (
              <PostCard key={other.slug} post={other} heading="h3" sizes="(min-width: 768px) 48vw, 100vw" />
            ))}
          </div>
        </div>
      </section>
    </MotionScope>
  );
}
