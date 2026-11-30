import { getErrorMessage } from "@shared/utils/logger";

const ERROR_MAP: Record<string, string> = {
  "invalid login credentials": "Email ou senha incorretos.",
  "email not confirmed": "Confirme seu email antes de entrar. Verifique sua caixa de entrada.",
  "user already registered": "Este email já está cadastrado. Tente fazer login.",
  "email rate limit exceeded": "Muitas tentativas. Aguarde alguns minutos.",
  "over_email_send_rate_limit": "Muitas tentativas. Aguarde alguns minutos.",
};

export function sanitizeAuthError(raw: unknown): string {
  const lower = getErrorMessage(raw).toLowerCase();

  for (const [key, friendly] of Object.entries(ERROR_MAP)) {
    if (lower.includes(key)) return friendly;
  }

  return "Ocorreu um erro. Tente novamente.";
}
