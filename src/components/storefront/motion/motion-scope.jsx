"use client";

import { useRef } from "react";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
import { isOpening } from "@/lib/transitions";
import { PageTransition } from "@/components/storefront/motion/page-transition";

gsap.registerPlugin(useGSAP, ScrollTrigger, SplitText);

/**
 * All scroll motion for one page, driven by attributes, so the sections inside
 * stay Server Components:
 *
 *   data-motion="title"  letters come into focus, left to right
 *   data-motion="wipe"   a photograph opens from the top
 *   data-motion="words"  a paragraph darkens word by word as it is scrolled
 *   data-arrive          comes in after the photograph when a product is opened from its card;
 *                        "title" sharpens letter by letter, "wipe" opens from the top
 *   data-parallax        moves inside its cropped frame (see Photo)
 *   data-drift="-12"     slides sideways by that % of its width
 *   data-shear="4"       slides sideways as the page leaves the top
 *
 * Apart from data-arrive, nothing already on screen is animated, so content never blinks out, and with
 * reduced motion or without JavaScript everything is simply in place.
 */
export function MotionScope({ children, className }) {
  const scope = useRef(null);

  useGSAP(
    () => {
      const media = gsap.matchMedia();
      media.add("(prefers-reduced-motion: no-preference)", () => {
        const find = gsap.utils.selector(scope);
        const unseen = (name) =>
          find(`[data-motion="${name}"]`).filter((el) => el.getBoundingClientRect().top > window.innerHeight);

        unseen("title").forEach((el) => {
          const split = SplitText.create(el, { type: "words,chars" });
          gsap.from(split.chars, {
            opacity: 0,
            filter: "blur(14px)",
            duration: 0.9,
            ease: "power2.out",
            stagger: { amount: 0.5 },
            scrollTrigger: { trigger: el, start: "top 88%", once: true },
            onComplete: () => split.revert(),
          });
        });

        unseen("wipe").forEach((el) => {
          gsap.from(el, {
            clipPath: "inset(0% 0% 100% 0%)",
            duration: 1.3,
            ease: "expo.inOut",
            clearProps: "clipPath",
            scrollTrigger: { trigger: el, start: "top 85%", once: true },
          });
        });

        unseen("words").forEach((el) => {
          const split = SplitText.create(el, { type: "words", aria: "none" });
          gsap.from(split.words, {
            opacity: 0.2,
            stagger: 0.1,
            ease: "none",
            scrollTrigger: { trigger: el, start: "top 85%", end: "bottom 60%", scrub: 0.6 },
          });
        });

        if (isOpening()) {
          const arrive = gsap.timeline({ delay: 0.3 });
          find("[data-arrive]").forEach((el, order) => {
            const at = order * 0.06;
            if (el.dataset.arrive === "title") {
              const split = SplitText.create(el, { type: "words,chars" });
              arrive.from(
                split.chars,
                {
                  opacity: 0,
                  filter: "blur(12px)",
                  duration: 0.7,
                  ease: "power2.out",
                  stagger: { amount: 0.3 },
                  onComplete: () => split.revert(),
                },
                at,
              );
            } else if (el.dataset.arrive === "wipe") {
              arrive.from(
                el,
                { clipPath: "inset(0% 0% 100% 0%)", duration: 0.8, ease: "expo.out", clearProps: "clipPath" },
                at + 0.2,
              );
            } else {
              arrive.from(
                el,
                { opacity: 0, y: 28, duration: 0.8, ease: "expo.out", clearProps: "opacity,transform" },
                at,
              );
            }
          });
        }

        find("[data-parallax]").forEach((el) => {
          gsap.fromTo(
            el,
            { yPercent: -6 },
            {
              yPercent: 6,
              ease: "none",
              scrollTrigger: {
                trigger: el.parentElement,
                start: "top bottom",
                end: "bottom top",
                scrub: true,
              },
            },
          );
        });

        find("[data-drift]").forEach((el) => {
          gsap.to(el, {
            xPercent: Number(el.dataset.drift),
            ease: "none",
            scrollTrigger: { trigger: el.parentElement, start: "top bottom", end: "bottom top", scrub: 0.8 },
          });
        });

        find("[data-shear]").forEach((el) => {
          gsap.to(el, {
            xPercent: Number(el.dataset.shear),
            ease: "none",
            scrollTrigger: { start: 0, end: () => window.innerHeight * 0.8, scrub: 0.5 },
          });
        });

        // Text reflows when the web fonts arrive, which moves every trigger.
        let active = true;
        document.fonts.ready.then(() => active && ScrollTrigger.refresh());
        return () => {
          active = false;
        };
      });
    },
    { scope },
  );

  return (
    <PageTransition>
      <div ref={scope} className={className}>
        {children}
      </div>
    </PageTransition>
  );
}
