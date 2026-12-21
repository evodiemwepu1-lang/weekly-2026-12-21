/**
 * Section Spacing & Whitespace Audit
 * Measures vertical section padding, dead space inside sections, and gaps between sections
 * on Squarespace 7.1, Shopify OS 2.0, or any custom section layout.
 * Zero dependencies. Works in the browser and in Node (for unit tests).
 */

export const DEFAULT_OPTIONS = {
  // Auto-detects Squarespace 7.1, Shopify OS 2.0, or semantic <section> elements
  sectionSelector:
    "#page .page-section, #footer-sections .page-section, .shopify-section, main > section, [data-spacing-section]",
  // Inner content wrapper selector used to find actual content bounds
  contentSelector:
    ".content-wrapper, .page-width, .section-content, [data-spacing-content]",
  // Minimum blank vertical band (px) to flag as oversized
  desktopThresholdPx: 80,
  mobileThresholdPx: 56,
  mobileBreakpointPx: 767,
  // Ignore hero banners with background media when flagging internal dead space
  ignoreBackgroundHeroes: true,
};

/**
 * Pure calculation helper: given measured section boxes, compute blank vertical bands
 * and overall whitespace stats.
 *
 * Each item in `sections` has:
 * - id: string
 * - label: string
 * - top: number (px from document top)
 * - bottom: number (px from document top)
 * - contentTop: number (px from document top, actual visible content start)
 * - contentBottom: number (px from document top, actual visible content end)
 * - hasBackground: boolean
 */
export function analyzeSections(sections, options = {}) {
  const cfg = { ...DEFAULT_OPTIONS, ...options };
  const viewportWidth =
    typeof options.viewportWidth === "number" ? options.viewportWidth : 1280;
  const isMobile = viewportWidth <= cfg.mobileBreakpointPx;
  const threshold = isMobile ? cfg.mobileThresholdPx : cfg.desktopThresholdPx;

  const sorted = [...sections].sort((a, b) => a.top - b.top);
  const findings = [];
  let totalPageHeight = 0;
  let totalFlaggedWhitespace = 0;

  for (let i = 0; i < sorted.length; i++) {
    const sec = sorted[i];
    const height = Math.max(0, Math.round(sec.bottom - sec.top));
    if (sec.bottom > totalPageHeight) totalPageHeight = Math.round(sec.bottom);

    const skipInternal = cfg.ignoreBackgroundHeroes && sec.hasBackground;

    if (!skipInternal) {
      const topGap = Math.max(0, Math.round(sec.contentTop - sec.top));
      const bottomGap = Math.max(0, Math.round(sec.bottom - sec.contentBottom));

      if (topGap >= threshold) {
        totalFlaggedWhitespace += topGap;
        findings.push({
          kind: "section-top",
          sectionIndex: i,
          sectionId: sec.id,
          label: sec.label,
          top: Math.round(sec.top),
          height: topGap,
          excessPx: topGap - threshold,
          severity: topGap >= threshold * 1.75 ? "high" : "medium",
          hint: "Reduce section top padding or remove min-height on this section.",
        });
      }

      if (bottomGap >= threshold) {
        totalFlaggedWhitespace += bottomGap;
        findings.push({
          kind: "section-bottom",
          sectionIndex: i,
          sectionId: sec.id,
          label: sec.label,
          top: Math.round(sec.contentBottom),
          height: bottomGap,
          excessPx: bottomGap - threshold,
          severity: bottomGap >= threshold * 1.75 ? "high" : "medium",
          hint: "Reduce section bottom padding or trim empty trailing grid rows.",
        });
      }
    }

    // Check combined dead band across a section boundary (prev bottom + gap + next top)
    if (i > 0) {
      const prev = sorted[i - 1];
      const interGap = Math.max(0, Math.round(sec.top - prev.bottom));
      const combinedBoundaryGap =
        !prev.hasBackground && !sec.hasBackground
          ? Math.max(0, Math.round(sec.contentTop - prev.contentBottom))
          : interGap;

      if (interGap >= threshold) {
        totalFlaggedWhitespace += interGap;
        findings.push({
          kind: "between-sections",
          sectionIndex: i,
          sectionId: `${prev.id}->${sec.id}`,
          label: `Between "${prev.label}" and "${sec.label}"`,
          top: Math.round(prev.bottom),
          height: interGap,
          excessPx: interGap - threshold,
          severity: interGap >= threshold * 1.75 ? "high" : "medium",
          hint: "Collapse outer margins between adjacent sections.",
        });
      } else if (
        combinedBoundaryGap >= threshold * 1.5 &&
        !prev.hasBackground &&
        !sec.hasBackground
      ) {
        // Note stacked padding across two neighbouring sections without double-counting totalFlaggedWhitespace
        findings.push({
          kind: "stacked-padding",
          sectionIndex: i,
          sectionId: `${prev.id}->${sec.id}`,
          label: `Stacked padding: "${prev.label}" + "${sec.label}"`,
          top: Math.round(prev.contentBottom),
          height: combinedBoundaryGap,
          excessPx: Math.round(combinedBoundaryGap - threshold * 1.5),
          severity: combinedBoundaryGap >= threshold * 2.25 ? "high" : "medium",
          hint: "Adjacent sections both carry large padding; tighten shared vertical padding.",
        });
      }
    }
  }

  const whitespaceSharePct =
    totalPageHeight > 0
      ? Number(((totalFlaggedWhitespace / totalPageHeight) * 100).toFixed(1))
      : 0;

  return {
    viewportWidth,
    mode: isMobile ? "mobile" : "desktop",
    thresholdPx: threshold,
    sectionCount: sorted.length,
    totalPageHeightPx: totalPageHeight,
    flaggedBandCount: findings.length,
    flaggedWhitespacePx: totalFlaggedWhitespace,
    whitespaceSharePct,
    findings,
  };
}

