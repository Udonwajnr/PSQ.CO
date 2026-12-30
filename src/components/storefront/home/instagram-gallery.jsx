import Image from "next/image";
import { cn } from "cn";
import { SectionTitle } from "@/components/storefront/section-title";

const rows = [
  {
    drift: -9,
    start: "-ml-[6%]",
    photos: [
      [
        "instagram/hammered-rings-on-linen",
        "Two hands on linen wearing hammered silver rings",
        "aspect-square",
      ],
      [
        "instagram/signet-rings-red-sunglasses",
        "Woman in red sunglasses, signet rings on her hand",
        "aspect-[8/7]",
      ],
      [
        "instagram/stacked-rings-on-stone-mono",
        "Hands stacked with rings resting on rock, in black and white",
        "aspect-[4/3]",
      ],
      [
        "instagram/silver-rings-glass-shard",
        "Hands with dark red nails holding a piece of iridescent glass",
        "aspect-[8/7]",
      ],
    ],
  },
  {
    drift: 9,
    start: "-ml-[18%]",
    photos: [
      [
        "products/sunburst-ring-wrapped-portrait",
        "Woman with metallic make-up wearing a sunburst ring",
        "aspect-[4/5]",
      ],
      [
        "instagram/silver-rings-garden-portrait",
        "Woman in a garden with silver rings on both hands",
        "aspect-[8/7]",
      ],
      [
        "products/layered-chains-portrait-mono",
        "Woman wearing layered silver chains, in black and white",
        "aspect-square",
      ],
      [
        "instagram/gemstone-rings-three-hands",
        "Three hands together wearing rings with coloured stones",
        "aspect-[4/3]",
      ],
    ],
  },
];

/** Supplied photographs, not a live feed. Two rows slide in opposite directions as the page scrolls. */
export function InstagramGallery() {
  const instagram = "Our Instagram";

  return (
    <section aria-labelledby="instagram-title" className="overflow-x-clip pt-28 md:pt-40">
      <div className="page-gutter">
        <div className="mx-auto flex max-w-page flex-wrap items-end justify-between gap-6">
          <SectionTitle id="instagram-title">{instagram}</SectionTitle>
          {/* PLACEHOLDER COPY */}
          <p className="max-w-[36ch] type-note md:text-right">
            Worn by friends, <span className="text-muted-foreground">photographed in gardens,</span> workshops
            and one very cold field.
          </p>
        </div>
      </div>
      <div className="mt-8 flex flex-col gap-3 md:mt-12 md:gap-4">
        {rows.map((row) => (
          <div key={row.drift}>
            <ul
              data-drift={row.drift}
              className={cn("group/row flex w-[230%] gap-3 md:w-[118%] md:gap-4", row.start)}
            >
              {row.photos.map(([file, alt, shape]) => (
                <li
                  key={file}
                  className={cn(
                    "relative h-52 min-w-0 flex-auto overflow-hidden transition-[filter] duration-500 group-hover/row:not-hover:grayscale md:h-[21vw] md:max-h-96",
                    shape,
                  )}
                >
                  <Image
                    src={`/images/${file}.webp`}
                    alt={alt}
                    fill
                    sizes="(min-width: 768px) 30vw, 65vw"
                    className="object-cover object-[50%_30%] transition-[scale] duration-1000 ease-settle hover:scale-105"
                  />
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}
