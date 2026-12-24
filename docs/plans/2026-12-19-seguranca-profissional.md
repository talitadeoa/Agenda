# Plano — Segurança e profissionalismo do Agenda

<!-- docs-lint: allow-missing-paths: plano cita arquivos a criar/remover -->

> **Status: planejado (não executado).** Plano de trabalho em fases, com
> diagnóstico já levantado em 19/12/2026 e checklist de aceite por item.
> Use como prompt para um agente: copie a seção "Prompt de execução" como
> instrução da tarefa e execute **uma fase por vez**.

## Contexto e diagnóstico

Base atual já tem: `service_role` fora do bundle (`envPrefix` em
`vite.config.ts`), `.env` e `.mcp.json` gitignored, gitleaks no CI
(`.github/workflows/security-scan.yml`), RLS com `auth.uid() = user_id` em
todas as tabelas (`data/supabase_schema.sql` e migrações), sanitização de
conteúdo de páginas (`sanitizePageContent` em
`app/shared/utils/validation.ts`), MCP com `confirm: true` +
`AGENDA_READ_ONLY`, headers HSTS/CSP em `vercel.json`.

Problemas abertos, por evidência:

1. **Chave pública inválida no ambiente local/build.** `GET /rest/v1/notes`
   com a `SUPABASE_ANON_KEY` do `.env` devolve `401 Unregistered API key`
   (todas as tabelas, `/auth/v1/health` e `/auth/v1/token`). Logo, o RLS de
   produção **não está comprovado** por teste anônimo. O `.env` e a Vercel
   podem estar com chaves divergentes/rotacionadas.
2. **Cadastro aberto.** `signInWithOtp` (`app/api/auth.ts`) não passa
   `shouldCreateUser: false`; app é pessoal (1 usuário) mas qualquer e-mail
   pode tentar criar conta.
3. **Logout não limpa dados locais.** `signOut` em
   `app/core/auth/AuthContext.tsx` só encerra sessão; notas, páginas, humor e
   rotinas continuam em `localStorage` (`STORAGE_KEYS` em
   `app/shared/utils/localStorageSync.ts`). `clearAgendaLocalData()`
   (`app/shared/utils/privacy.ts`) já existe e não é chamada no logout.
4. **CSP frouxa.** `vercel.json` permite `'unsafe-inline'` e `'unsafe-eval'`
   em `script-src`; `connect-src` aceita `*.supabase.co` e `*.supabase.in`
   (qualquer projeto). Único inline legítimo é o script de tema em
   `app/root.tsx`.
5. **Dependências vulneráveis.** `npm audit`: 42 vulns (6 critical, 22 high).
   Críticos/high com fix: `react-router` e `@react-router/*` (fix 7.18.8),
   `vite`, `ws`, `tar`/`@capacitor/cli` (major 8), `express`/`path-to-regexp`
   via `@react-router/serve`, `cross-spawn`, `proxy-addr`, `postcss`,
   `rollup`, `lodash`, `nanoid`, `picomatch`, `@xmldom/xmldom`,
   `brace-expansion`, `minimatch`, `browserslist`, `flatted`, `js-yaml`,
   `source-map-js`, `body-parser`, `compression`.
6. **Rota `auth/migrar` em produção.** `app/routes/auth/migrar.tsx` expõe
   login por senha + `linkIdentity` Google e devolve `error.message` cru; é
   sobra de migração de conta.
7. **Callback de auth frágil.** `app/routes/auth/callback.tsx` lê
   `post_auth_redirect` do `sessionStorage` sem validar origem (open redirect
   se voltar a ser escrito) e chama `decodeURIComponent(rawError)` sem
   try/catch (pode lançar com `%` malformado).
8. **Docs de segurança desatualizados.** `docs/SECURITY_RLS_SETUP.md` está
   "Pending Execution"; `docs/SECURITY.md` promete rate limiting, CORS,
   health endpoint e lista SEC-001 (`passwordHash`) que só aparece como texto
   no próprio doc (não há dado no histórico).
