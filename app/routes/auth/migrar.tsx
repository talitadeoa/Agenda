import { useState, useEffect } from "react";
import type { User } from "@supabase/supabase-js";
import {
  isAuthConfigured,
  getAuthUser,
  signInWithPassword,
  linkGoogleIdentity,
} from "@api/auth";
import { AuthLayout, AuthAlert, AuthSubmitButton, AuthInput } from "~/components/AuthLayout";

function errorMessage(err: unknown, fallback: string): string {
  if (err instanceof Error) return err.message;
  if (typeof err === "object" && err !== null && "message" in err) {
    return String((err as { message: unknown }).message);
  }
  return fallback;
}

export default function Migrar() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [user, setUser] = useState<User | null>(null);

  useEffect(() => {
    if (!isAuthConfigured()) {
      setError("Supabase não configurado. Crie o arquivo .env.local com as credenciais.");
      return;
    }
    getAuthUser().then(({ data }) => setUser(data.user));
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    if (!isAuthConfigured()) {
      setError("Supabase não configurado.");
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const { error } = await signInWithPassword(email, password);
      if (error) throw error;
      setSuccess("Logado! Agora vincule o Google abaixo.");
      const { data } = await getAuthUser();
      setUser(data.user);
    } catch (err) {
      setError(errorMessage(err, "Erro ao fazer login"));
    } finally {
      setLoading(false);
    }
  };

  const handleLinkGoogle = async () => {
    setError(null);
    if (!isAuthConfigured()) {
      setError("Supabase não configurado.");
      return;
    }
    try {
      const { error } = await linkGoogleIdentity();
      if (error) throw error;
    } catch (err) {
      setError(errorMessage(err, "Erro ao vincular Google"));
    }
  };

  if (!isAuthConfigured()) {
    return (
      <AuthLayout title="Configuração necessária" subtitle="">
        <AuthAlert error={error} success={null} />
        <p className="text-theme-text-secondary text-sm text-center">
          Crie o arquivo <code>.env.local</code> na raiz do projeto com:
        </p>
        <pre className="bg-theme-bg-secondary p-3 rounded text-xs mt-2">
          VITE_SUPABASE_URL=https://seu-projeto.supabase.co{"\n"}
          VITE_SUPABASE_ANON_KEY=sua-chave-anon
        </pre>
      </AuthLayout>
    );
  }

  if (!user) {
    return (
      <AuthLayout title="Migrar Conta" subtitle="Faça login para vincular sua conta Google">
        <AuthAlert error={error} success={success} />
        <form onSubmit={handleLogin} className="space-y-4">
          <AuthInput id="email" label="Email" type="email" value={email} onChange={setEmail} />
          <AuthInput id="password" label="Senha" type="password" value={password} onChange={setPassword} />
          <AuthSubmitButton loading={loading} loadingText="Entrando...">Entrar</AuthSubmitButton>
        </form>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout title="Vincular Google" subtitle="Adicione o Google como forma de login">
      <AuthAlert error={error} success={success} />
      <div className="space-y-4 text-center">
        <p className="text-theme-text-secondary">
          Logado como <strong>{user.email}</strong>
        </p>
        <button
          type="button"
          onClick={handleLinkGoogle}
          className="w-full py-2 px-4 bg-theme-accent-primary text-theme-bg-primary font-semibold rounded-lg hover:opacity-90 transition-opacity"
        >
          Vincular conta Google
        </button>
        <p className="text-xs text-theme-text-muted">
          Isso abre uma janela do Google. Depois de autorizar, você poderá entrar com Google ou email/senha na mesma conta.
        </p>
      </div>
    </AuthLayout>
  );
}
