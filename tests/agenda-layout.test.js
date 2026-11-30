import test from "node:test";
import assert from "node:assert/strict";

import {
  buildAgendaLayoutClasses,
  buildBacklogSwipeResetKey,
  shouldShowMobileAgendaShell,
  shouldShowResizeDividers,
} from "../app/routes/agenda/layout.ts";

test("buildAgendaLayoutClasses includes mode/orientation/platform markers", () => {
  assert.equal(
    buildAgendaLayoutClasses({
      isPagesMode: false,
      isVerticalLayout: false,
      isMobile: false,
    }),
    "layout layout-desktop",
  );

  assert.equal(
    buildAgendaLayoutClasses({
      isPagesMode: true,
      isVerticalLayout: true,
      isMobile: true,
    }),
    "layout pages-mode layout-vertical layout-mobile",
  );
});

test("shouldShowMobileAgendaShell only for mobile calendar notes surface", () => {
  assert.equal(shouldShowMobileAgendaShell({ isMobile: false, activeTab: "calendar", primaryView: "notes" }), false);
  assert.equal(shouldShowMobileAgendaShell({ isMobile: true, activeTab: "pages", primaryView: "notes" }), false);
  assert.equal(shouldShowMobileAgendaShell({ isMobile: true, activeTab: "calendar", primaryView: "calendar" }), false);
  assert.equal(shouldShowMobileAgendaShell({ isMobile: true, activeTab: "calendar", primaryView: "notes" }), true);
});

test("shouldShowResizeDividers only for desktop calendar notes view", () => {
  assert.equal(shouldShowResizeDividers({ isMobile: true, activeTab: "calendar", primaryView: "notes" }), false);
  assert.equal(shouldShowResizeDividers({ isMobile: false, activeTab: "pages", primaryView: "notes" }), false);
  assert.equal(shouldShowResizeDividers({ isMobile: false, activeTab: "calendar", primaryView: "calendar" }), false);
  assert.equal(shouldShowResizeDividers({ isMobile: false, activeTab: "calendar", primaryView: "notes" }), true);
});

test("buildBacklogSwipeResetKey is deterministic", () => {
  assert.equal(buildBacklogSwipeResetKey("calendar", "notes", true), "calendar-notes-backlog-open");
  assert.equal(buildBacklogSwipeResetKey("pages", "calendar", false), "pages-calendar-backlog-closed");
});
