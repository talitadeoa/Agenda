import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  type ReactNode,
} from "react";
import type { Project } from "@shared/types";
import { generateId } from "@shared/utils/dateUtils";
import { STORAGE_KEYS } from "@shared/utils/localStorageSync";
import {
  sanitizeProject,
  sanitizeProjectImageUrl,
  PROJECT_COLOR_COUNT,
} from "@shared/utils/validation";
import { useAuth } from "@core/auth";
import { useRealtimeChannel } from "@core/realtime";
import { useDebouncedUpdate } from "@shared/hooks/useDebouncedUpdate";
import { useLocalFallbackSync } from "@shared/hooks/useLocalFallbackSync";
import { useLocalMutationGuard } from "@shared/hooks/useLocalMutationGuard";
import { useRefMirroredSetter } from "@shared/hooks/useRefMirroredSetter";
import { useAuthGatedInit } from "@shared/hooks/useAuthGatedInit";
import { useIdentityReset } from "@shared/hooks/useIdentityReset";
import { useFeatureRuntime } from "@features/providers/FeatureRuntime";
import {
  deleteProjectById,
  fetchProjectsByUser,
  insertProject,
  loadLocalProjects,
  updateProjectById,
  updateProjectOrders,
} from "@api/projects";
import { projectsActions } from "./actions";
import { projectsReducer } from "./reducer";
import { applyRealtimeProjectEvent, sanitizeProjectsCollection } from "./projectSyncService";
import {
  selectProjects,
  selectProjectsLoaded,
  selectSelectedProjectId,
} from "./selectors";
import { initialProjectsState } from "./state";

const PROJECT_UPDATE_DEBOUNCE_MS = 350;

type ProjectUpdates = Partial<
  Pick<
    Project,
    "name" | "description" | "area" | "color" | "imageUrl" | "archived" | "order"
  >
>;

export interface ProjectsProviderProps {
  children: ReactNode;
}

export interface ProjectsContextValue {
  projects: Project[];
  selectedProject: Project | null;
  selectedProjectId: string | null;
  isLoaded: boolean;
  addProject: (initial?: Partial<Project>) => Promise<Project | null>;
  updateProject: (id: string, updates: ProjectUpdates) => Promise<void>;
  deleteProject: (id: string) => Promise<void>;
  reorderProjects: (fromId: string, toId: string) => Promise<void>;
  selectProject: (id: string | null) => void;
}

const ProjectsContext = createContext<ProjectsContextValue | undefined>(
  undefined,
);

