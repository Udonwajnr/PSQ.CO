import { existsSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

// Next.js components need a running app; plain elements are enough to read the text.
vi.mock("next/link", () => ({ default: ({ href, children }) => <a href={href}>{children}</a> }));
vi.mock("@/components/storefront/blog/figure", () => ({
  // eslint-disable-next-line @next/next/no-img-element
  Figure: ({ src, alt, caption }) => <img src={src} alt={`${alt} ${caption}`} />,
}));

const { findPost, posts } = await import("@/content/blog");

describe.each(posts)("the post “$title”", ({ slug, sections, cover, minutes }) => {
  const { Body } = findPost(slug);
  const html = renderToStaticMarkup(<Body />);

  it("has a heading for every link in its contents, in that order", () => {
    const headings = [...html.matchAll(/<h2 id="([\w-]+)">([^<]+)<\/h2>/g)].map(([, id, title]) => ({
      id,
      title,
    }));
    expect(headings).toEqual(sections);
  });

  it("uses photographs that exist, and links to posts that exist", () => {
    const photos = [cover.src, ...[...html.matchAll(/src="([^"]+)"/g)].map(([, src]) => src)];
    for (const src of photos) expect(existsSync(`public${src}`), src).toBe(true);
    for (const [, linked] of html.matchAll(/href="\/blog\/([^"]+)"/g))
      expect(findPost(linked), linked).not.toBeNull();
  });

  it("tells the reading time honestly", () => {
    const words = html.replace(/<[^>]+>/g, " ").split(/\s+/).length;
    expect(Math.abs(words / 200 - minutes)).toBeLessThan(1.1);
  });
});
