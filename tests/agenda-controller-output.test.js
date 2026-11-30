import test from "node:test";
import assert from "node:assert/strict";

import { createAgendaControllerOutput } from "../app/routes/agenda/agendaControllerOutput.ts";
import {
  createAgendaLayoutState,
  createAgendaModalProps,
} from "../app/routes/agenda/useAgendaViewAssembly.ts";

test("createAgendaControllerOutput builds view model with derived showVerticalNav", () => {
  const sharedNavProps = { activeTab: "calendar" };
  const desktopWorkspaceProps = { id: "desktop" };
  const mobileWorkspaceProps = { id: "mobile" };
  const routinesModalProps = { variant: "modal" };
  const metasModalProps = { variant: "modal" };

  const output = createAgendaControllerOutput({
    layoutClasses: "layout layout-desktop",
    isVerticalLayout: true,
    autoHideBar: true,
    sharedNavProps,
    isMobile: false,
    desktopWorkspaceProps,
    mobileWorkspaceProps,
    celebrationTrigger: 3,
    celebrationLabel: "Dia concluído!",
    showRoutinesModal: true,
    routinesModalProps,
    showMetasModal: true,
    metasModalProps,
  });

  assert.equal(output.showVerticalNav, true);
  assert.equal(output.autoHideBar, true);
  assert.equal(output.layoutClasses, "layout layout-desktop");
  assert.equal(output.isMobile, false);
  assert.equal(output.sharedNavProps, sharedNavProps);
  assert.equal(output.desktopWorkspaceProps, desktopWorkspaceProps);
  assert.equal(output.mobileWorkspaceProps, mobileWorkspaceProps);
  assert.equal(output.celebrationTrigger, 3);
  assert.equal(output.celebrationLabel, "Dia concluído!");
  assert.equal(output.showRoutinesModal, true);
  assert.equal(output.routinesModalProps, routinesModalProps);
  assert.equal(output.showMetasModal, true);
  assert.equal(output.metasModalProps, metasModalProps);
});

test("createAgendaControllerOutput disables vertical nav when layout is not vertical", () => {
  const output = createAgendaControllerOutput({
    layoutClasses: "layout",
    isVerticalLayout: false,
    autoHideBar: false,
    sharedNavProps: {},
    isMobile: true,
    desktopWorkspaceProps: {},
    mobileWorkspaceProps: {},
    celebrationTrigger: 0,
    celebrationLabel: null,
    showRoutinesModal: false,
    routinesModalProps: {},
    showMetasModal: false,
    metasModalProps: {},
  });

  assert.equal(output.showVerticalNav, false);
  assert.equal(output.autoHideBar, false);
});

test("createAgendaLayoutState derives surface visibility and layout classes", () => {
  const mobileNotes = createAgendaLayoutState({
    activeTab: "calendar",
    primaryView: "notes",
    barOrientation: "horizontal",
    isMobile: true,
  });
  assert.equal(mobileNotes.isPagesMode, false);
  assert.equal(mobileNotes.isVerticalLayout, false);
  assert.equal(mobileNotes.showMobileAgendaShell, true);
  assert.equal(mobileNotes.showResizeDividers, false);
  assert.equal(mobileNotes.layoutClasses, "layout layout-mobile");

  const desktopNotes = createAgendaLayoutState({
    activeTab: "calendar",
    primaryView: "notes",
    barOrientation: "vertical",
    isMobile: false,
  });
  assert.equal(desktopNotes.isVerticalLayout, true);
  assert.equal(desktopNotes.showMobileAgendaShell, false);
  assert.equal(desktopNotes.showResizeDividers, true);
  assert.equal(
    desktopNotes.layoutClasses,
    "layout layout-vertical layout-desktop",
  );
});

test("createAgendaModalProps maps handlers and chooses variant by platform", () => {
  let closedRoutines = 0;
  let closedMetas = 0;
  const onToggleMetaActive = () => "toggle-meta";

  const desktop = createAgendaModalProps({
    isMobile: false,
    routines: [{ id: "r1" }],
    onAddRoutine: () => "add-routine",
    onRemoveRoutine: () => "remove-routine",
    onUpdateRoutine: () => "update-routine",
    onCloseRoutines: () => {
      closedRoutines += 1;
    },
    metas: [{ id: "m1", active: true }],
    onAddMeta: () => "add-meta",
    onRemoveMeta: () => "remove-meta",
    onUpdateMeta: () => "update-meta",
    onToggleMetaActive,
    onReorderMeta: () => "reorder-meta",
    onCloseMetas: () => {
      closedMetas += 1;
    },
  });

  assert.equal(desktop.routinesModalProps.variant, "modal");
  assert.deepEqual(desktop.routinesModalProps.routines, [{ id: "r1" }]);
  desktop.routinesModalProps.onClose();
  assert.equal(closedRoutines, 1);

  assert.equal(desktop.metasModalProps.variant, "modal");
  assert.deepEqual(desktop.metasModalProps.metas, [{ id: "m1", active: true }]);
  assert.equal(desktop.metasModalProps.onToggleActive, onToggleMetaActive);
  desktop.metasModalProps.onClose();
  assert.equal(closedMetas, 1);

  const mobile = createAgendaModalProps({
    isMobile: true,
    routines: [],
    onAddRoutine: () => undefined,
    onRemoveRoutine: () => undefined,
    onUpdateRoutine: () => undefined,
    onCloseRoutines: () => undefined,
    metas: [],
    onAddMeta: () => undefined,
    onRemoveMeta: () => undefined,
    onUpdateMeta: () => undefined,
    onToggleMetaActive: () => undefined,
    onReorderMeta: () => undefined,
    onCloseMetas: () => undefined,
  });

  assert.equal(mobile.routinesModalProps.variant, "screen");
  assert.equal(mobile.metasModalProps.variant, "screen");
});
