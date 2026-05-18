# FMS Brand Assets

Canonical list of brand assets and where/how to use them. **Read this before
building any page that has branding space** (header, nav, auth screens,
splash/loading states, empty states).

---

## Typography

Two Google fonts, both loaded via `next/font/google` in `app/layout.tsx`:

- **`DM Sans`** — body / UI / forms. Exposed as CSS var `--font-dm-sans`,
  consumed via Tailwind `font-sans`.
- **`Bricolage Grotesque`** — display / headings / brand wordmark. Exposed as
  CSS var `--font-bricolage-grotesque`, consumed via Tailwind `font-heading`.

`font-sans` is the default everywhere via the `html { font-family }` rule.
Use `font-heading` explicitly on h1/h2 and brand text. `CardTitle` already
applies `font-heading`.

## Color palette

Sourced from the live landing page (futuremakerstudio.ai). Defined as CSS
variables in `app/globals.css` under `:root`, exposed to Tailwind via
`@theme inline` as `--color-brand-*`.

| Token                   | Hex       | Tailwind class             | Use                             |
| ----------------------- | --------- | -------------------------- | ------------------------------- |
| `--brand-teal`          | `#0098B3` | `bg-brand-teal`            | wordmark cycle                  |
| `--brand-green`         | `#22A882` | `bg-brand-green`           | wordmark cycle / success accent |
| `--brand-blue`          | `#4A8FD9` | `bg-brand-blue`            | decorative blue (wordmark, badges on white) |
| `--brand-blue-strong`   | `#2D6BB8` | `bg-brand-blue-strong`     | **primary CTA** (aliased to `--primary`); 5.38:1 on white |
| `--brand-purple`        | `#8B6AD9` | `bg-brand-purple`          | decorative purple (wordmark, badges on white) |
| `--brand-purple-strong` | `#7553BF` | `bg-brand-purple-strong`   | **accent** (aliased to `--accent`); 5.61:1 on white |
| `--brand-pink`          | `#CC5A96` | `bg-brand-pink`            | wordmark cycle                  |
| `--brand-red`           | `#D94A6B` | `bg-brand-red`             | wordmark cycle (not error — `--destructive` stays the error color) |
| `--brand-orange`        | `#D9922E` | `bg-brand-orange`          | wordmark cycle                  |

**Why two blue / purple shades?** The canonical brand-blue and brand-purple
match the live landing page exactly, but white text on either fails WCAG AA
(blue: 3.38:1, purple: 4.04:1) on normal-size text. Wherever a brand color
sits behind white text — `--primary` (default Button, Chatty user bubbles,
the `link` Button variant) and `--accent` (DropdownMenu focus surface) —
we use the `*-strong` darker companion (5+:1). The canonical hues stay reserved for decorative use where
contrast is not the constraint (animated wordmark letter cycle, badges on
white backgrounds).

**Semantic-token assignments (G7a):**

- `--primary` → `--brand-blue-strong`, `--primary-foreground` white
- `--accent` → `--brand-purple-strong`, `--accent-foreground` white
- `--ring` → `--brand-blue-strong`
- Slate stays for `--muted`, `--border`, `--secondary` (neutral chrome)
- `--destructive` unchanged (error red is distinct from `--brand-red`)

Apply brand colors via the semantic tokens (`bg-primary`, `text-accent`)
where the use case is "the CTA / the accent", not the literal color. Use
the canonical `bg-brand-*` classes only when you specifically need that
hue on a non-text-bearing surface (e.g., the animated wordmark letter
cycle); use `bg-brand-*-strong` if you need the brand hue behind white text.

---

## Wordmark — "I am a Future Maker"

The animated wordmark from the live landing page, reproduced as
`<FutureMakerWordmark />` (`components/brand/FutureMakerWordmark.tsx`).

- **Phrase:** `I am a Future Maker` (single static phrase — the animation
  is per-letter color cycling, not rotating identities).
