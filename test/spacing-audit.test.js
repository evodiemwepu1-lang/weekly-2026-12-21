import test from "node:test";
import assert from "node:assert/strict";
import { analyzeSections, formatReport } from "../src/spacing-audit.js";

test("flags oversized top and bottom section padding on desktop", () => {
  const report = analyzeSections(
    [
      {
        id: "hero",
        label: "Hero",
        top: 0,
        bottom: 500,
        contentTop: 140,
        contentBottom: 360,
        hasBackground: true,
      },
      {
        id: "features",
        label: "Features",
        top: 500,
        bottom: 1000,
        contentTop: 630, // 130px top blank
        contentBottom: 880, // 120px bottom blank
        hasBackground: false,
      },
    ],
    { viewportWidth: 1280, desktopThresholdPx: 80 }
  );

  assert.equal(report.mode, "desktop");
  assert.equal(report.sectionCount, 2);
  assert.equal(report.totalPageHeightPx, 1000);
  // Hero is ignored because hasBackground = true; Features has 2 flagged bands (130 + 120 = 250)
  assert.equal(report.flaggedBandCount, 2);
  assert.equal(report.flaggedWhitespacePx, 250);
  assert.equal(report.whitespaceSharePct, 25);
});

test("uses tighter mobile threshold on narrow viewports", () => {
  const sections = [
    {
      id: "about",
      label: "About",
      top: 0,
      bottom: 400,
      contentTop: 64, // 64px: passes desktop (80), fails mobile (56)
      contentBottom: 340, // 60px: passes desktop (80), fails mobile (56)
      hasBackground: false,
    },
  ];

  const desktop = analyzeSections(sections, { viewportWidth: 1280 });
  const mobile = analyzeSections(sections, { viewportWidth: 390 });

  assert.equal(desktop.flaggedBandCount, 0);
  assert.equal(mobile.mode, "mobile");
  assert.equal(mobile.flaggedBandCount, 2);
  assert.equal(mobile.flaggedWhitespacePx, 124);
});

test("flags stacked padding across two adjacent sections", () => {
  const report = analyzeSections(
    [
      {
        id: "s1",
        label: "Intro",
        top: 0,
        bottom: 300,
        contentTop: 40,
        contentBottom: 230, // 70px bottom padding (under 80px alone)
        hasBackground: false,
      },
      {
        id: "s2",
        label: "Reviews",
        top: 300,
        bottom: 600,
        contentTop: 370, // 70px top padding (under 80px alone, 140px combined >= 120px)
        contentBottom: 560,
        hasBackground: false,
      },
    ],
    { viewportWidth: 1280, desktopThresholdPx: 80 }
  );

  assert.equal(report.findings.length, 1);
  assert.equal(report.findings[0].kind, "stacked-padding");
  assert.equal(report.findings[0].height, 140);
});

test("flags empty gaps between sections", () => {
  const report = analyzeSections(
    [
      {
        id: "s1",
        label: "Banner",
        top: 0,
        bottom: 300,
        contentTop: 30,
        contentBottom: 270,
        hasBackground: false,
      },
      {
        id: "s2",
        label: "Catalog",
        top: 410, // 110px empty gap between s1 and s2
        bottom: 700,
        contentTop: 440,
        contentBottom: 670,
        hasBackground: false,
      },
    ],
    { viewportWidth: 1280, desktopThresholdPx: 80 }
  );

  assert.equal(report.flaggedBandCount, 1);
  assert.equal(report.findings[0].kind, "between-sections");
  assert.equal(report.findings[0].height, 110);
});

test("returns clean report when spacing is already tight", () => {
  const report = analyzeSections(
    [
      {
        id: "s1",
        label: "Intro",
        top: 0,
        bottom: 240,
        contentTop: 36,
        contentBottom: 204,
        hasBackground: false,
      },
      {
        id: "s2",
        label: "Footer",
        top: 240,
        bottom: 360,
        contentTop: 264,
        contentBottom: 336,
        hasBackground: false,
      },
    ],
    { viewportWidth: 1280 }
  );

  assert.equal(report.flaggedBandCount, 0);
  assert.equal(report.flaggedWhitespacePx, 0);
  const text = formatReport(report);
  assert.match(text, /No oversized vertical gaps found/);
});
