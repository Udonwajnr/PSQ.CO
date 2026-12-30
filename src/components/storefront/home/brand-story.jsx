import { Photo } from "@/components/storefront/motion/photo";
import { SectionTitle } from "@/components/storefront/section-title";
import { TextLink } from "@/components/storefront/text-link";

/** PLACEHOLDER COPY: replace with the client's own story. */
export function BrandStory() {
  return (
    <section aria-labelledby="story-title" className="page-gutter pt-28 md:pt-40">
      <div className="mx-auto grid max-w-page grid-cols-6 gap-x-4 md:grid-cols-12 md:gap-x-6">
        <div className="col-span-6 md:col-span-5">
          <SectionTitle id="story-title" lead="About">
            our brand
          </SectionTitle>
          <p className="mt-6 text-justify type-note md:mt-10" data-motion="words">
            We start with silver and a stone that caught our eye. The rest is heat, a hammer and knowing when
            to stop. What comes out is never quite even, and that is how you know someone made it.
          </p>
          <TextLink href="/about" className="mt-2">
            Read more
          </TextLink>
        </div>
        <Photo
          src="/images/editorial/star-hairpins-garden.webp"
          alt="Woman seen from behind in a garden, small silver stars pinned through her long dark hair"
          sizes="(min-width: 768px) 49vw, 83vw"
          parallax
          wipe
          className="col-span-5 col-start-2 mt-10 aspect-[4/5] md:col-span-6 md:col-start-7 md:row-span-2 md:row-start-1 md:mt-0"
        />
        <div className="col-span-3 -mt-24 flex flex-col gap-4 md:col-span-2 md:mt-16 md:self-end">
          <Photo
            src="/images/products/star-hoop-earrings.webp"
            alt="Pair of small silver hoops with four-point star drops"
            sizes="(min-width: 768px) 16vw, 1px"
            wipe
            className="isolate aspect-[5/6] bg-secondary max-md:hidden"
            imageClassName="mix-blend-multiply"
          />
          <Photo
            src="/images/editorial/silver-rings-berry-lips.webp"
            alt="Hand with dark red nails and six silver rings held against berry-coloured lips"
            sizes="(min-width: 768px) 16vw, 50vw"
            wipe
            className="relative z-10 aspect-[5/6]"
          />
        </div>
      </div>
    </section>
  );
}
