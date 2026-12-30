# Design system

Live reference: `/design-system` in development. Values are in `src/app/globals.css`.

The storefront follows the PSQ.CO screens in `docs/references/`. They set the direction (white page, near-black type, a grotesque against a monospace, uneven grids). The store uses the PSQ.CO name, chosen by the project owner, set in our own type. The screens are another studio's work: do not reuse their logo artwork, copy or photographs.

## Two surfaces, one set of token names

|           | Storefront                                    | Admin                |
| --------- | --------------------------------------------- | -------------------- |
| Character | Black on white; the photography is the colour | Neutral, dense       |
| Type      | Inter and JetBrains Mono, capitals for titles | Inter, sentence case |
| Corners   | Square                                        | 8px                  |
| Controls  | 48 to 52px high (`xl` buttons), lowercase     | 32px high            |
| Fields    | A single rule (`lineControl`)                 | A box                |

Components use token classes such as `bg-primary` and `text-muted-foreground`, never raw colours. The theme is set by `data-surface` on `<html>`.

## Colour

| Value     | Role                            |
| --------- | ------------------------------- |
| `#ffffff` | Page                            |
| `#090909` | Text, buttons, dark panels      |
| `#747474` | Secondary text, field rules     |
| `#aba7a7` | Decoration only (`--grey-warm`) |
| `#bdbdbd` | Hairlines                       |

The references also set text in the two lightest greys. We use `#747474` instead, because those fail contrast on white.

## Type

| Class           | Use                                                          |
| --------------- | ------------------------------------------------------------ |
| `type-wordmark` | The store name fitted to its container. Set `--chars`        |
| `type-display`  | One per page: the main statement, in monospace               |
| `type-title`    | Section titles                                               |
| `type-heading`  | Product and group names                                      |
| `type-note`     | Short passages in monospace capitals, about 40 words at most |
| (none)          | Body, 16px                                                   |

These are for the storefront. Admin titles use `PageHeader`.

## Layout

- Page width: `max-w-page` (1600px). Reading width: `max-w-prose` (608px).
- `page-gutter` sets the side margin, 16 to 40px, and respects phone notches.
- 6 columns on phones, 12 from `md`. Compositions are left-aligned, with photographs of unequal size and offset.
- Breakpoints are Tailwind's: `sm` 640, `md` 768, `lg` 1024, `xl` 1280.
- Spacing is Tailwind's 4px scale.

## Borders and shadows

Hairline borders in `border`; form controls use the darker `input` so their edges stay visible. Shadows belong only to things that float: dialogs, menus and sheets.

## Motion

First-load motion is CSS, so it needs no JavaScript: the halves of the wordmark line up, the headline comes into focus and the hero photograph settles. Everything tied to scrolling is GSAP, run by `MotionScope`, which wraps a page and reads attributes from the Server Components inside it.

| Attribute             | Effect                                           |
| --------------------- | ------------------------------------------------ |
| `data-motion="title"` | Letters come into focus, left to right           |
| `data-motion="wipe"`  | A photograph opens from the top                  |
| `data-motion="words"` | A paragraph darkens word by word while scrolling |
| `data-parallax`       | Moves inside its frame. Use `<Photo parallax>`   |
| `data-drift="-9"`     | Slides sideways by that percentage               |
| `data-shear="5"`      | Slides sideways as the page leaves the top       |

- Only elements still below the screen get an entrance, so nothing visible blinks out.
- A product photograph travels from the grid to its page with React's `ViewTransition`.
- The wordmark on the homepage wears `ink-worn`: brush strokes from `public/images/brand/brush-mask.webp`, drawn for six letters. Redraw the mask if the name changes.
- The campaign piece on the homepage has a loupe (`home/loupe.jsx`, mouse only).
- Easing is `ease-settle`. Scrolling itself is native; nothing takes over the wheel or the trackpad.
- With reduced motion, or no JavaScript, everything is simply in place.
- Use GSAP for new work. The `motion` package from Phase 1 is installed but unused, so it adds nothing to the pages.

## Admin

Neutral, dense, 8px corners, sentence case. Build pages from `src/components/admin`: `PageHeader`, `LinkTabs`, `Filters` (kept in the address), `Panel`, `Figure`, `StatusBadge`, `Pager`, and `ActionDialog` for anything that changes data. Wording and colour of every status is in `src/config/admin-labels.js`.

Charts compare this period (`chart-current`, blue) with the one before (`chart-previous`, grey) on one axis from zero, with a pointer and keyboard readout and a table.

## Accessibility floor

Visible focus everywhere, 44px touch targets for storefront controls, text contrast of at least 4.5:1, labels on every field, errors beside the field they describe.
