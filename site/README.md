# Design System Wrapped 2026

Desktop-first Wrapped-inspired website, using the original backgrounds and 17 editable metrics from the supplied Figma file. The earlier prototype in the parent folder is untouched.

- Website preview: http://127.0.0.1:4175/
- Editable desktop design: https://www.figma.com/design/YD4O4eMKtufIHPG38J475i?node-id=421-1492
- Figma page: **Wrapped 2026 — Accessible Website**
- No mobile mockup is included. CSS reflow remains available for zoom and smaller browser windows.

Run `npm start` in this folder to serve the site. Run `npm test` for source and asset checks.

## Editable design

The Figma design contains live text, auto-layout sections, 17 metric-card instances, reusable card properties and 21 original image fills. The temporary capture was removed. The original artwork was not modified. The website uses Arial; Figma uses the metric-compatible Arimo substitute because its font service could not load Arial. This is a design companion, not an exact pixel-parity guarantee.

## Accessibility

- Semantic headings and landmarks, skip link, native chapter anchors and focus transfer.
- Live text for every metric; decorative images have empty alt text.
- Visible keyboard focus, readable contrast panels, optional motion off by default.
- System reduced-motion support, no autoplay sound or automatic chapter changes.
- Share success and failure messages announced through a status region.
- Print and forced-colors styles; story content works without JavaScript.

Browser QA found no horizontal overflow at 1440 px and no automated axe-core violations (40 rules passed). Image-backed contrast checks were reported as incomplete and still require manual review; this is not a claim of complete WCAG compliance or screen-reader certification. The Figma structural check found no child bounds overflowing their parent.

The Figma capture helper is retained for manual recapture. It is not used to render the site artwork.
