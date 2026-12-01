import { reactRouter } from "@react-router/dev/vite";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";
import tsconfigPaths from "vite-tsconfig-paths";

export default defineConfig({
  plugins: [tailwindcss(), reactRouter(), tsconfigPaths()],
  // O Vite só injeta no cliente variáveis com o prefixo `VITE_`. As chaves do
  // Supabase usam os nomes canônicos `SUPABASE_URL`/`SUPABASE_ANON_KEY` (a
  // publishable key é pública por design — vai no bundle de qualquer app
  // Supabase), então liberamos esses dois nomes explicitamente.
  // `SUPABASE_SERVICE_ROLE_KEY` fica de fora de propósito: só o servidor MCP,
  // rodando em Node, pode vê-la.
  envPrefix: ["VITE_", "SUPABASE_URL", "SUPABASE_ANON_KEY"],
  server: {
    host: true,
  },
});
