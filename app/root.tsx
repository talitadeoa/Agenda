import {
  isRouteErrorResponse,
  Links,
  Meta,
  Outlet,
  Scripts,
  ScrollRestoration,
} from "react-router";

import type { Route } from "./+types/root";
import "@fontsource-variable/inter";
import "@fontsource-variable/fira-code";
import "./app.css";

export const meta: Route.MetaFunction = () => [
  { title: "Agenda | Organize sua vida" },
  { name: "description", content: "Agenda pessoal para organizar suas tarefas, notas e rotinas diárias. Simples, bonito e eficiente." },
  { name: "theme-color", content: "#1a1a2e" },
  { name: "apple-mobile-web-app-capable", content: "yes" },
  { name: "apple-mobile-web-app-status-bar-style", content: "black-translucent" },
  { name: "apple-mobile-web-app-title", content: "Agenda" },
  // Open Graph (Facebook, LinkedIn, WhatsApp)
  { property: "og:type", content: "website" },
  { property: "og:title", content: "Agenda | Organize sua vida" },
  { property: "og:description", content: "Agenda pessoal para organizar suas tarefas, notas e rotinas diárias." },
  { property: "og:image", content: "/og-image.png" },
  // Twitter
  { name: "twitter:card", content: "summary_large_image" },
  { name: "twitter:title", content: "Agenda | Organize sua vida" },
  { name: "twitter:description", content: "Agenda pessoal para organizar suas tarefas, notas e rotinas diárias." },
];

export const links: Route.LinksFunction = () => [
  { rel: "manifest", href: "/manifest.json" },
  { rel: "apple-touch-icon", sizes: "180x180", href: "/apple-touch-icon.png" },
  { rel: "icon", type: "image/png", sizes: "32x32", href: "/favicon-32x32.png" },
  { rel: "icon", type: "image/png", sizes: "16x16", href: "/favicon-16x16.png" },
];

export function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" suppressHydrationWarning data-surface="glass">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover, interactive-widget=resizes-content" />
        <Meta />
        <script
          // Ensure theme persists across reloads/routes before hydration to avoid a flash.
          dangerouslySetInnerHTML={{
            __html: `(() => {
  try {
    const lightThemes = ["golden-hour", "paper", "crystal", "dracula-light"];
    const darkThemes = [
      "catppuccin",
      "obsidian-forge",
      "midnight",
      "dracula-night",
    ];
    const storedTheme = localStorage.getItem("Agenda_theme");
    let lightTheme = null;
    let darkTheme = null;

    const rawPrefs = localStorage.getItem("Agenda_theme_prefs");
    if (rawPrefs) {
      const prefs = JSON.parse(rawPrefs) || {};
      if (lightThemes.includes(prefs.lightTheme)) lightTheme = prefs.lightTheme;
      if (darkThemes.includes(prefs.darkTheme)) darkTheme = prefs.darkTheme;
    } else {
      let ui = {};
      try {
        ui = JSON.parse(localStorage.getItem("Agenda_ui_settings") || "{}") || {};
      } catch {}
      if (lightThemes.includes(ui.lightTheme)) lightTheme = ui.lightTheme;
      if (darkThemes.includes(ui.darkTheme)) darkTheme = ui.darkTheme;
      if (!lightTheme && !darkTheme && ui.autoTheme === false && storedTheme) {
        // Modo fixo do modelo antigo: o tema aplicado volta como slot único.
        if (darkThemes.includes(storedTheme)) darkTheme = storedTheme;
        else if (lightThemes.includes(storedTheme)) lightTheme = storedTheme;
      }
    }

    const lat = -23.5505, lon = -46.6333, rad = Math.PI / 180;
    const now = new Date();
    let isDay = true;
    const anchor = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate(), 12);
    const n = anchor / 86400000 + 2440587.5 - 2451545 + 0.0008 - lon / 360;
    const M = (357.5291 + 0.98560028 * n) * rad;
    const C = 1.9148 * Math.sin(M) + 0.02 * Math.sin(2 * M) + 0.0003 * Math.sin(3 * M);
    const L = M / rad + C + 180 + 102.9372;
    const Jt = 2451545 + n + 0.0053 * Math.sin(M) - 0.0069 * Math.sin(2 * L * rad);
    const sinDec = Math.sin(L * rad) * Math.sin(23.44 * rad);
    const cosH = (Math.sin(-0.833 * rad) - Math.sin(lat * rad) * sinDec) / (Math.cos(lat * rad) * Math.cos(Math.asin(sinDec)));
    if (cosH >= 1) {
      isDay = false;
    } else if (cosH > -1) {
      const H = Math.acos(cosH) / rad;
      const rise = (Jt - H / 360 - 2440587.5) * 86400000;
      const set = (Jt + H / 360 - 2440587.5) * 86400000;
      isDay = now.getTime() >= rise && now.getTime() < set;
    }

    let theme;
    if (lightTheme && darkTheme) theme = isDay ? lightTheme : darkTheme;
    else if (lightTheme) theme = lightTheme;
    else if (darkTheme) theme = darkTheme;
    else theme = isDay ? "paper" : "midnight";

    if (theme) {
      document.documentElement.setAttribute("data-theme", theme);
    }
  } catch {}
})();`,
          }}
        />
        <Links />
      </head>
      <body>
        {children}
        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  );
}

import { AuthProvider } from "@core/auth";
import { usePreventPageZoom } from "@shared/hooks";
import { ChristmasSeasonOverlay } from "~/components/Christmas";


export default function App() {
  usePreventPageZoom();

  return (
    <AuthProvider>
      <Outlet />
      <ChristmasSeasonOverlay />
    </AuthProvider>
  );
}


export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  let message = "Oops!";
  let details = "An unexpected error occurred.";
  let stack: string | undefined;

  if (isRouteErrorResponse(error)) {
    message = error.status === 404 ? "404" : "Error";
    details =
      error.status === 404
        ? "The requested page could not be found."
        : error.statusText || details;
  } else if (import.meta.env.DEV && error && error instanceof Error) {
    details = error.message;
    stack = error.stack;
  }

  return (
    <main className="pt-16 p-4 container mx-auto">
      <h1>{message}</h1>
      <p>{details}</p>
      {stack && (
        <pre className="w-full p-4 overflow-x-auto">
          <code>{stack}</code>
        </pre>
      )}
    </main>
  );
}
