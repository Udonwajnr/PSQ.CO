import { posts } from "@/content/blog";
import { PostCard } from "@/components/storefront/blog/post-card";
import { Breadcrumbs } from "@/components/storefront/breadcrumbs";
import { MotionScope } from "@/components/storefront/motion/motion-scope";

export const metadata = {
  title: "Blog",
  description: "Looking after silver, finding your ring size, and the stones we like to use.",
  alternates: { canonical: "/blog" },
};

export default function BlogPage() {
  const [lead, ...rest] = posts;
  return (
    <MotionScope>
      <div className="page-gutter">
        <div className="mx-auto max-w-page">
          <Breadcrumbs trail={[]} current="Blog" />
          <h1 className="mt-6 animate-focus-in type-title lg:text-[clamp(3rem,5vw,5rem)]">
            <span className="text-muted-foreground">From</span> the bench
          </h1>
          <div className="mt-10 grid gap-x-6 gap-y-16 md:mt-14 md:grid-cols-12">
            <div className="md:col-span-8">
              <PostCard
                post={lead}
                large
                preload
                sizes="(min-width: 768px) 65vw, 100vw"
                shape="aspect-[3/2]"
              />
            </div>
            {rest.map((post, index) => (
              <div
                key={post.slug}
                className={index % 2 === 0 ? "md:col-span-4 md:mt-40" : "md:col-span-6 md:col-start-4"}
              >
                <PostCard
                  post={post}
                  sizes="(min-width: 768px) 49vw, 100vw"
                  shape={index % 2 === 0 ? "aspect-[4/5]" : "aspect-[16/10]"}
                />
              </div>
            ))}
          </div>
        </div>
      </div>
    </MotionScope>
  );
}
