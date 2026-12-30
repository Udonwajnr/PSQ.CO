import Link from "next/link";
import { cn } from "cn";
import { collections } from "@/config/collections";
import { formatCount } from "@/lib/catalogue";
import { Photo } from "@/components/storefront/motion/photo";
import { SectionTitle } from "@/components/storefront/section-title";

/** One composition for three collections: wide, tall and hanging low, square and tucked back under. */
const places = [
  {
    item: "md:col-span-8",
    frame: "aspect-[4/3] md:aspect-[16/9]",
    sizes: "(min-width: 768px) 66vw, 100vw",
  },
  {
    item: "max-md:ml-[33%] md:col-span-3 md:col-start-10 md:mt-32",
    frame: "aspect-[4/5]",
    sizes: "(min-width: 768px) 25vw, 66vw",
  },
  {
    item: "max-md:mr-[20%] md:col-span-4 md:col-start-4 md:-mt-28",
    frame: "aspect-square",
    sizes: "(min-width: 768px) 33vw, 80vw",
  },
];

export function FeaturedCollections({ counts }) {
  return (
    <section aria-labelledby="collections-title" className="page-gutter py-28 md:py-40">
      <div className="mx-auto max-w-page">
        <SectionTitle id="collections-title" lead="Three">
          collections
        </SectionTitle>
        <ul className="mt-8 grid gap-y-12 md:mt-12 md:grid-cols-12 md:gap-x-6">
          {collections.map((collection, index) => (
            <li key={collection.slug} className={places[index % places.length].item}>
              <Link href={`/collections/${collection.slug}`} className="group block">
                <Photo
                  src={collection.image}
                  alt={collection.alt}
                  sizes={places[index % places.length].sizes}
                  parallax
                  wipe
                  className={places[index % places.length].frame}
                  imageClassName="transition-[scale] duration-1000 ease-settle group-hover:scale-105"
                />
                {/* The title cuts a white notch out of the photograph, so it reads on any picture. */}
                <h3
                  className={cn(
                    "relative -mt-[0.75em] w-fit bg-background pt-[0.2em] pr-[0.35em] type-display transition-[padding] duration-700 ease-settle group-hover:pr-[0.8em]",
                    index > 0 && "md:text-[clamp(1.75rem,3.2vw,3.5rem)]",
                  )}
                >
                  {collection.name}
                </h3>
                <p className="mt-3 flex gap-3 type-note">
                  <span className="text-muted-foreground">{formatCount(counts[collection.slug] ?? 0)}</span>
                  <span className="max-w-[30ch]">{collection.intro}</span>
                </p>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
