import { Photo } from "@/components/storefront/motion/photo";
import { NewsletterForm } from "@/components/storefront/home/newsletter-form";

/** PLACEHOLDER COPY. The card sits over the photograph, as in the references. */
export function Newsletter() {
  return (
    <section aria-labelledby="newsletter-title" className="page-gutter pt-28 md:pt-40">
      <div className="relative mx-auto grid max-w-page place-items-center px-3 py-14 md:py-20">
        <Photo
          src="/images/editorial/moonstone-ring-roses-wide.webp"
          alt="Woman among roses in warm light wearing a moonstone ring"
          sizes="(min-width: 768px) 96vw, 200vw"
          parallax
          className="absolute! inset-0"
        />
        <div className="relative w-full max-w-md bg-background p-4 sm:p-9">
          <Photo
            src="/images/editorial/silver-rings-flower-glasses.webp"
            alt="Woman in round glasses holding a violet flower, silver rings on her hand"
            sizes="(min-width: 640px) 376px, 90vw"
            className="aspect-[8/5]"
            imageClassName="object-[50%_35%]"
          />
          <h2 id="newsletter-title" className="mt-6 text-center type-heading text-2xl md:text-3xl">
            Hear about it first
          </h2>
          <p className="mx-auto mt-3 max-w-[34ch] text-center type-note text-muted-foreground">
            New pieces and small batches, by email. Nothing else.
          </p>
          <NewsletterForm />
        </div>
      </div>
    </section>
  );
}
