# Section Spacing Kit

Spot oversized vertical gaps on Squarespace 7.1 and Shopify pages, and fix them with clean responsive CSS.

## Why I built it

Stacked sections on Squarespace 7.1 (Fluid Engine) and Shopify OS 2.0 themes often leave tall blank bands between blocks of content. Default `min-height` rules, large `vmax` padding, and back-to-back section margins force visitors to scroll past empty space before they reach the next heading or button—especially on mobile.

This kit pairs a small browser spacing auditor with ready-to-use CSS presets so you can measure the problem, fix it site-wide, and verify the result without touching theme layouts one section at a time.

## What's inside

- **Live spacing auditor (`src/spacing-audit.js`)** — scans page sections, measures unused vertical space above and below content, flags stacked padding between neighbours, and draws a toggleable pixel overlay right on the page. Zero dependencies.
- **Squarespace 7.1 preset (`squarespace/spacing-reset.css`)** — removes forced tall `min-height` on standard content sections, sets consistent desktop and mobile padding with CSS custom properties, keeps full-bleed background heroes intact, and supports a `.sk-keep-spacing` opt-out class.
- **Shopify OS 2.0 preset (`shopify/`)** — normalises section padding in Dawn-based themes and trims double padding when two plain sections stack together.
- **Interactive before/after demo (`demo/index.html`)** — switch between bloated default spacing and the Spacing Kit on desktop or mobile, with live height and whitespace metrics.

## Try the demo

Open `demo/index.html` in a browser. Toggle **Before** / **After**, switch between **Desktop** and **Mobile (390px)**, and turn the **Audit Overlay** on or off to see every flagged blank band and the total height saved. The demo store (*Cedar & Clay*) is made up.

## Use on Squarespace 7.1

1. Open **Website > Pages > Website Tools > Custom CSS**.
2. Paste the contents of `squarespace/spacing-reset.css`.
3. Adjust the `:root` variables at the top (`--sk-section-pad-desktop`, `--sk-section-pad-mobile`, `--sk-hero-min-height`, `--sk-footer-pad-desktop`, `--sk-footer-pad-mobile`) to fit your design.
4. Add `sk-keep-spacing` to any section that needs its original height.

## Use on Shopify (OS 2.0)

1. Upload `shopify/assets/section-spacing-kit.css` to your theme's **Assets** folder.
2. Copy `shopify/snippets/section-spacing-kit.liquid` into **Snippets**.
3. In `layout/theme.liquid`, add `{% render 'section-spacing-kit' %}` inside `<head>`.
4. Optional overrides:

```liquid
{% render 'section-spacing-kit', desktop_pad: '40px', mobile_pad: '24px' %}
```

## Run the auditor on any live page

Load `src/spacing-audit.js` as a module (or paste it into DevTools), then run:

```js
const report = SpacingKit.auditPage();
SpacingKit.renderOverlay(report);
console.log(SpacingKit.formatReport(report));
```

Remove the overlay anytime with `SpacingKit.clearOverlay()`.

### Auditor options

| Option | Default | What it does |
| --- | --- | --- |
| `sectionSelector` | Squarespace 7.1, Shopify OS 2.0 & `main > section` | Which section elements to scan |
| `contentSelector` | `.content-wrapper, .page-width, ...` | Inner wrapper used to locate content bounds |
| `desktopThresholdPx` | `80` | Blank band height (px) flagged on desktop |
| `mobileThresholdPx` | `56` | Blank band height (px) flagged on mobile |
| `mobileBreakpointPx` | `767` | Viewport width (px) treated as mobile |
| `ignoreBackgroundHeroes` | `true` | Skip internal dead-space checks on full-bleed hero banners |

## Tests

```bash
npm test
```

Uses Node's built-in test runner (Node 18+), no installs needed.

## License

MIT
