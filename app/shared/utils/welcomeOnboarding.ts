import type { NoteBlock } from "@shared/types";
import { FIRST_VISIT_KEY } from "./firstVisit";

export type WelcomeDeviceType = "desktop" | "mobile";

export interface WelcomeDeviceState {
  firstSeenDate: string;
  firstSeenAt: string;
  insertedAt: string | null;
}

export type WelcomeOnboardingState = Partial<
  Record<WelcomeDeviceType, WelcomeDeviceState>
>;

const WELCOME_ONBOARDING_KEY = "Agenda_welcome_onboarding_v1";

function canUseStorage() {
  return (
    typeof window !== "undefined" && typeof localStorage !== "undefined"
  );
}

function migrateLegacyFirstVisitFlag(
  state: WelcomeOnboardingState,
  todayStr: string,
  nowIso: string,
): WelcomeOnboardingState {
  if (!canUseStorage()) return state;
  const hasLegacyVisited = localStorage.getItem(FIRST_VISIT_KEY) === "true";
  if (!hasLegacyVisited || state.desktop) return state;

  return {
    ...state,
    desktop: {
      firstSeenDate: todayStr,
      firstSeenAt: nowIso,
      insertedAt: nowIso,
    },
  };
}

export function loadLocalWelcomeOnboardingState(): WelcomeOnboardingState {
  if (!canUseStorage()) return {};

  try {
    const raw = localStorage.getItem(WELCOME_ONBOARDING_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as WelcomeOnboardingState;
    if (!parsed || typeof parsed !== "object") return {};
    return parsed;
  } catch {
    return {};
  }
}

function saveLocalWelcomeOnboardingState(
  state: WelcomeOnboardingState,
): void {
  if (!canUseStorage()) return;
  localStorage.setItem(WELCOME_ONBOARDING_KEY, JSON.stringify(state));
}

export function setLocalWelcomeDeviceState(
  deviceType: WelcomeDeviceType,
  state: WelcomeDeviceState,
): void {
  const current = loadLocalWelcomeOnboardingState();
  saveLocalWelcomeOnboardingState({
    ...current,
    [deviceType]: state,
  });
}

export function ensureLocalWelcomeDeviceState(
  deviceType: WelcomeDeviceType,
  todayStr: string,
  nowIso: string,
): WelcomeDeviceState {
  const current = migrateLegacyFirstVisitFlag(
    loadLocalWelcomeOnboardingState(),
    todayStr,
    nowIso,
  );

  if (current[deviceType]) {
    saveLocalWelcomeOnboardingState(current);
    return current[deviceType];
  }

  const created: WelcomeDeviceState = {
    firstSeenDate: todayStr,
    firstSeenAt: nowIso,
    insertedAt: null,
  };

  const next = {
    ...current,
    [deviceType]: created,
  };

  saveLocalWelcomeOnboardingState(next);
  return created;
}

export function markLocalWelcomeInserted(
  deviceType: WelcomeDeviceType,
  insertedAtIso: string,
): void {
  const datePart = insertedAtIso.slice(0, 10);
  const current = ensureLocalWelcomeDeviceState(
    deviceType,
    datePart,
    insertedAtIso,
  );
  const next: WelcomeOnboardingState = {
    ...loadLocalWelcomeOnboardingState(),
    [deviceType]: {
      ...current,
      insertedAt: insertedAtIso,
    },
  };
  saveLocalWelcomeOnboardingState(next);
}

export function shouldInsertWelcomeForDate(
  state: WelcomeDeviceState | undefined,
  dateStr: string,
): boolean {
  if (!state) return false;
  return state.firstSeenDate === dateStr && !state.insertedAt;
}

export function resolveWelcomeInsertionMode(
  deviceType: WelcomeDeviceType,
  state: WelcomeOnboardingState,
): "prepend" | "append" {
  const current = state[deviceType];
  if (!current) return "prepend";

  const otherDeviceType: WelcomeDeviceType =
    deviceType === "desktop" ? "mobile" : "desktop";
  const other = state[otherDeviceType];
  if (!other) return "prepend";

  return current.firstSeenAt <= other.firstSeenAt ? "prepend" : "append";
}

export function mergeWelcomeNotes(
  existingNotes: NoteBlock[],
  welcomeNotes: NoteBlock[],
  mode: "prepend" | "append",
): NoteBlock[] {
  return mode === "prepend"
    ? [...welcomeNotes, ...existingNotes]
    : [...existingNotes, ...welcomeNotes];
}
