import Image from "next/image";
import Link from "next/link";
import { cn } from "cn";
import { siteConfig } from "@/config/site";
import { buttonVariants } from "@/components/ui/button";
import { Photo } from "@/components/storefront/motion/photo";

/** PLACEHOLDER COPY: replace with the client's campaign text. */
const band = ["Cast.", "Cut.", "Set.", "Worn.", "Kept."];
/** `lost`: how many letters at the end of the line drift out of focus, as in the reference. */
const headline = [
  { text: "Jewellery", lost: 4 },
  { text: "you forget", lost: 5 },
  { text: "to take off", lost: 0 },
];

export function Hero() {
  return (
    <section className="overflow-x-clip page-gutter pt-4 md:pt-2">
      <div className="mx-auto max-w-page">
        <Wordmark />
        <div className="mt-10 flex flex-wrap gap-x-[1.5em] type-note md:mt-14 md:grid md:grid-cols-12 md:gap-x-6">
          <p className="max-md:w-full md:col-span-6">Silver first,</p>
          <p className="md:col-span-4">colour second,</p>
          <p className="md:col-span-2 md:text-right">polish last.</p>
        </div>

        <div className="relative mt-3">
          <div className="relative aspect-[7/6] overflow-hidden mask-r-from-60% mask-r-to-97% sm:aspect-[3/2] sm:w-[86%] md:w-[80%]">
            <div data-parallax className="absolute inset-x-0 -inset-y-[7%]">
              <Image
                src="/images/hero/rings-bracelets-meadow-wide.webp"
                alt="Woman in a meadow, hands to her face, wearing stacked silver rings and bracelets set with coloured stones"
                fill
                preload
                fetchPriority="high"
                sizes="(min-width: 1680px) 1330px, (min-width: 768px) 84vw, 125vw"
                className="animate-settle object-cover object-[80%_50%]"
              />
            </div>
          </div>

          <h1 className="absolute top-[6%] left-1/2 animate-focus-in type-display text-[clamp(1.4rem,6.7vw,7rem)] whitespace-nowrap md:left-[calc(50%+0.75rem)]">
            <span className="sr-only">{headline.map(({ text }) => text).join(" ")}</span>
            {headline.map(({ text, lost }) => (
              <span key={text} aria-hidden="true" className="block">
                {text.slice(0, text.length - lost)}
                {[...text.slice(text.length - lost)].map((letter, index) => (
                  <span
                    key={index}
                    style={{
                      filter: `blur(${(0.018 * (index + 1)).toFixed(3)}em)`,
                      opacity: 1 - index * 0.13,
                    }}
                  >
                    {letter}
                  </span>
                ))}
              </span>
            ))}
          </h1>

          <div className="mt-4 grid grid-cols-2 gap-x-4 md:absolute md:right-0 md:bottom-[5%] md:left-[calc(50%+0.75rem)] md:mt-0 md:grid-cols-6 md:gap-x-6">
            <div className="flex flex-col items-start justify-between gap-4 md:col-span-2 md:justify-end lg:pb-8">
              <p className="type-note md:hidden">
                Made to be
                <br />
                worn together.
              </p>
              <Link href="/shop" className={cn(buttonVariants({ size: "xl" }))}>
                Shop all
              </Link>
            </div>
            <div className="md:col-span-3">
              <p className="mb-3 type-note max-lg:hidden">Hammered, then left alone.</p>
              <Photo
                src="/images/hero/two-bands-on-bark-mono.webp"
                alt="Two hammered silver bands resting on bark"
                sizes="(min-width: 768px) 24vw, 50vw"
                parallax
                className="aspect-[3/2]"
              />
              <p className="mt-3 type-note max-lg:hidden">Made to be worn together.</p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/**
 * The name, cut in two, with dry brush strokes scratched out of it and a grainy right edge, after the
 * reference. The two halves slide apart as the page leaves the top.
 *
 * It stands in for logo artwork. The header already names the store for screen readers.
 */
function Wordmark() {
  return (
    <div
      aria-hidden="true"
      className="@container [--band:0px] md:[--band:1.75rem]"
      style={{ "--chars": siteConfig.name.length }}
    >
      <div className="relative pb-(--band) type-wordmark uppercase">
        <div data-shear="-5">
          <p className="h-[0.8em] animate-halves-left [clip-path:inset(-5%_-5%_50%_-5%)]">
            <Ink />
          </p>
        </div>
        <div data-shear="5" className="absolute inset-x-0 top-(--band)">
          <p className="h-[0.8em] animate-halves-right [clip-path:inset(50%_-5%_-30%_-5%)]">
            <Ink />
          </p>
        </div>
        <div className="absolute inset-x-[1%] top-[0.4em] max-md:hidden">
          <p className="flex h-(--band) items-center justify-between type-note font-normal tracking-normal">
            {band.map((word) => (
              <span key={word}>{word}</span>
            ))}
          </p>
        </div>
      </div>
    </div>
  );
}

function Ink() {
  return (
    <span className="ink-worn relative block h-[1.05em]" data-text={siteConfig.name}>
      <span className="relative">{siteConfig.name}</span>
    </span>
  );
}
