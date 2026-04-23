# FMS Brand Assets

Canonical list of brand assets and where/how to use them. **Read this before
building any page that has branding space** (header, nav, auth screens,
splash/loading states, empty states).

---

## Logo — rocket

- **File:** `public/LOGO_ANIMATED_ROCKET.svg`
- **Intrinsic size:** 1024×1024 (raster PNG embedded in an SVG wrapper — despite
  the filename, there is no SMIL/CSS animation today)
- **File size:** ~210 KB. Acceptable for MVP; revisit if it ends up in the
  critical render path on every page.
- **Render width:**
  - Auth pages (signup, login, onboarding) — **96 px**, centered above the card.
  - App shell header (post-D3) — **40 px**, left-aligned, paired with wordmark.
- **Alt text:** `"Future Maker Studio"` — the logo *is* the wordmark at
  display sizes, so no separate text label is needed.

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

Add to this list when the logo lands in new surfaces so the next change can
find every instance.

## Future work (not blocking MVP)

- Make the rocket actually animate (SMIL or CSS keyframes) — the filename
  implies this is the direction.
- Export an optimized, smaller variant (ideally a real vector SVG) to replace
  the embedded PNG.
- Ship a dedicated favicon / app icon set.