/**
 * Find the tight vertical bounding box of visible child elements inside a section.
 */
function measureContentBounds(sectionEl, scrollY, contentSelector) {
  const secRect = sectionEl.getBoundingClientRect();
  const wrapper = contentSelector ? sectionEl.querySelector(contentSelector) : null;
  const scope = wrapper || sectionEl;

  const children = Array.from(scope.querySelectorAll("*")).filter((el) => {
    const style = window.getComputedStyle(el);
    if (
      style.display === "none" ||
      style.visibility === "hidden" ||
      parseFloat(style.opacity) === 0
    ) {
      return false;
    }
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) return false;
    // Prefer leaf-ish content elements: text, images, buttons, inputs, svgs
    const hasDirectText = Array.from(el.childNodes).some(
      (n) => n.nodeType === 3 && n.textContent.trim().length > 0
    );
    const tag = el.tagName;
    return (
      hasDirectText ||
      tag === "IMG" ||
      tag === "VIDEO" ||
      tag === "SVG" ||
      tag === "BUTTON" ||
      tag === "INPUT" ||
      tag === "IFRAME"
    );
  });

  if (children.length === 0) {
    return {
      contentTop: secRect.top + scrollY,
      contentBottom: secRect.bottom + scrollY,
    };
  }

  let minTop = Infinity;
  let maxBottom = -Infinity;
  for (const el of children) {
    const r = el.getBoundingClientRect();
    if (r.top < minTop) minTop = r.top;
    if (r.bottom > maxBottom) maxBottom = r.bottom;
  }

  return {
    contentTop: Math.max(secRect.top, minTop) + scrollY,
    contentBottom: Math.min(secRect.bottom, maxBottom) + scrollY,
  };
}

/**
 * Run a live spacing audit in the browser DOM.
 */
