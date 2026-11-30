/**
 * Gera a imagem Open Graph do app (1200x630) com identidade própria do Agenda:
 * fundo em gradiente escuro (tokens do tema), cartão de calendário com a grade
 * da semana, coluna de notas com checkbox e etiqueta "Time blocking".
 *
 * Uso: node scripts/generate-og-image.mjs
 * Saída: public/og-image.png (commitada; rodar só quando o design mudar)
 *
 * Sem dependências: usa SVG + rasterização via `sharp` (opcional) ou `qlmanage`.
 */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.resolve(__dirname, "..", "public", "og-image.png");

const W = 1200;
const H = 630;

// Paleta: mesmos tokens do tema escuro do app (app/styles/themes.css)
const C = {
  bg: "#0f0f1a",
  bg2: "#1a1a2e",
  surface: "#22223a",
  surfaceAlt: "#2a2a45",
  line: "#3a3a5c",
  text: "#f2f2f7",
  muted: "#a0a0b8",
  accent: "#8b7cf6",
  accentSoft: "#b3a9fb",
  ok: "#4ade80",
};

const days = ["S", "T", "Q", "Q", "S", "S", "D"];
const cells = Array.from({ length: 35 }, (_, i) => ((i + 29) % 31) + 1);

const weekGrid = cells
  .map((n, i) => {
    const col = i % 7;
    const row = Math.floor(i / 7);
    const x = 64 + col * 92;
    const y = 206 + row * 62;
    const isToday = n === 12;
    const hasTask = [3, 8, 12, 19, 24, 30].includes(n);
    return `
      <rect x="${x}" y="${y}" width="80" height="52" rx="10"
        fill="${isToday ? C.accent : C.surfaceAlt}" opacity="${isToday ? "0.9" : "1"}" />
      <text x="${x + 12}" y="${y + 22}" font-family="Inter, Helvetica, Arial"
        font-size="16" fill="${isToday ? "#ffffff" : C.text}">${n}</text>
      ${hasTask ? `<rect x="${x + 12}" y="${y + 32}" width="${isToday ? 40 : 34}" height="6" rx="3" fill="${isToday ? "#ffffff" : C.accentSoft}" opacity="0.85" />` : ""}
    `;
  })
  .join("");

const tasks = [
  ["Preparar café e planejar o dia", true],
  ["Revisar as notas de ontem", false],
  ["Bloco de foco — 2h", false],
  ["Caminhada", false],
];
const taskRows = tasks
  .map(([label, done], i) => {
    const y = 236 + i * 54;
    return `
      <rect x="760" y="${y}" width="26" height="26" rx="8"
        fill="${done ? C.ok : "none"}" stroke="${done ? C.ok : C.line}" stroke-width="2" />
      ${done ? `<path d="M767 ${y + 13} l5 6 11 -12" fill="none" stroke="${C.bg}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" />` : ""}
      <text x="806" y="${y + 19}" font-family="Inter, Helvetica, Arial" font-size="21"
        fill="${done ? C.muted : C.text}" ${done ? 'text-decoration="line-through"' : ""}>${label}</text>
    `;
  })
  .join("");

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${C.bg}" />
      <stop offset="55%" stop-color="${C.bg2}" />
      <stop offset="100%" stop-color="#12122a" />
    </linearGradient>
    <radialGradient id="glow" cx="0.15" cy="0.1" r="0.75">
      <stop offset="0%" stop-color="${C.accent}" stop-opacity="0.35" />
      <stop offset="100%" stop-color="${C.accent}" stop-opacity="0" />
    </radialGradient>
    <linearGradient id="card" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="${C.surface}" />
      <stop offset="100%" stop-color="#1e1e33" />
    </linearGradient>
    <filter id="shadow" x="-20%" y="-20%" width="140%" height="140%">
      <feDropShadow dx="0" dy="18" stdDeviation="26" flood-color="#06060f" flood-opacity="0.55" />
    </filter>
  </defs>

  <rect width="${W}" height="${H}" fill="url(#bg)" />
  <rect width="${W}" height="${H}" fill="url(#glow)" />

  <text x="64" y="96" font-family="Inter, Helvetica, Arial" font-size="62" font-weight="700" fill="${C.text}">Agenda</text>
  <text x="64" y="140" font-family="Inter, Helvetica, Arial" font-size="26" fill="${C.muted}">Notas por dia, rotinas, backlog e time blocking</text>

  <g filter="url(#shadow)">
    <rect x="40" y="168" width="700" height="420" rx="26" fill="url(#card)" stroke="${C.line}" />
    <rect x="736" y="168" width="424" height="420" rx="26" fill="url(#card)" stroke="${C.line}" />
  </g>

  <text x="64" y="196" font-family="Inter, Helvetica, Arial" font-size="17" fill="${C.accentSoft}" letter-spacing="2">SEMANA</text>
  ${days
    .map(
      (d, i) =>
        `<text x="${64 + i * 92 + 14}" y="198" font-family="Inter, Helvetica, Arial" font-size="15" fill="${C.muted}">${d}</text>`,
    )
    .join("")}
  ${weekGrid}

  <rect x="64" y="536" width="212" height="36" rx="18" fill="${C.accent}" opacity="0.16" stroke="${C.accent}" />
  <text x="84" y="560" font-family="Inter, Helvetica, Arial" font-size="17" fill="${C.accentSoft}">Time blocking</text>
  <rect x="292" y="536" width="176" height="36" rx="18" fill="${C.surfaceAlt}" stroke="${C.line}" />
  <text x="312" y="560" font-family="Inter, Helvetica, Arial" font-size="17" fill="${C.muted}">Rotinas</text>
  <rect x="484" y="536" width="156" height="36" rx="18" fill="${C.surfaceAlt}" stroke="${C.line}" />
  <text x="504" y="560" font-family="Inter, Helvetica, Arial" font-size="17" fill="${C.muted}">Backlog</text>

  <text x="760" y="204" font-family="Inter, Helvetica, Arial" font-size="18" fill="${C.accentSoft}" letter-spacing="2">HOJE</text>
  ${taskRows}

  <text x="760" y="552" font-family="Inter, Helvetica, Arial" font-size="16" fill="${C.muted}">Offline-first · Supabase · Web + iOS/Android</text>
</svg>`;

const svgPath = path.join(os.tmpdir(), "agenda-og.svg");
fs.writeFileSync(svgPath, svg);

const CHROME_CANDIDATES = [
  process.env.CHROME_PATH,
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/Applications/Brave Browser.app/Contents/MacOS/Brave Browser",
  "/Applications/Chromium.app/Contents/MacOS/Chromium",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
  "/usr/bin/chromium-browser",
].filter(Boolean);

const htmlPath = path.join(os.tmpdir(), "agenda-og.html");
fs.writeFileSync(
  htmlPath,
  `<!doctype html><html><body style="margin:0"><img src="${path.basename(svgPath)}" width="${W}" height="${H}" style="display:block"></body></html>`,
);

function renderWithChrome(bin) {
  const out = path.join(os.tmpdir(), "agenda-og-chrome.png");
  execFileSync(
    bin,
    [
      "--headless=new",
      "--disable-gpu",
      "--hide-scrollbars",
      "--allow-file-access-from-files",
      "--force-device-scale-factor=1",
      `--window-size=${W},${H}`,
      `--screenshot=${out}`,
      htmlPath,
    ],
    { stdio: "ignore" },
  );
  if (!fs.existsSync(out)) throw new Error(`screenshot ausente (${bin})`);
  return out;
}

let rendered = null;
for (const bin of CHROME_CANDIDATES) {
  if (!fs.existsSync(bin)) continue;
  try {
    rendered = renderWithChrome(bin);
    console.log(`og-image.png gerada com ${path.basename(bin)} (${W}x${H})`);
    break;
  } catch {
    // tenta o próximo browser
  }
}

if (!rendered) {
  throw new Error(
    "Nenhum Chrome/Chromium/Brave encontrado. Defina CHROME_PATH.\n" +
      "O fallback do qlmanage foi removido porque ignora o viewBox do SVG (saía 1200x1200).",
  );
}

fs.copyFileSync(rendered, OUT);
console.log(`-> ${OUT}`);
