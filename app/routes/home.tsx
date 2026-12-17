import { redirect } from "react-router";
import { formatDateForURL } from "@shared/utils/dateUtils";
import { isMobileViewport } from "@shared/utils/viewport";
import { resolveHomePath } from "./agenda/navigation";

// Redirect to the panel (home on desktop and mobile) — clientLoader for SPA mode
export function clientLoader() {
  return redirect(
    resolveHomePath({
      isMobile: isMobileViewport(),
      todayStr: formatDateForURL(new Date()),
    }),
  );
}

export default function Home() {
  return null;
}
