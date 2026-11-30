# RLS Security Hardening Setup

## Status: ⏳ Pending Execution

Este documento rastreia a execução da migration `security_hardening_rls.sql`.

### O que faz:
- ✅ Ativa RLS nas tabelas de auth: `user`, `session`, `account`, `verification`
- ✅ Revoga acesso anônimo/autenticado em tabelas sensíveis
- ✅ Cria políticas RLS strict-mode (apenas service_role pode acessar backend)
- ✅ Permite usuários autenticados ler/editar apenas seu próprio registro

### Como executar:

**Opção 1: Supabase Dashboard (Recomendado)**
1. Abra https://app.supabase.com
2. Selecione seu projeto
3. Vá para `SQL Editor` → `New Query`
4. Cole o conteúdo de `security_hardening_rls.sql`
5. Clique em `Run`
6. Verifique se rodou sem erros

**Opção 2: Supabase CLI**
```bash
supabase db push --remote
```

### Verificação pós-execução:

Após rodar, confirme que as policies foram criadas:
```sql
SELECT tablename, policyname, cmd, qual FROM pg_policies 
WHERE schemaname = 'public' AND tablename IN ('user','session','account','verification')
ORDER BY tablename;
```

**Resultado esperado:** Deve listar ~16 policies:
- 4 policies para `user` (select_own, update_own, insert_deny, delete_deny)
- 4 policies para `session` (deny_all_*)
- 4 policies para `account` (deny_all_*)
- 4 policies para `verification` (deny_all_*)

### ✅ Checklist de Conclusão:

- [ ] SQL executado no Supabase
- [ ] Query de verificação rodou e mostrou 16 policies
- [ ] Nenhum erro de permissão ao rodar
- [ ] Atualizar status aqui quando confirmado

---

**Último atualizado:** 5 de fevereiro de 2026
**Criado por:** Copilot (refactoring de segurança)
