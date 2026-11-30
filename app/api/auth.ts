/**
 * Auth API
 *
 * Thin wrappers around Supabase Auth methods with null-safety.
 */

import type { AuthChangeEvent, Session, Subscription } from "@supabase/supabase-js";
import { supabase } from "@api/client";

type AuthErrorLike = { message: string };

const SUPABASE_NOT_INITIALIZED: AuthErrorLike = {
  message: "Supabase is not initialized",
};

type NotInitializedResult<T> = { data: T; error: AuthErrorLike };

function notInitialized(): NotInitializedResult<null>;
function notInitialized<TData>(data: TData): NotInitializedResult<TData>;
function notInitialized<TData>(data?: TData) {
  return { data: (data ?? null) as TData | null, error: SUPABASE_NOT_INITIALIZED };
}

export async function getAuthSession() {
  if (!supabase) return notInitialized({ session: null });
  return supabase.auth.getSession();
}

export function onAuthStateChange(
  callback: (event: AuthChangeEvent, session: Session | null) => void,
): Subscription | null {
  if (!supabase) return null;
  const {
    data: { subscription },
  } = supabase.auth.onAuthStateChange(callback);
  return subscription;
}

export async function signInWithOtp(email: string, emailRedirectTo: string) {
  if (!supabase) return notInitialized({ user: null, session: null });
  return supabase.auth.signInWithOtp({ email, options: { emailRedirectTo } });
}

export async function signInWithGoogle(redirectTo: string) {
  if (!supabase) return notInitialized({ user: null, session: null });
  return supabase.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo },
  });
}

export function isAuthConfigured(): boolean {
  return supabase !== null;
}

export async function getAuthUser() {
  if (!supabase) return notInitialized({ user: null });
  return supabase.auth.getUser();
}

export async function signInWithPassword(email: string, password: string) {
  if (!supabase) return notInitialized({ user: null, session: null });
  return supabase.auth.signInWithPassword({ email, password });
}

export async function linkGoogleIdentity() {
  if (!supabase) return notInitialized();
  return supabase.auth.linkIdentity({ provider: "google" });
}

export async function signOutAuthUser() {
  if (!supabase) return notInitialized();
  return supabase.auth.signOut();
}

export async function exchangeCodeForSession(code: string) {
  if (!supabase) return notInitialized({ session: null, user: null });
  return supabase.auth.exchangeCodeForSession(code);
}