9. **Sem guarda automática de segredo no bundle.** A garantia de que
   `SUPABASE_SERVICE_ROLE_KEY` não entra no build é só convenção do Vite.
10. **Sem auditoria de dependências no CI.** `.github/workflows/ci.yml` não
    roda `npm audit`; actions não estão pinadas por SHA; sem branch
    protection documentada.
11. **Backup sem restore testado nem proteção.** `scripts/backup-agenda-data.mjs`
    grava JSON em texto puro em `backups/` (gitignored) e não há restore
    documentado.
12. **MCP com default permissivo.** `AGENDA_READ_ONLY` default `false` em
    `scripts/agenda-mcp.mjs`; log em
    `~/.local/share/agenda/agenda-mcp.log` sem poda.

Fora do escopo deste plano: redesenhar UI, features novas, mudar modelo de
dados. Qualquer item de painel Supabase/Vercel que não possa ser feito por
código fica marcado como **manual** com passo a passo.

---

## Prompt de execução

> Você vai executar **uma fase** deste plano (`docs/plans/2026-12-19-seguranca-profissional.md`).
> Regras: siga `AGENTS.md`; pt-BR em UI/docs/commits; TDD (teste falhando
> primeiro quando houver lógica pura); `npm run validate` verde ao final de
> cada fase; commits pequenos e imperativos (`fix(security): ...`,
> `chore(deps): ...`, `docs(security): ...`); não misture fases no mesmo
> commit; não commite `.env`, `backups/` nem dados locais; não imprima
> segredos em logs/saídas. Ao terminar, atualize o status da fase neste
> arquivo e em `docs/SECURITY.md` se o controle mudou. Pare e peça confirmação
> se precisar de credencial, acesso ao dashboard ou se um item manual for
> pré-requisito (ex.: Fase 0).

---

## Fase 0 — Manual no Supabase/Vercel (pré-requisito das demais)

Nada de código. Fazer e registrar o resultado no fim do arquivo.

- [ ] **0.1 Chave atual.** Supabase → Project Settings → API Keys: copiar a
      publishable key atual. Comparar com `SUPABASE_ANON_KEY` no `.env`
      local e nas Environment Variables da Vercel (Production + Preview).
      Corrigir onde divergir. Critério: `GET <SUPABASE_URL>/auth/v1/health`
      com header `apikey: <chave>` responde `200`.
- [ ] **0.2 Prova do RLS.** Com a chave válida, rodar o teste anônimo (script
      descrito na Fase 5, ou `curl` manual) em todas as tabelas: esperado
      `200 []` em cada uma. Qualquer linha retornada = incidente (ver
      `docs/INCIDENT_RESPONSE.md`).
- [ ] **0.3 RLS no dashboard.** Table Editor: todas as tabelas de
      `data/supabase_schema.sql` + `routine_occurrences` com RLS habilitado.
      Advisors → Security: 0 tabelas sem RLS. Confirmar que
      `data/security_hardening_rls.sql` foi executado (e marcar o checklist em
      `docs/SECURITY_RLS_SETUP.md`).
- [ ] **0.4 Fechar cadastro.** Supabase → Authentication → Sign In / Providers:
      desabilitar "Allow new users to sign up" (ou restringir a allowlist do
      seu e-mail). Confirmar que o login por magic link e Google continuam
      funcionando para a sua conta.
- [ ] **0.5 MFA.** Ativar TOTP na sua conta Supabase; ativar 2FA na conta
      Google usada no OAuth; revisar sessões ativas.
- [ ] **0.6 Realtime.** Confirmar que as publicações do Realtime respeitam RLS
      (Supabase → Realtime → Policies/Publications) para `notes`, `routines`,
      `backlog`, `pages`, `day_moods`, `day_mood_history`, `projects`.
- [ ] **0.7 Rate limits do Auth.** Authentication → Rate Limits: revisar
      limites de e-mail/OTP; se cadastro ficar aberto, ativar CAPTCHA
      (Turnstile) e configurar.

