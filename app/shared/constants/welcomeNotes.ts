import type { NoteBlock } from "@shared/types";
import { stableUuidFromSeed } from "@shared/utils/stableId";
import { sanitizeNoteBlock } from "@shared/utils/validation";
import type { WelcomeDeviceType } from "@shared/utils/welcomeOnboarding";

const DESKTOP_WELCOME_NOTES: Omit<NoteBlock, "id">[] = [
  {
    text: "<strong>Oie</strong>! 👋🏻 Você pode editar este texto, é só clicar e digitar. Pode usar esse espaço para guardar suas tarefas ou anotações. Pense mais em um caderno do que um app de produtividade.",
    isCheckbox: false,
    completed: false,
  },
  {
    text: "Para coisas que você precisa fazer rotineiramente, adicione em Rotinas e marque quando concluí-las. A cada semana, quinzena ou mês, elas aparecem novamente para serem marcadas.",
    isCheckbox: false,
    completed: false,
  },
  {
    text: "Dá pra organizar as anotações com #tags #desse #jeito. E você pode usar a caixa de pesquisa pra encontrar rapidamente notas relacionadas a tag. Algumas que uso são #nome-projeto e #ideia-presente-pra-namorada.",
    isCheckbox: false,
    completed: false,
  },
  {
    text: "Você pode ir apagando todo este texto aos poucos e a nota será apagada automaticamente se ficar vazia. Funciona basicamente como um editor de texto.",
    isCheckbox: false,
    completed: false,
  },
  {
    text: "Em vez de clicar em botões, você pode segurar a tecla meta (Command ou Windows) + Enter para criar uma tarefa, e meta + Shift + Enter para criar uma nota. Dentro de uma tarefa, Ctrl/Cmd + Enter quebra a linha e uma linha começando com \"- \" vira item de lista.",
    isCheckbox: false,
    completed: false,
  },
  {
    text: "",
    isCheckbox: false,
    completed: false,
  },
  {
    text: "",
    isCheckbox: true,
    completed: false,
  },
];

/** Texto anterior do primeiro bloco mobile; mantido só para reconhecer bases legadas. */
const LEGACY_MOBILE_WELCOME_TEXT =
  "📅 Toque na data para abrir o calendário.\nDeslize sobre a data para navegar entre os dias.\nE dê dois toques para voltar rapidinho para o “hoje”.";

const MOBILE_WELCOME_NOTES: Omit<NoteBlock, "id">[] = [
  {
    text: "📅 Toque na data para abrir a semana em grade de horários.\nNa folha, o ícone de calendário abre o calendário e o de lista alterna para a lista de dias.\nDê dois toques na data para voltar rapidinho para o “hoje”.",
    isCheckbox: false,
    completed: false,
  },
  {
    text: "✅ Toque ou deslize na barra abaixo para ver suas pendências.\nUse as setinhas ao lado das tarefas para movê-las entre dias ou para a lista de pendentes.",
    isCheckbox: false,
    completed: false,
  },
  {
    text: "📝 Deslize sobre a nota para excluir.\nOu simplesmente vá apagando o texto e, quando ele acabar, a nota desaparece também.",
    isCheckbox: false,
    completed: false,
  },
  {
    text: "➕ Toque no + para criar uma tarefa na hora.\nOu segure o + para escolher entre nota, tarefa ou página.",
    isCheckbox: false,
    completed: false,
  },
  {
    text: "🔁 Adicione em Rotinas e marque quando concluir.\nElas vão reaparecer automaticamente a cada semana, quinzena ou mês, prontinhas para serem marcadas de novo.",
    isCheckbox: false,
    completed: false,
  },
  {
    text: "🏷️ Organize suas anotações com #tags #assim.\nDepois é só usar a busca para encontrar tudo relacionado àquela tag.\nAlgumas que uso são #nome-projeto, #ideia-presente-pra-namorada e #consulta-importante.",
    isCheckbox: false,
    completed: false,
  },
  {
    text: "✍️ Dentro de uma tarefa, use Ctrl/Cmd + Enter para quebrar a linha.\nUma linha começando com \"- \" vira item de lista e Enter nela cria um novo item.",
    isCheckbox: false,
    completed: false,
  },
];

const WELCOME_NOTES_BY_DEVICE: Record<
  WelcomeDeviceType,
  Omit<NoteBlock, "id">[]
> = {
  desktop: DESKTOP_WELCOME_NOTES,
  mobile: MOBILE_WELCOME_NOTES,
};

/**
 * Id determinístico da n-ésima nota de boas-vindas do device no dia em que o
 * onboarding aconteceu.
 *
 * Precisa ser estável: o `upsert` do Supabase é idempotente apenas por `id`. Se
 * cada render gerasse ids novos (`generateId`), qualquer reexecução do efeito
 * de carga reinseriria o bloco inteiro como linhas novas — era a origem das
 * boas-vindas duplicadas no mesmo dia.
 */
export function welcomeNoteId(
  deviceType: WelcomeDeviceType,
  seedDate: string,
  index: number,
): string {
  return stableUuidFromSeed(`welcome:${deviceType}:${seedDate}:${index}`);
}

/**
 * Generates welcome notes for first-time access.
 *
 * `seedDate` é o dia da inserção (o mesmo `firstSeenDate` do onboarding): os
 * ids dependem dele para que a mesma nota, no mesmo dia, reutilize a linha.
 */
export function getWelcomeNotes(
  deviceType: WelcomeDeviceType,
  seedDate: string,
): NoteBlock[] {
  return WELCOME_NOTES_BY_DEVICE[deviceType].map((note, index) => ({
    ...note,
    id: welcomeNoteId(deviceType, seedDate, index),
  }));
}

/**
 * `true` quando o dia já contém o bloco de boas-vindas deste device.
 *
 * Rede de segurança independente do estado de onboarding: se o marcador não
 * pôde ser gravado (tabela ausente, erro de rede), o dia ainda é reconhecido
 * como "já recebeu boas-vindas" e nada é reinserido.
 *
 * Duas checagens, porque bases antigas têm boas-vindas gravadas com ids
 * aleatórios (antes de `welcomeNoteId`):
 *  1. algum id determinístico do template (caso novo, idempotente);
 *  2. algum texto do template, normalizado (caso legado).
 */
export function hasWelcomeNotes(
  notes: NoteBlock[],
  deviceType: WelcomeDeviceType,
  seedDate: string,
): boolean {
  const template = WELCOME_NOTES_BY_DEVICE[deviceType];
  const ids = new Set(
    template.map((_, index) => welcomeNoteId(deviceType, seedDate, index)),
  );
  if (notes.some((note) => ids.has(note.id))) return true;

  const texts = new Set(
    template
      .map((note) => normalizeWelcomeText(note.text))
      .filter((text) => text.length > 0),
  );
  if (deviceType === "mobile") {
    texts.add(normalizeWelcomeText(LEGACY_MOBILE_WELCOME_TEXT));
  }
  return notes.some(
    (note) => !note.routineId && texts.has(normalizeWelcomeText(note.text)),
  );
}

function normalizeWelcomeText(text: string): string {
  return sanitizeNoteBlock({ text }).text.replace(/\s+/g, " ").trim().toLowerCase();
}
