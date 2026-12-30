/**
 * Opening a product: its framed photograph travels from the card to the product page while the old
 * page steps back, then the text arrives (MotionScope, `data-arrive`). Leaving through the
 * breadcrumb plays the photograph's journey backwards when its card is on screen.
 *
 * It is tied to these navigations only: a view transition ignores clicks while it runs, so it must
 * never run for filters or anything else. The look is in globals.css.
 */
export const OPEN_PRODUCT = "open-product";
export const CLOSE_PRODUCT = "close-product";
const onBoth = (name) => ({ [OPEN_PRODUCT]: name, [CLOSE_PRODUCT]: name, default: "none" });
export const productPhoto = onBoth("product-photo");
export const pageLeaves = onBoth("page-leaves");
export const pageArrives = onBoth("page-arrives");

/** The size the photograph has on the product page. The link preloads exactly this file. */
export const GALLERY_SIZES = "(min-width: 1680px) 720px, (min-width: 1024px) 45vw, 100vw";

/* The product being opened. Only its photograph may travel: the same product can also be on the next
   page, in "You may like", and would otherwise fly there. */
let opened = { slug: null, at: -Infinity };
const listeners = new Set();
export function markOpening(slug) {
  opened = { slug, at: performance.now() };
  listeners.forEach((listener) => listener());
}
export const openedProduct = {
  subscribe(listener) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
  read: () => opened.slug,
};
/** True just after a click on a card. A product page opened any other way is simply there. */
export const isOpening = () => performance.now() - opened.at < 3000;
