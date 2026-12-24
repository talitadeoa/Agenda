# Plano de resposta a incidentes

## 1. Acao imediata (5-10 min)

### App indisponivel

```bash
# 1) Verificar ultimo deploy e commits recentes
git log --oneline -10

# 2) Validar build local rapidamente
pnpm run build

# 3) Validar testes de regressao
pnpm test
```

### Supabase indisponivel

```bash
# 1) Verificar status oficial
# https://status.supabase.com

# 2) Testar conectividade do projeto
curl -I https://SEU_PROJETO.supabase.co

# 3) Confirmar variaveis de ambiente
cat .env
# modelo canonico: config/env/.env.example
```

## 2. Checklist pos-incidente

- [ ] Servico restaurado
- [ ] Causa raiz registrada
- [ ] Impacto em usuarios documentado
- [ ] Acao preventiva definida
- [ ] Teste de regressao adicionado (quando aplicavel)

## 3. Comunicacao

- Avisar stakeholders com horario de inicio/fim e impacto.
- Registrar timeline curta (deteccao, mitigacao, recuperacao).
- Abrir tarefa de follow-up para evitar recorrencia.

## 4. Prevencao

- Rodar `pnpm run validate` antes de merge na `main/master`.
- Manter documentacao sincronizada com o que realmente existe na branch.
- Evitar dependencias operacionais fora do fluxo principal do app.