export function ProjectsProvider({ children }: ProjectsProviderProps) {
  const { user, authReady } = useAuth();
  const { notifyFeedback } = useFeatureRuntime();
  const [state, dispatch] = useReducer(projectsReducer, initialProjectsState);
  const projects = selectProjects(state);
  const selectedProjectId = selectSelectedProjectId(state);
  const isLoaded = selectProjectsLoaded(state);

  const projectsRef = useRef<Project[]>(projects);
  const selectedProjectIdRef = useRef<string | null>(selectedProjectId);
  const isLoadedRef = useRef(false);

  // Reset síncrono no logoff: o estado da conta não pode virar dado local.
  useIdentityReset(user?.id, () => {
    projectsRef.current = [];
    selectedProjectIdRef.current = null;
    isLoadedRef.current = false;
    dispatch(projectsActions.setProjects([]));
    dispatch(projectsActions.setSelectedProjectId(null));
    dispatch(projectsActions.setLoaded(false));
  });

  const { markLocalMutation, isLocalMutation } = useLocalMutationGuard();

  const setProjectsState = useRefMirroredSetter(
    projectsRef,
    dispatch,
    projectsActions.setProjects,
  );

  const setSelectedProjectIdState = useCallback((id: string | null) => {
    selectedProjectIdRef.current = id;
    dispatch(projectsActions.setSelectedProjectId(id));
  }, []);

  const setLoaded = useCallback((value: boolean) => {
    dispatch(projectsActions.setLoaded(value));
  }, []);

  useEffect(() => {
    projectsRef.current = projects;
  }, [projects]);

  useEffect(() => {
    selectedProjectIdRef.current = selectedProjectId;
  }, [selectedProjectId]);

  const persistProjectUpdate = useCallback(
    async (id: string, updates: ProjectUpdates) => {
      if (!user) return;

      markLocalMutation();
      const { error } = await updateProjectById(user.id, id, {
        ...(updates.name !== undefined ? { name: updates.name } : {}),
        ...(updates.description !== undefined
          ? { description: updates.description }
          : {}),
        ...(updates.area !== undefined ? { area: updates.area } : {}),
        ...(updates.color !== undefined ? { color: updates.color } : {}),
        ...(updates.imageUrl !== undefined
          ? { image_url: updates.imageUrl }
          : {}),
        ...(updates.archived !== undefined ? { archived: updates.archived } : {}),
        ...(updates.order !== undefined ? { order: updates.order } : {}),
        updated_at: new Date().toISOString(),
      });
      if (error) {
        console.error("Error flushing pending project update:", error);
      }
    },
    [user, markLocalMutation],
  );

  const debounced = useDebouncedUpdate<ProjectUpdates>(
    PROJECT_UPDATE_DEBOUNCE_MS,
    persistProjectUpdate,
  );

  useAuthGatedInit(
    user,
    authReady,
    useCallback(
      (userId: string | null) => {
        isLoadedRef.current = false;
        setLoaded(false);

        const applyLoaded = (loaded: Project[]) => {
          const mapped = sanitizeProjectsCollection(loaded).sort(
            (a, b) => (a.order ?? 0) - (b.order ?? 0),
          );
          projectsRef.current = mapped;
          dispatch(projectsActions.setProjects(mapped));
          setLoaded(true);
          isLoadedRef.current = true;
        };

        if (userId) {
          const fetchProjects = async () => {
            const { data, error } = await fetchProjectsByUser(userId);
            if (error) {
              console.error("Error fetching projects:", error);
              setLoaded(true);
              isLoadedRef.current = true;
              return;
            }
            applyLoaded(data ?? []);
          };

          fetchProjects();
          return;
        }

        applyLoaded(loadLocalProjects());
      },
      [setLoaded],
    ),
  );

  useRealtimeChannel("projects", (payload) => {
    if (!user?.id || isLocalMutation()) return;

    setProjectsState((previous) =>
      applyRealtimeProjectEvent(previous, payload as {
        eventType?: string;
        new?: Record<string, unknown>;
        old?: Record<string, unknown>;
      }),
    );
  });

  useLocalFallbackSync(STORAGE_KEYS.PROJECTS, projects, !!user, isLoadedRef);

  const addProject = useCallback(
    async (initial?: Partial<Project>) => {
      const nextOrder =
        projectsRef.current.reduce(
          (max, project) => Math.max(max, project.order ?? 0),
          -1,
        ) + 1;
      const now = new Date().toISOString();
      const draft = sanitizeProject({
        id: generateId(),
        name: initial?.name ?? "Novo projeto",
        description: initial?.description ?? "",
        area: initial?.area ?? "",
        color: initial?.color ?? 0,
        imageUrl: initial?.imageUrl ?? "",
        archived: false,
        order: nextOrder,
        createdAt: now,
        updatedAt: now,
      });

      if (user) {
        markLocalMutation();
        const { data, error } = await insertProject({
          user_id: user.id,
          name: draft.name,
          description: draft.description,
          area: draft.area,
          color: draft.color,
          imageUrl: draft.imageUrl,
          order: draft.order,
        });

        if (error) {
          console.error("Error adding project:", error);
          notifyFeedback({
            level: "error",
            message: "Não foi possível criar o projeto.",
          });
          return null;
        }
        if (!data) return null;

        setProjectsState((previous) => [...previous, data]);
        setSelectedProjectIdState(data.id);
        return data;
      }

      setProjectsState((previous) => [...previous, draft]);
      setSelectedProjectIdState(draft.id);
      return draft;
    },
    [
      user,
      markLocalMutation,
      notifyFeedback,
      setProjectsState,
      setSelectedProjectIdState,
    ],
  );

  const updateProject = useCallback(
    async (id: string, updates: ProjectUpdates) => {
      const now = new Date().toISOString();
      const safeUpdates: ProjectUpdates & { updatedAt?: string } = {
        ...(updates.name !== undefined ? { name: String(updates.name) } : {}),
        ...(updates.description !== undefined
          ? { description: String(updates.description) }
          : {}),
        ...(updates.area !== undefined ? { area: String(updates.area) } : {}),
        ...(updates.color !== undefined
          ? {
              color: (Number.isInteger(updates.color) &&
              updates.color >= 0 &&
              updates.color < PROJECT_COLOR_COUNT
                ? updates.color
                : 0) as Project["color"],
            }
          : {}),
        ...(updates.imageUrl !== undefined
          ? { imageUrl: sanitizeProjectImageUrl(updates.imageUrl) }
          : {}),
        ...(updates.archived !== undefined
          ? { archived: updates.archived === true }
          : {}),
        ...(updates.order !== undefined ? { order: Number(updates.order) } : {}),
        updatedAt: now,
      };

      setProjectsState((previous) =>
        previous.map((project) =>
          project.id === id ? { ...project, ...safeUpdates } : project,
        ),
      );
      markLocalMutation();

      if (!user) return;

      const isTextOnly =
        updates.name !== undefined ||
        updates.description !== undefined ||
        updates.area !== undefined ||
        updates.imageUrl !== undefined;

      if (!isTextOnly && debounced.hasPending(id)) {
        await debounced.flush(id);
      }

      if (isTextOnly) {
        debounced.schedule(id, safeUpdates);
        return;
      }

      debounced.clear(id);

      const { error } = await updateProjectById(user.id, id, {
        ...(safeUpdates.name !== undefined ? { name: safeUpdates.name } : {}),
        ...(safeUpdates.description !== undefined
          ? { description: safeUpdates.description }
          : {}),
        ...(safeUpdates.area !== undefined ? { area: safeUpdates.area } : {}),
        ...(safeUpdates.color !== undefined ? { color: safeUpdates.color } : {}),
        ...(safeUpdates.imageUrl !== undefined
          ? { image_url: safeUpdates.imageUrl }
          : {}),
        ...(safeUpdates.archived !== undefined
          ? { archived: safeUpdates.archived }
          : {}),
        ...(safeUpdates.order !== undefined ? { order: safeUpdates.order } : {}),
        updated_at: now,
      });
      if (error) {
        console.error("Error updating project:", error);
        notifyFeedback({
          level: "error",
          message: "Erro ao salvar o projeto.",
        });
      }
    },
    [
      user,
      markLocalMutation,
      debounced,
      setProjectsState,
      notifyFeedback,
    ],
  );

  const deleteProject = useCallback(
    async (id: string) => {
      const previous = [...projectsRef.current];
      setProjectsState((prev) => prev.filter((project) => project.id !== id));
      debounced.clear(id);
      markLocalMutation();

      if (selectedProjectIdRef.current === id) {
        setSelectedProjectIdState(null);
      }

      if (!user) return;

      const { error } = await deleteProjectById(user.id, id);
      if (error) {
        console.error("Error deleting project:", error);
        setProjectsState(previous);
        notifyFeedback({
          level: "error",
          message: "Erro ao excluir o projeto.",
        });
      }
    },
    [
      user,
      debounced,
      markLocalMutation,
      setProjectsState,
      setSelectedProjectIdState,
      notifyFeedback,
    ],
  );

  const reorderProjects = useCallback(
    async (fromId: string, toId: string) => {
      const previous = [...projectsRef.current];
      const fromIndex = previous.findIndex((project) => project.id === fromId);
      const toIndex = previous.findIndex((project) => project.id === toId);
      if (fromIndex < 0 || toIndex < 0 || fromIndex === toIndex) return;

      const next = [...previous];
      const [moved] = next.splice(fromIndex, 1);
      next.splice(toIndex, 0, moved);
      const ordered = next.map((project, index) => ({
        ...project,
        order: index,
      }));

      setProjectsState(ordered);
      markLocalMutation();

      if (!user) return;

      const { error } = await updateProjectOrders(
        user.id,
        ordered.map((project) => ({
          id: project.id,
          order: project.order as number,
        })),
      );

      if (error) {
        console.error("Error reordering projects:", error);
        notifyFeedback({
          level: "error",
          message: "Erro ao reordenar projetos.",
        });
        setProjectsState(previous);
      }
    },
    [user, markLocalMutation, setProjectsState, notifyFeedback],
  );

  const selectProject = useCallback(
    (id: string | null) => {
      setSelectedProjectIdState(id);
    },
    [setSelectedProjectIdState],
  );

  const selectedProject = useMemo(
    () => projects.find((project) => project.id === selectedProjectId) ?? null,
    [projects, selectedProjectId],
  );

  const value = useMemo<ProjectsContextValue>(
    () => ({
      projects,
      selectedProject,
      selectedProjectId,
      isLoaded,
      addProject,
      updateProject,
      deleteProject,
      reorderProjects,
      selectProject,
    }),
    [
      projects,
      selectedProject,
      selectedProjectId,
      isLoaded,
      addProject,
      updateProject,
      deleteProject,
      reorderProjects,
      selectProject,
    ],
  );

  return (
    <ProjectsContext.Provider value={value}>
      {children}
    </ProjectsContext.Provider>
  );
}

export function useProjectsContext() {
  const context = useContext(ProjectsContext);
  if (!context) {
    throw new Error("useProjects must be used within a ProjectsProvider");
  }
  return context;
}
