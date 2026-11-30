import { redirect, type LoaderFunctionArgs } from "react-router";
import { exchangeCodeForSession, getAuthSession, onAuthStateChange } from "@api/auth";

export async function clientLoader({ request }: LoaderFunctionArgs) {
  const url = new URL(request.url);

  const rawError = url.searchParams.get("error_description");
  if (rawError) {
    return redirect(`/auth/login?error=${encodeURIComponent(decodeURIComponent(rawError))}`);
  }

  const code = url.searchParams.get("code");

  if (code) {
    const { error } = await exchangeCodeForSession(code);
    if (error) {
      return redirect(`/auth/login?error=${encodeURIComponent(error.message)}`);
    }
    return redirect(getRedirectTarget());
  }

  const session = await waitForSession();
  if (!session) {
    return redirect("/auth/login?error=Código+de+autenticação+não+encontrado");
  }

  return redirect(getRedirectTarget());
}

function getRedirectTarget(): string {
  const next = sessionStorage.getItem("post_auth_redirect") || "/";
  sessionStorage.removeItem("post_auth_redirect");
  return next;
}

function waitForSession(): Promise<boolean> {
  return new Promise((resolve) => {
    const sub = onAuthStateChange((event) => {
      if (event === "SIGNED_IN") {
        sub?.unsubscribe();
        resolve(true);
      }
    });

    getAuthSession().then(({ data }) => {
      if (data?.session) {
        sub?.unsubscribe();
        resolve(true);
        return;
      }
    });

    setTimeout(() => {
      sub?.unsubscribe();
      resolve(false);
    }, 10_000);
  });
}

export default function AuthCallback() {
  return null;
}