export function auditPage(options = {}) {
  if (typeof document === "undefined" || typeof window === "undefined") {
    throw new Error("auditPage() requires a browser environment.");
  }
  const cfg = { ...DEFAULT_OPTIONS, ...options };
  const root = options.root || document;
  const scrollY = window.scrollY || 0;
  const nodes = Array.from(root.querySelectorAll(cfg.sectionSelector));

  const sections = nodes
    .map((el, idx) => {
      const rect = el.getBoundingClientRect();
      if (rect.height === 0 || rect.width === 0) return null;
      const heading = el.querySelector("h1, h2, h3, [data-section-label]");
      const label =
        el.getAttribute("data-section-label") ||
        (heading ? heading.textContent.trim().slice(0, 42) : `Section ${idx + 1}`);
      const id = el.id || `section-${idx + 1}`;
      const hasBackground =
        el.classList.contains("has-background") ||
        el.hasAttribute("data-hero-banner") ||
        Boolean(el.querySelector(".section-background img, .banner__media img"));

      const bounds = measureContentBounds(el, scrollY, cfg.contentSelector);
      return {
        id,
        label,
        top: rect.top + scrollY,
        bottom: rect.bottom + scrollY,
        contentTop: bounds.contentTop,
        contentBottom: bounds.contentBottom,
        hasBackground,
      };
    })
    .filter(Boolean);

  return analyzeSections(sections, {
    ...cfg,
    viewportWidth:
      typeof options.viewportWidth === "number"
        ? options.viewportWidth
        : window.innerWidth,
  });
}

const OVERLAY_ID = "sk-spacing-audit-overlay";

export function clearOverlay() {
  if (typeof document === "undefined") return;
  const existing = document.getElementById(OVERLAY_ID);
  if (existing) existing.remove();
}

/**
 * Draw non-intrusive red/amber measurement bands over each flagged whitespace region.
 */
export function renderOverlay(report, container = null) {
  if (typeof document === "undefined") return;
  clearOverlay();

  const host = container || document.body;
  const offsetTop = container
    ? container.getBoundingClientRect().top + (window.scrollY || 0)
    : 0;

  const layer = document.createElement("div");
  layer.id = OVERLAY_ID;
  layer.style.cssText =
    "position:absolute;inset:0;pointer-events:none;z-index:99999;";

  for (const f of report.findings) {
    if (f.kind === "stacked-padding") continue; // avoid overlapping band clutter
    const band = document.createElement("div");
    const color = f.severity === "high" ? "220, 38, 38" : "217, 119, 6";
    band.style.cssText = [
      "position:absolute",
      "left:0",
      "right:0",
      `top:${Math.max(0, f.top - offsetTop)}px`,
      `height:${f.height}px`,
      `background:rgba(${color}, 0.16)`,
      `border-top:1px dashed rgba(${color}, 0.85)`,
      `border-bottom:1px dashed rgba(${color}, 0.85)`,
      "display:flex",
      "align-items:center",
      "justify-content:center",
      "font:600 12px/1.2 -apple-system,BlinkMacSystemFont,Segoe UI,Roboto,sans-serif",
      `color:rgb(${color})`,
    ].join(";");

    const pill = document.createElement("span");
    pill.textContent = `${f.height}px blank (${f.kind.replace("-", " ")})`;
    pill.style.cssText =
      "background:#fff;padding:3px 8px;border-radius:999px;box-shadow:0 1px 3px rgba(0,0,0,0.12);";
    band.appendChild(pill);
    layer.appendChild(band);
  }

  host.appendChild(layer);
}

/**
 * Plain-language text summary of an audit report (handy for DevTools console or QA notes).
 */
export function formatReport(report) {
  const lines = [
    `Spacing Audit (${report.mode}, ${report.viewportWidth}px viewport, threshold >= ${report.thresholdPx}px)`,
    `Sections scanned: ${report.sectionCount}`,
    `Total page height: ${report.totalPageHeightPx}px`,
    `Flagged blank bands: ${report.flaggedBandCount} (${report.flaggedWhitespacePx}px total, ${report.whitespaceSharePct}% of page)`,
  ];

  if (report.findings.length === 0) {
    lines.push("No oversized vertical gaps found.");
  } else {
    lines.push("");
    for (const f of report.findings) {
      lines.push(
        `- [${f.severity.toUpperCase()}] ${f.label}: ${f.height}px (${f.kind}) — ${f.hint}`
      );
    }
  }
  return lines.join("\n");
}

if (typeof window !== "undefined") {
  window.SpacingKit = {
    DEFAULT_OPTIONS,
    analyzeSections,
    auditPage,
    renderOverlay,
    clearOverlay,
    formatReport,
  };
}
