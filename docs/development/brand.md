# FMS Brand Assets

Canonical list of brand assets and where/how to use them. **Read this before
building any page that has branding space** (header, nav, auth screens,
splash/loading states, empty states).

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
  - Auth pages (signup, onboarding, login) — **192 px**, centered above the
    card. Logo is the visual anchor on every entry screen.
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
- `components/AppShellHeader.tsx` (used by `app/(app)/layout.tsx`) — header,
  40 px, paired with the wordmark

Add to this list when the logo lands in new surfaces so the next change can
find every instance.

## Future work (not blocking MVP)

- Export an optimized, smaller variant (ideally a real vector SVG for the
  rocket body too, replacing the embedded PNG).
- Ship a dedicated favicon / app icon set.