- **Animation:** each non-space letter cycles its `color` through the seven
  brand hues (teal → green → blue → purple → pink → red → orange) over 7s
  on an infinite loop. Per-letter `animation-delay` is staggered by 60ms,
  producing a wave that travels across the phrase.
- **Reduced motion:** `@media (prefers-reduced-motion: reduce)` swaps the
  animation for a static `--brand-blue-strong` fill. Tested in Playwright.
- **Accessibility:** the container is `role="img"` with `aria-label="I am
  a Future Maker"`; per-letter spans are `aria-hidden="true"`. Screen
  readers announce the phrase once, not letter-by-letter.
- **Typography:** `font-heading` (Bricolage Grotesque), bold. Default size
  is responsive (`text-2xl sm:text-3xl md:text-4xl`); pass a `className`
  to override.

**Where used today:**

- `app/signup/page.tsx` — below the rocket logo
- `app/login/page.tsx` — below the rocket logo

Onboarding deliberately omits the wordmark: it's a different surface
(post-auth, kid-account-setup), and the rocket logo carries the brand
anchor there.

Protected app shell headers deliberately use the static "Future Maker Studio"
wordmark instead of `<FutureMakerWordmark />`. The header appears on every
protected page, so the animated wordmark would add persistent motion to a
work-focused navigation surface.

```tsx
import { FutureMakerWordmark } from "@/components/brand/FutureMakerWordmark";

<FutureMakerWordmark />
```

---

## Logo — rocket

- **File:** `public/LOGO_ANIMATED_ROCKET.svg`
- **Intrinsic size:** 1024×1024. A base64-encoded raster PNG provides the
  rocket body; the flame is drawn with SVG vector paths on top, animated with
  SMIL (`<animateTransform>`, `<animate>`). The animation plays automatically
  whenever the SVG is rendered — no extra wiring needed.
- **File size:** ~210 KB. Acceptable for MVP; revisit if it ends up in the
  critical render path on every page.
- **Render width:**
  - Auth pages (signup, onboarding, login) use the shared entry frame: **96 px**
    on compact mobile, **160 px** from the small breakpoint, and **192 px** on
    large desktop. The logo stays centered on narrow screens and aligns with
    the supporting brand copy in the desktop split layout.
  - App shell header (post-D3) — **40 px**, left-aligned in a brand-tinted
    44px container, paired with the static `font-heading` wordmark.
- **Alt text:** use `"Future Maker Studio"` when the logo stands alone as the
  brand label. Use `alt=""` when it is paired with adjacent visible wordmark
  text, such as the app shell header, to avoid duplicate screen-reader output.

Render with `next/image` so Next can serve optimized sizes for the embedded
raster. Pass `priority` on auth / splash screens where the logo is above the
fold.

```tsx
import Image from "next/image";

<Image
  src="/LOGO_ANIMATED_ROCKET.svg"
  alt="Future Maker Studio"
  width={96}
  height={96}
  priority
/>
```

## Where the logo is used today

- `app/signup/page.tsx` — above the card
- `app/onboarding/page.tsx` — above the placeholder copy
- `components/AppShellHeader.tsx` (used by `app/(app)/layout.tsx`) — header,
  40 px, paired with the wordmark

Add to this list when the logo lands in new surfaces so the next change can
find every instance.

## Toasts

`components/ui/sonner.tsx` owns the Sonner theme. Rich-color variants use
brand-strong colors for success/info text and borders on light mixed
backgrounds, while destructive keeps the semantic error token. Do not put
normal-size white text on canonical brand hues in toast surfaces; use
`--brand-blue-strong` / `--brand-purple-strong` or an existing semantic token
when text contrast matters.

## Future work (not blocking MVP)

- Export an optimized, smaller variant (ideally a real vector SVG for the
  rocket body too, replacing the embedded PNG).
- Ship a dedicated favicon / app icon set.
