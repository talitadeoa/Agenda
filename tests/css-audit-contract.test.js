import test from "node:test";
import assert from "node:assert/strict";

import {
  findDisallowedMobileOpenSelectors,
  findSurfaceScopeLeaks,
} from "../scripts/css-audit.mjs";

test("findSurfaceScopeLeaks flags dark glass selectors that miss data-surface scope", () => {
  const leakingCss = `
  :is([data-theme="dark"], [data-theme="midnight"]) :is(.calendar-day-cell.selected:not(.today)) {
    color: red;
  }
  `;
  const scopedCss = `
  [data-surface="glass"]:is([data-theme="dark"], [data-theme="midnight"]) :is(.calendar-day-cell.selected:not(.today)) {
    color: red;
  }
  `;

  const leaks = findSurfaceScopeLeaks(leakingCss, "app/styles/glass.css");
  const noLeaks = findSurfaceScopeLeaks(scopedCss, "app/styles/glass.css");

  assert.equal(leaks.length, 1);
  assert.equal(leaks[0].file, "app/styles/glass.css");
  assert.equal(noLeaks.length, 0);
});

test("findDisallowedMobileOpenSelectors flags .open usage on primary mobile surfaces", () => {
  const css = `
  :is(.mobile-menu-overlay, .mobile-fab-overlay, .pages-mobile-sheet-overlay).open { opacity: 1; }
  .mobile-menu-drawer.open { transform: translateX(0); }
  .mobile-backlog-sheet.open { transform: translateY(0); }
  .mobile-fab-overlay.open { opacity: 1; }
  .mobile-fab.open .mobile-fab-main { transform: rotate(45deg); }
  `;

  const violations = findDisallowedMobileOpenSelectors(css, "app/styles/mobile.css");
  const selectors = violations.map((item) => item.selector);

  assert.equal(selectors.includes(".mobile-menu-drawer.open"), true);
  assert.equal(selectors.includes(".mobile-backlog-sheet.open"), true);
  assert.equal(
    selectors.includes(":is(.mobile-menu-overlay, .mobile-fab-overlay, .pages-mobile-sheet-overlay).open"),
    true,
  );
  assert.equal(selectors.includes(".mobile-fab-overlay.open"), false);
  assert.equal(selectors.includes(".mobile-fab.open .mobile-fab-main"), false);
});
