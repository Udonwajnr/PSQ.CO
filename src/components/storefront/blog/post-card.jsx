import Link from "next/link";
import { cn } from "cn";
import { formatDate } from "@/lib/dates";
import { Photo } from "@/components/storefront/motion/photo";

export function PostCard({
  post,
  sizes,
  shape = "aspect-[4/3]",
  large = false,
  heading: Heading = "h2",
  preload,
}) {
  return (
    <article>
      <Link href={`/blog/${post.slug}`} className="group block">
        <Photo
          src={post.cover.src}
          alt={post.cover.alt}
          sizes={sizes}
          preload={preload}
          wipe={!preload}
          className={shape}
          imageClassName="transition-[scale] duration-1000 ease-settle group-hover:scale-105"
        />
        <Heading
          className={cn(
            "mt-4 text-balance underline-offset-4 group-hover:underline group-hover:decoration-1",
            large ? "type-title" : "type-heading text-2xl md:text-3xl",
          )}
        >
          {post.title}
        </Heading>
        <p className={cn("mt-3 max-w-[52ch] text-muted-foreground", large && "text-lg")}>{post.summary}</p>
      </Link>
      <PostFacts post={post} className="mt-3" />
    </article>
  );
}

export function PostFacts({ post, className }) {
  return (
    <p className={cn("flex gap-6 text-sm text-muted-foreground", className)}>
      <time dateTime={post.published}>{formatDate(post.published)}</time>
      <span>{post.minutes} minute read</span>
    </p>
  );
}