**Aceite:** os 7 itens marcados com data e evidência (resposta HTTP, print ou
query) anexada ao final deste arquivo.

---

## Fase 1 — Higiene de auth e sessão (código)

Arquivos: `app/api/auth.ts`, `app/core/auth/AuthContext.tsx`,
`app/routes/auth/callback.tsx`, `app/routes.ts`, `app/routes/auth/migrar.tsx`,
`app/shared/utils/privacy.ts`, `tests/`.

- [ ] **1.1 `shouldCreateUser: false`** em `signInWithOtp`
      (`app/api/auth.ts`). Teste em `tests/` mockando o client (ou extrair a
      montagem das options para função pura em `app/shared/` e testar).
- [ ] **1.2 Limpar dados no logout.** Em `signOut`
      (`app/core/auth/AuthContext.tsx`), após sucesso do
      `signOutAuthUser()`, chamar `clearAgendaLocalData()`. Antes de
      implementar, verificar se há fluxo offline desejado: se sim, limpar só
      quando o usuário confirmar (ex.: modal "Sair e apagar dados deste
      aparelho?"), mantendo `UserMenu` com a confirmação. Cobrir com teste da
      função pura que decide `deveLimpar({ temSessaoRemota, confirmou })`.
      Critério: depois do logout, nenhuma chave `Agenda_*`/`notes_*` resta em
      `localStorage` (exceto `FIRST_VISIT_KEY`).
- [ ] **1.3 Validar redirect pós-auth.** Em `app/routes/auth/callback.tsx`,
      extrair `sanitizeInternalRedirect(next: string | null): string` para
      `app/shared/utils/` (ou domínio puro) que aceita só caminho interno:
      começa com `/`, não começa com `//`, não contém `\` nem esquema. Usar
      em `getRedirectTarget`. Testes: `/paginas`, `/2026-12-19` passam;
      `https://evil.com`, `//evil.com`, `/\evil.com`, `javascript:...` caem em
      `/`. Também envolver `decodeURIComponent(rawError)` em try/catch com
      fallback para o valor bruto.
- [ ] **1.4 Remover `auth/migrar` de produção.** Tirar a rota de
      `app/routes.ts` e apagar `app/routes/auth/migrar.tsx` (se ainda for
      necessária para uma migração pontual, mover para um script em
      `scripts/` fora do bundle; registrar no commit). Procurar referências
      com `grep -rn "migrar" app tests docs` e ajustar docs.
- [ ] **1.5 Sanitizar erros de auth** em qualquer rota restante: nunca
      exibir `error.message` cru (usar `sanitizeAuthError` em
      `app/shared/utils/authErrors.ts`).

**Aceite:** testes novos cobrindo 1.1–1.3 passam; `npm run validate` verde;
`grep -rn "migrar" app` vazio; nenhum `error.message` cru em rota de auth.

---

## Fase 2 — CSP endurecida e headers

Arquivos: `vercel.json`, `app/root.tsx`, teste novo em `tests/`.

- [ ] **2.1 Hash do script inline de tema.** O único `<script>` inline é o de
      `app/root.tsx` (`dangerouslySetInnerHTML`). Calcular o `sha256` do
      conteúdo exato (Base64) em tempo de build: criar
      `scripts/csp-hash.mjs` (ou plugin Vite) que lê o HTML gerado em
      `build/client/index.html`, extrai os scripts inline e emite os hashes;
      alternativa mais simples: manter o script inline como está e colocar
      `'sha256-...'` fixo no `vercel.json` com um teste que recalcula o hash
      do texto do script e falha se divergir. **Preferir o teste** para não
      acoplar build ao `vercel.json`.
- [ ] **2.2 Nova CSP** em `vercel.json`:
      `script-src 'self' 'sha256-<hash>'` (sem `'unsafe-inline'` e sem
      `'unsafe-eval'`); `style-src 'self' 'unsafe-inline'` (Tailwind/estilos
      dinâmicos — manter e documentar); `img-src 'self' data: blob: https:`;
      `connect-src 'self' https://<projeto>.supabase.co wss://<projeto>.supabase.co`;
      adicionar `object-src 'none'; frame-src 'none'; worker-src 'self';
      manifest-src 'self'`; manter `frame-ancestors 'none'; base-uri 'self';
      form-action 'self'; upgrade-insecure-requests`. Remover `*.supabase.in`.
      Trocar `<projeto>` pelo host real do Supabase (não é segredo — já está
      no bundle). Se o host variar por ambiente, usar env do Vercel ou
      documentar exceção.
- [ ] **2.3 Headers extras** (opcionais, avaliar): `Cross-Origin-Opener-Policy:
      same-origin`, `Cross-Origin-Resource-Policy: same-origin`,
      `X-DNS-Prefetch-Control: off`.
- [ ] **2.4 Verificar em produção** (após deploy): DevTools → Console sem
      erros de CSP; `curl -sI https://<domínio>` mostra a CSP nova; login
      Google, magic link, realtime e carregamento de fontes/imagens funcionam.
      Testar em `npm run dev` não cobre headers do Vercel — usar preview.

**Aceite:** teste de hash passa; CSP sem `unsafe-eval`; `connect-src` só o
projeto; checklist manual pós-deploy preenchido no fim deste arquivo.

---

## Fase 3 — Dependências e supply chain

Arquivos: `package.json`, `package-lock.json`, `.github/workflows/ci.yml`,
`.github/dependabot.yml`.

- [ ] **3.1 Atualizar `react-router` e `@react-router/*`** para 7.18.8+ (mesma
      versão em todos). Rodar `npm run validate`. Se houver breaking change
      de rota/loader, tratar em commit separado.
- [ ] **3.2 `npm audit fix`** (sem `--force`) para transitivas (`ws`, `vite`,
      `rollup`, `postcss`, `lodash`, `nanoid`, etc.). Reavaliar com
      `npm audit --omit=dev` (runtime) e `npm audit` (dev). Registrar antes/
      depois no commit ou neste arquivo.
- [ ] **3.3 Capacitor major.** `@capacitor/cli`/`android`/`ios` têm vuln
      crítica e fix em major 8.7.1. Como `android/` e `ios/` são gerados e
      `cap sync` mexe neles, **não fazer às cegas**: avaliar upgrade em
      branch separada, rodar `npm run build:cap` e smoke test no simulador;
      se não for possível agora, registrar exceção documentada e manter
      `@capacitor/cli` só em devDependencies (já está).
- [ ] **3.4 CI:** adicionar job `audit` em `.github/workflows/ci.yml`:
      `npm audit --omit=dev --audit-level=high` (falha em high/critical de
      runtime). Para devDependencies, rodar informativo ou com allowlist
      documentada. Pinar actions por SHA (checkout, setup-node) — usar
      `dependabot` para atualizar os SHAs.
- [ ] **3.5 Dependabot:** manter agrupamento; considerar `security-updates`
      fora do agrupamento para correções críticas saírem individualmente.
- [ ] **3.6 Branch protection** (manual, GitHub): exigir CI + Security scan
      verdes na `main`; deploy de produção só via `main`/tag `v*` (já é o
      gatilho em `deploy-vercel.yml`); exigir review para PRs (mesmo solo:
      útil contra push acidental).

**Aceite:** `npm audit --omit=dev --audit-level=high` sem saída de erro;
CI com job `audit`; `npm run validate` verde.

---

## Fase 4 — Guarda de segredo no bundle + testes de segurança

Arquivos: `scripts/check-bundle-secrets.mjs` (novo), `package.json`,
`.github/workflows/ci.yml`, `tests/`.

- [ ] **4.1 Script `scripts/check-bundle-secrets.mjs`:** lê `.env` (se
      existir) e procura os valores de `SUPABASE_SERVICE_ROLE_KEY`,
      `SUPABASE_SECRET_KEY`, `SESSION_SECRET`, `AGENDA_USER_ID`, `SMTP_PASS`
      em todos os arquivos de `build/`; também falha se achar strings
      `service_role`, `sb_secret_` em chunks JS. Ignora valores vazios e
      menores que 8 chars. Sai com código 1 e lista arquivo/chave (sem
      imprimir o valor). Roda só se `build/` existir.
- [ ] **4.2 Plugar no gate:** `"check:bundle-secrets": "node
      scripts/check-bundle-secrets.mjs"` e incluir após `build` no
      `validate`. Também rodar no CI depois do `Build`.
- [ ] **4.3 Teste do script** em `tests/check-bundle-secrets.test.js`: criar
      diretório temporário com build fake contendo um segredo → deve falhar;
      sem segredo → passa; chave pública (`SUPABASE_ANON_KEY`) no build →
      passa (é esperada).
- [ ] **4.4 Testes de sanitização de página:** ampliar
      `tests/page-content-sanitization.test.js` com payloads XSS:
      `<img src=x onerror=alert(1)>`, `<svg onload=...>`,
      `<a href="javascript:...">`, `<iframe>`, `<script>`, `<style>`,
      atributos `on*`, `data:` URL, mXSS (`<noscript><p title="</noscript>...">`).
      Critério: saída só contém `strong|em|u|br` e texto escapado.
- [ ] **4.5 Teste de `env.ts`:** garantir que `getEnv` nunca lê
      `SUPABASE_SERVICE_ROLE_KEY` e que `vite.config.ts` não o expõe (teste
      estático lendo o config: `envPrefix` não contém `SERVICE`).

**Aceite:** `npm run validate` inclui a checagem; testes novos passam; rodar
o script contra o build atual e obter verde (só `SUPABASE_URL` e
`SUPABASE_ANON_KEY` esperados no bundle).

---

## Fase 5 — Verificação de RLS reproduzível (script)

Arquivos: `scripts/check-rls-anon.mjs` (novo), `docs/SECURITY_RLS_SETUP.md`,
`package.json`.

- [ ] **5.1 Script `scripts/check-rls-anon.mjs`:** lê `SUPABASE_URL` e
      `SUPABASE_ANON_KEY` do `.env` (dotenv, sem imprimir a chave); faz
      `GET /rest/v1/<tabela>?select=*&limit=1` com `apikey` + `Authorization:
      Bearer <anon>` para cada tabela do schema; imprime só status e
      contagem; **falha (exit 1)** se alguma retornar linhas; falha se
      `401 Unregistered API key` (chave inválida — não é prova de RLS);
      sucesso quando todas retornam `200 []` ou `403/404` (tabela bloqueada).
      Tabelas: as de `data/supabase_schema.sql` + `routine_occurrences` +
      `projects`, `metas`, `welcome_onboarding`, `day_moods`,
      `day_mood_history`.
- [ ] **5.2 Script npm** `"check:rls": "node scripts/check-rls-anon.mjs"` —
      não colocar no `validate` (depende de rede/credencial), rodar sob
      demanda e no checklist de pré-deploy.
- [ ] **5.3 Teste** com servidor HTTP local fake (node:http) simulando
      respostas `[]`, `[linha]`, `401 Unregistered`, `403` → validar decisão
      do script (extrair `classifyTableResponse(status, body)` pura e testar).
- [ ] **5.4 Atualizar `docs/SECURITY_RLS_SETUP.md`:** substituir status
      "Pending" pelo resultado real da Fase 0, incluir o comando
      `npm run check:rls` como verificação pós-execução e a query de
      conferência.

**Aceite:** `npm run check:rls` com chave válida retorna verde; com chave
inválida falha explicando "chave inválida, RLS não verificado"; testes passam.

---

## Fase 6 — MCP e backups

Arquivos: `scripts/agenda-mcp.mjs`, `docs/MCP.md`, `config/env/.env.example*`,
`scripts/backup-agenda-data.mjs`, `docs/SECURITY.md`.

- [ ] **6.1 Default read-only.** Avaliar trocar o default de
      `AGENDA_READ_ONLY` para `true` no código (escrita só com
      `AGENDA_READ_ONLY=false` explícito) — atualizar `docs/MCP.md` e
      `.env.example`. Se a decisão for manter `false`, documentar o risco.
- [ ] **6.2 Log do MCP:** criar diretório com permissão `0700` e arquivo
      `0600` (hoje só `mkdirSync` default); podar entradas com mais de N dias
      (ex.: 90) na inicialização ou num script. Nunca logar conteúdo de nota.
- [ ] **6.3 Backup:** documentar restore passo a passo em `docs/SECURITY.md`
      ou novo `docs/BACKUP_RESTORE.md` (como importar JSON via Supabase/API,
      ordem das tabelas, validação). Recomendar criptografia (ex.: `age`) ou
      armazenamento privado; nunca commitar `backups/`. Adicionar opção
      `--encrypt` ou instrução manual; se manual, deixar claro no README do
      backup.
- [ ] **6.4 Teste de restore** (manual, documentado): restaurar um backup em
      projeto/branch separado ou validar contagem de linhas por tabela.

**Aceite:** docs atualizados; permissões do log conferidas (`ls -l`); restore
documentado com checklist testado.

---

## Fase 7 — Documentação de segurança e profissionalismo

Arquivos: `docs/SECURITY.md`, `docs/SECURITY_RLS_SETUP.md`,
`docs/INDEX_DOCUMENTATION.md`, `README.md`.

- [ ] **7.1 Reescrever `docs/SECURITY.md` para o estado real:** remover
      promessas que não existem (rate limiting, CORS, health endpoint) ou
      marcá-las como roadmap; fechar SEC-001 explicando que `passwordHash`
      só consta como menção no doc (sem dado no histórico) — ou, se houver
      dúvida, manter aberto com comando de verificação
      (`git log --all -S passwordHash`); atualizar tabela de vulnerabilidades
      com o resultado da Fase 3; documentar CSP nova, MFA, signup fechado,
      limpeza no logout, `check:rls` e `check:bundle-secrets`.
- [ ] **7.2 Checklist de pré-deploy** em `docs/SECURITY.md` com comandos reais:
      `npm run validate`, `npm run check:rls`, revisão de `npm audit`,
      conferência de headers pós-deploy.
- [ ] **7.3 README:** seção curta de segurança/privacidade (dados no Supabase
      do dono, RLS, sem telemetria), status do CI, como rodar local sem
      `.env` (modo localStorage). Opcional: `PRIVACY.md` curto (dados
      pessoais, exportação CSV, exclusão) — útil por ser app pessoal de
      humor/rotina.
- [ ] **7.4 Índice:** atualizar `docs/INDEX_DOCUMENTATION.md` se criar doc novo.
- [ ] **7.5 Profissional (opcional, fase separada):** monitoramento de erro
      sem PII (Sentry com scrubbing ou nenhum), release tags semver,
      changelog, revisão de acessibilidade (foco, contraste, ARIA), página
      404 já existe.

**Aceite:** `npm run docs:lint` verde; `docs/SECURITY.md` não cita controle
inexistente; checklist de pré-deploy executável.

---

## Ordem recomendada e dependências

1. **Fase 0** primeiro (sem ela, `check:rls` não prova nada e o app pode
   estar com chave errada em produção).
2. **Fase 1** e **Fase 4** podem andar em paralelo (baixo risco, alto ganho).
3. **Fase 2** depois da Fase 0 (precisa do host real do Supabase).
4. **Fase 3** isolada em commits próprios (mudança de lockfile).
5. **Fase 5** depois da Fase 0.
6. **Fase 6** e **Fase 7** por último (documentação consolida tudo).

Cada fase = 1 PR/commit(s) pequenos, `npm run validate` verde, status
atualizado neste arquivo.

## Registro de execução

| Fase | Data | Responsável | Evidência / commit |
|---|---|---|---|
| 0 | | | |
| 1 | | | |
| 2 | | | |
| 3 | | | |
| 4 | | | |
| 5 | | | |
| 6 | | | |
| 7 | | | |
