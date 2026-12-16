import { useCallback, useEffect, useMemo, type ReactNode } from "react";
import { formatDateForURL } from "@shared/utils/dateUtils";
import { BacklogProvider } from "@features/backlog";
import { NotesProvider } from "@features/notes";
import { buildRoutineTemplatesForDate } from "@features/notes/domain/routineGeneration";
import {
  useDateNavigation,
  useLunarData,
  CalendarProvider,
} from "@features/calendar";
import { useRoutines, RoutinesProvider } from "@features/routines";
import { MetasProvider } from "@features/metas";
import { PagesProvider } from "@features/pages";
import { ProjectsProvider } from "@features/projects";
import { DayMoodProvider } from "@features/dayMood";
import { DataMaintenanceProvider, UiSettingsProvider } from "@features/settings";
import { MobileProvider, useMobileUI } from "@features/mobile";
import { CelebrationProvider } from "@features/celebration";
import { TagsProvider } from "@features/tags";
import { FeatureRuntimeProvider, useFeatureRuntime } from "./FeatureRuntime";
import {
  FEATURE_PROVIDER_DEPENDENCIES,
  FEATURE_PROVIDER_ORDER,
  areProviderDependenciesSatisfied,
} from "./composition";

interface FeatureProvidersProps {
  children: ReactNode;
}

interface NotesFeatureProviderProps {
  children: ReactNode;
}

if (
  !areProviderDependenciesSatisfied(
    FEATURE_PROVIDER_ORDER,
    FEATURE_PROVIDER_DEPENDENCIES,
  )
) {
  throw new Error("Invalid FeatureProviders composition: dependencies are unsatisfied.");
}

export function NotesFeatureProvider({ children }: NotesFeatureProviderProps) {
  const { dateParam } = useDateNavigation();
  const { routines, shouldShowRoutine } = useRoutines();
  const { isMobile } = useMobileUI();
  const { lunarData, ensureDates } = useLunarData();
  const lunarEmoji = lunarData[dateParam]?.emoji ?? "";

  // Rotinas lunares dependem do dado lunar do dia; garante que ele exista
  // também fora das telas que pré-carregam o mês inteiro (ex.: Painel).
  useEffect(() => {
    ensureDates([dateParam]);
  }, [dateParam, ensureDates]);

  /**
   * Templates de rotina do dia. Os ids são determinísticos (rotina + dia), então
   * gerar de novo devolve as mesmas notas: nunca duplica ocorrência.
   */
  const getRoutinesForDate = useCallback(
    (targetDate: Date) =>
      buildRoutineTemplatesForDate(
        routines,
        formatDateForURL(targetDate),
        shouldShowRoutine,
      ),
    [routines, shouldShowRoutine],
  );

  // Assinatura estável do template: muda quando uma rotina é criada, editada
  // (texto/dias/subtarefas) ou removida.
  const routinesSignature = useMemo(
    () =>
      routines
        .map((routine) =>
          [
            routine.id,
            routine.text,
            routine.type,
            routine.startDate ?? "",
            (routine.days ?? []).join("-"),
            routine.weekInterval ?? "",
            (routine.monthDays ?? []).join("-"),
            routine.moonPhase ?? "",
            routine.startTime ?? "",
            routine.endTime ?? "",
            Object.entries(routine.weekdayTimes ?? {})
              .map(([day, time]) => `${day}:${time.startTime}-${time.endTime ?? ""}`)
              .join(";"),
            (routine.subtasks ?? [])
              .map((subtask) => `${subtask.id}:${subtask.text}`)
              .join("|"),
          ].join("~"),
        )
        .join("::") + `::lunar=${lunarEmoji}`,
    [routines, lunarEmoji],
  );

  return (
    <NotesProvider
      date={dateParam}
      isMobile={isMobile}
      getRoutinesForDate={getRoutinesForDate}
      routinesSignature={routinesSignature}
    >
      {children}
    </NotesProvider>
  );
}

function RefreshableDomainDataProviders({
  children,
  refreshToken,
}: {
  children: ReactNode;
  refreshToken: number;
}) {
  return (
    <RoutinesProvider key={`feature-runtime-${refreshToken}`}>
      <MetasProvider>
        <BacklogProvider>
          <PagesProvider>
            <ProjectsProvider>
              <DataMaintenanceProvider>{children}</DataMaintenanceProvider>
            </ProjectsProvider>
          </PagesProvider>
        </BacklogProvider>
      </MetasProvider>
    </RoutinesProvider>
  );
}

function UiFeatureProviders({ children }: { children: ReactNode }) {
  return (
    <UiSettingsProvider>
      <DayMoodProvider>
        <MobileProvider>{children}</MobileProvider>
      </DayMoodProvider>
    </UiSettingsProvider>
  );
}

function AgendaFeatureProviders({ children }: { children: ReactNode }) {
  return (
    <NotesFeatureProvider>
      <TagsProvider>
        <CelebrationProvider>{children}</CelebrationProvider>
      </TagsProvider>
    </NotesFeatureProvider>
  );
}

export function FeatureProviders({ children }: FeatureProvidersProps) {
  return (
    <FeatureRuntimeProvider>
      <FeatureProviderTree>{children}</FeatureProviderTree>
    </FeatureRuntimeProvider>
  );
}

function FeatureProviderTree({ children }: FeatureProvidersProps) {
  const { refreshToken } = useFeatureRuntime();

  return (
    <UiFeatureProviders>
      <CalendarProvider>
        <RefreshableDomainDataProviders refreshToken={refreshToken}>
          <AgendaFeatureProviders>{children}</AgendaFeatureProviders>
        </RefreshableDomainDataProviders>
      </CalendarProvider>
    </UiFeatureProviders>
  );
}
