import { vercelPreset } from "@vercel/react-router/vite";
import type { Config } from "@react-router/dev/config";

export default {
  // Server-side render by default, to enable SPA mode set this to `false`
  // SSR disabled to prevent Supabase client initialization errors on Vercel serverless
  ssr: false,
  presets: [vercelPreset()],
} satisfies Config;
