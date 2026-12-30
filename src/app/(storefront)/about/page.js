import Link from "next/link";
import { ArrowRightIcon } from "lucide-react";
import { Breadcrumbs } from "@/components/storefront/breadcrumbs";
import { MotionScope } from "@/components/storefront/motion/motion-scope";
import { Photo } from "@/components/storefront/motion/photo";
import { TextLink } from "@/components/storefront/text-link";

export const metadata = {
  title: "About",
  description: "How the pieces are made, and why they are uneven.",
  alternates: { canonical: "/about" },
};

/** PLACEHOLDER COPY throughout: every claim here needs the client's confirmation. */
export default function AboutPage() {
  return (
    <MotionScope>
      <div className="page-gutter">
        <div className="mx-auto max-w-page">
          <Breadcrumbs trail={[]} current="About" />
        </div>
      </div>
      <div className="mt-2 grid grid-cols-2 md:grid-cols-[59fr_41fr]">
        <Photo
          src="/images/about/pink-acrylic-tag.webp"
          alt="Bright pink acrylic tag hanging on a black ball chain against a ribbed wall"
          sizes="(min-width: 768px) 59vw, 50vw"
          preload
          parallax
          className="h-[62vw] max-h-[46rem] md:h-[45vw]"
        />
        <Photo
          src="/images/about/white-boot-chain.webp"
          alt="White leather boot with a silver charm chain around the ankle, seen partly through ribbed glass"
          sizes="(min-width: 768px) 41vw, 50vw"
          preload
          parallax
          className="h-[62vw] max-h-[46rem] md:h-[45vw]"
          imageClassName="object-[50%_80%]"
        />
      </div>

      <section className="page-gutter pt-12 md:pt-16">
        <div className="mx-auto grid max-w-page gap-x-6 gap-y-8 md:grid-cols-12">
          <h1 className="animate-focus-in type-title md:col-span-5 lg:text-[clamp(3rem,5vw,5rem)]">
            <span className="block text-muted-foreground">Our</span>
            philosophy
          </h1>
          <div className="text-justify type-note md:col-span-5 md:col-start-6">
            <p>
              <span className="text-muted-foreground">We like silver best before it is finished.</span> While
              it still shows the hammer, the heat and the place where somebody changed their mind.
            </p>
            <p className="mt-4">
              So we stop early. A dent stays a dent. A stone sits where it looks right, not where a ruler
              would put it. <span className="text-muted-foreground">Wear one piece or wear nine.</span>
            </p>
          </div>

          <div className="mt-10 md:col-span-5 md:col-start-6 md:mt-16">
            <Photo
              src="/images/about/silver-rings-field-wide.webp"
              alt="Woman in a field at golden hour with silver rings and bracelets on both hands"
              sizes="(min-width: 768px) 40vw, 100vw"
              parallax
              wipe
              className="aspect-[16/9]"
            />
            <div className="mt-8 grid grid-cols-2 gap-x-4 md:gap-x-6">
              <div>
                <h2 className="type-heading text-2xl md:text-3xl">Values</h2>
                <ul className="mt-2 type-note text-muted-foreground">
                  <li>Visible work</li>
                  <li>Honest weight</li>
                  <li>Odd stones</li>
                </ul>
                <p className="mt-6 text-justify type-note">
                  For people who would rather be asked about their rings than complimented on them.
                </p>
              </div>
              <div>
                <h2 className="type-heading text-2xl md:text-3xl">Habits</h2>
                <ul className="mt-2 type-note text-muted-foreground">
                  <li>Small batches</li>
                  <li>Repairs welcome</li>
                  <li>Offcuts melted again</li>
                </ul>
                <p className="mt-16 text-justify type-note">
                  A machine can make two the same. We have never managed it.
                </p>
              </div>
            </div>
            <TextLink href="/contact" className="mt-6">
              Work with us
            </TextLink>
          </div>
        </div>
      </section>

      <section aria-label="Uneven on purpose" className="relative mt-20 overflow-hidden md:mt-32">
        <Photo
          src="/images/about/stacked-rings-glasses-mono-wide.webp"
          alt="Woman in round glasses, both hands at her face, a silver ring on every finger, in black and white"
          sizes="(min-width: 768px) 100vw, 180vw"
          parallax
          className="h-[34rem] md:h-[52vw] md:max-h-[56rem]"
        />
        <div className="absolute inset-0 page-gutter">
          <p className="mx-auto flex h-full max-w-page flex-col justify-between py-6 type-display md:py-10">
            <span className="max-w-[8ch]" data-motion="title">
              Uneven
            </span>
            <span className="max-w-[8ch] self-end text-right" data-motion="title">
              on purpose
            </span>
          </p>
        </div>
      </section>

      <section className="page-gutter pt-20 md:pt-32">
        <div className="mx-auto grid max-w-page gap-x-6 md:grid-cols-12">
          <svg
            aria-hidden="true"
            viewBox="0 0 100 92"
            fill="currentColor"
            className="w-28 text-secondary max-md:mb-6 md:col-span-3 md:col-start-3 md:w-full md:max-w-60"
          >
            <path d="M0 92V46C0 18 15 3 44 0v22C31 24 23 31 22 44h22v48zM56 92V46c0-28 15-43 44-46v22c-13 2-21 9-22 22h22v48z" />
          </svg>
          <p
            className="text-justify type-note md:col-span-4 md:col-start-6 md:self-center"
            data-motion="words"
          >
            Melt it, pour it, hit it. Set the stone, look at it for a day. Take a little off. Then leave it
            alone, which is the hard part.
          </p>
        </div>
      </section>

      <section className="overflow-x-clip page-gutter pt-20 md:pt-28">
        <Link href="/shop" className="group relative mx-auto grid max-w-page place-items-center">
          <span
            aria-hidden="true"
            className="text-center text-[17vw] leading-[0.92] font-semibold tracking-[-0.05em] text-secondary uppercase md:text-[15vw]"
          >
            <span className="block" data-drift="-6">
              Open
            </span>
            <span className="block" data-drift="6">
              catalogue
            </span>
          </span>
          <span className="absolute flex items-center">
            <Photo
              src="/images/products/emerald-star-ring-worn.webp"
              alt=""
              sizes="(min-width: 768px) 16vw, 32vw"
              className="aspect-[4/5] w-[30vw] -rotate-10 transition-[rotate,translate] duration-700 ease-settle group-hover:-translate-x-3 group-hover:-rotate-14 md:w-[14vw]"
            />
            <Photo
              src="/images/products/marble-ring-worn.webp"
              alt=""
              sizes="(min-width: 768px) 16vw, 32vw"
              className="-ml-3 aspect-[4/5] w-[30vw] translate-y-4 rotate-14 transition-[rotate,translate] duration-700 ease-settle group-hover:translate-x-3 group-hover:rotate-18 md:w-[14vw]"
            />
          </span>
          <span className="relative inline-flex min-h-11 items-center gap-3 bg-background px-5 lowercase">
            Shop all
            <ArrowRightIcon aria-hidden="true" className="size-5" strokeWidth={1.25} />
          </span>
        </Link>
      </section>
    </MotionScope>
  );
}
