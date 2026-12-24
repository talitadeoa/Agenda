# Política de Segurança - Agenda

## Índice
1. [Visão Geral](#visão-geral)
2. [Modelo de Ameaças](#modelo-de-ameaças)
3. [Controles de Segurança Implementados](#controles-de-segurança-implementados)
4. [Checklist de Segurança](#checklist-de-segurança)
5. [Vulnerabilidades Conhecidas e Mitigações](#vulnerabilidades-conhecidas-e-mitigações)
6. [Resposta a Incidentes](#resposta-a-incidentes)
7. [Relatando Vulnerabilidades](#relatando-vulnerabilidades)

---

## Visão Geral

Este documento descreve as políticas, controles e procedimentos de segurança para o Agenda.

**Stack de Segurança:**
- **Autenticação**: Supabase Auth (OAuth2, Magic Link, Password)
- **Autorização**: Row Level Security (RLS) no PostgreSQL
- **Transporte**: TLS 1.3 via plataforma de deploy
- **Runtime**: Execução em ambiente gerenciado com princípio de menor privilégio

---

## Modelo de Ameaças

### Ativos Protegidos
| Ativo | Classificação | Impacto se Comprometido |
|-------|---------------|------------------------|
| Dados de usuários (notas, backlog) | Confidencial | Alto - Privacidade |
| Credenciais de autenticação | Crítico | Crítico - Acesso total |
| Sessões de usuário | Sensível | Alto - Impersonação |
| Configurações da aplicação | Interno | Médio - DoS/Misconfiguration |

### Vetores de Ataque Considerados
1. **XSS** - Injeção de scripts via input do usuário
2. **CSRF** - Ações não autorizadas em nome do usuário
3. **SQLi** - Injeção SQL (mitigado por Supabase RLS + prepared statements)
4. **Broken Auth** - Bypass de autenticação
5. **SSRF** - Server-side request forgery
6. **Supply Chain** - Dependências ou artefatos comprometidos

---

## Controles de Segurança Implementados

### 1. Autenticação & Sessão
- ✅ Supabase Auth com tokens JWT
- ✅ Sessões com refresh automático
- ✅ Logout centralizado
- ⚠️ **Recomendação**: Adicionar MFA (2FA)

### 2. Autorização
- ✅ Row Level Security (RLS) em todas as tabelas
- ✅ Políticas `auth.uid() = user_id` para isolamento
- ✅ Tabelas sensíveis (session, account) bloqueadas para clients

### 3. Transporte
- ✅ HTTPS forçado (HSTS)
- ✅ TLS 1.3
- ✅ Certificados válidos no domínio de produção

### 4. Headers de Segurança
```
Strict-Transport-Security: max-age=63072000; includeSubDomains; preload
X-Content-Type-Options: nosniff
X-Frame-Options: DENY
Referrer-Policy: strict-origin-when-cross-origin
Permissions-Policy: camera=(), microphone=(), geolocation=()
Content-Security-Policy: [veja vercel.json]
```

### 5. Input Validation
- ✅ Sanitização de NoteBlock, BacklogItem, Page, Routine via `validation.ts`
- ✅ UUID validation antes de persistência
- ✅ Editores usam `textContent` (não `innerHTML`) - sem risco XSS

### 6. Runtime Security
- ✅ Princípio de menor privilégio no ambiente de execução
- ✅ Dependências rastreadas e revisadas periodicamente
- ✅ Build reproduzível via pipeline de CI

### 7. Secrets Management
- ✅ Variáveis sensíveis via `.env` files (não versionados)
- ✅ Secrets do CI via GitHub Secrets
- ⚠️ **Recomendação**: Migrar para secrets manager em produção

### 8. Logging
- ✅ Logger com supressão de dados sensíveis em prod (`logger.ts`)
- ✅ Logs da plataforma de deploy habilitados
- ✅ Correlação de incidentes com histórico de deploy

---

## Checklist de Segurança

### Pré-Deploy
- [ ] Todas as variáveis de ambiente configuradas
- [ ] Secrets não estão em arquivos versionados
- [ ] `pnpm audit` sem vulnerabilidades críticas/altas
- [ ] Dependências escaneadas no pipeline de CI
- [ ] RLS habilitado em todas as tabelas Supabase
- [ ] CSP headers configurados
- [ ] CORS configurado (apenas origens confiáveis)

### Pós-Deploy
- [ ] HTTPS funcionando (verificar certificado)
- [ ] Headers de segurança ativos (use securityheaders.com)
- [ ] Health endpoint respondendo
- [ ] Logs sendo coletados
- [ ] Backup automático configurado
- [ ] Alertas de uptime configurados

### Manutenção Regular
- [ ] Atualizar dependências (semanal)
- [ ] Revisar logs de acesso (semanal)
- [ ] Testar restore de backup (mensal)
- [ ] Revisar acessos/permissões (mensal)
- [ ] Rotacionar secrets (trimestral)

---

## Vulnerabilidades Conhecidas e Mitigações

### P0 - Crítico

| ID | Descrição | Status | Mitigação |
|----|-----------|--------|-----------|
| SEC-001 | `data/planner-data.json` expôs `passwordHash` em dado local | ⚠️ PARCIAL | Hash removido e arquivo adicionado ao `.gitignore`; falta saneamento do histórico Git |

### P1 - Alto

| ID | Descrição | Status | Mitigação |
|----|-----------|--------|-----------|
| SEC-003 | Sem rate limiting na aplicação | ⚠️ ABERTO | Implementar rate limiting na borda (WAF/edge middleware) |

### P2 - Médio

| ID | Descrição | Status | Mitigação |
|----|-----------|--------|-----------|
| SEC-004 | CSP permite 'unsafe-inline' e 'unsafe-eval' | ✅ Mitigado parcialmente | Necessário para React; usar nonces se possível |
| SEC-005 | Sem MFA/2FA disponível | ⚠️ ABERTO | Habilitar no Supabase Auth |

---

## Resposta a Incidentes

### Níveis de Severidade
- **SEV1**: Breach de dados, RCE, acesso não autorizado
- **SEV2**: DoS, vulnerabilidade exploitable, downtime
- **SEV3**: Vulnerabilidade não explorada, degradação de serviço
- **SEV4**: Bug de segurança menor, melhoria

### Procedimento
1. **Identificar**: Confirmar o incidente
2. **Conter**: Isolar sistemas afetados
3. **Erradicar**: Remover a causa raiz
4. **Recuperar**: Restaurar operações normais
5. **Documentar**: Post-mortem em 48h

### Contatos de Emergência
- **Security Lead**: [definir]
- **On-call**: [definir]

---

## Relatando Vulnerabilidades

Se você descobriu uma vulnerabilidade de segurança:

1. **NÃO** abra uma issue pública
2. Envie email para: [security@seu-dominio.com]
3. Inclua:
   - Descrição da vulnerabilidade
   - Passos para reproduzir
   - Impacto potencial
   - Sugestão de correção (se houver)

Respondemos em até 48 horas úteis.

---

*Última atualização: 2026-02-11*
