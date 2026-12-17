# Runbook de Operação — LeadHunter AI

Guia operacional para manutenção, incidentes, rotação de chaves e conformidade LGPD em produção.

---

## 1. Saúde e Monitoramento

- **Health Check:** `GET /api/health` retorna o status das integrações configuradas (sem expor valores secretos).
- **Alertas de Custo de IA:** Configure `AI_DAILY_COST_ALERT_USD` no ambiente; quando ultrapassado, um warning é emitido nos logs e todas as chamadas ficam registradas em `ai_interactions`.

---

## 2. Reiniciar Jobs Travados (`search_jobs`)

Se uma pesquisa ficar presa em `running` por queda de função serverless:

```sql
UPDATE public.search_jobs
SET status = 'pending',
    error_message = 'Reenfileirado manualmente'
WHERE status = 'running'
  AND started_at < NOW() - INTERVAL '15 minutes';
```

Para reprocessar manualmente os cron workers:
- `GET /api/cron/business-discovery` (com header `Authorization: Bearer <CRON_SECRET>`)
- `GET /api/cron/website-analysis`
- `GET /api/cron/ai-qualification`

---

## 3. Rotação de Chaves e Segredos

1. Atualize a variável no painel da Vercel (Production e Preview) e faça Redeploy:
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `GOOGLE_PLACES_API_KEY`
   - `OPENAI_API_KEY` / `ANTHROPIC_API_KEY` / `GOOGLE_AI_API_KEY`
   - `WHATSAPP_ACCESS_TOKEN` / `WHATSAPP_APP_SECRET` / `WHATSAPP_WEBHOOK_VERIFY_TOKEN`
   - `CRON_SECRET`
2. Nunca utilize o prefixo `NEXT_PUBLIC_` para chaves privadas. Apenas `NEXT_PUBLIC_SUPABASE_URL` e `NEXT_PUBLIC_SUPABASE_ANON_KEY` são públicas.

---

## 4. Solicitações LGPD (Opt-out & Exclusão)

- **Opt-out imediato:** mensagens com palavras-chave (`STOP`, `PARE`, `CANCELAR`, etc.) inserem automaticamente o contato em `suppression_list` e fecham a conversa.
- **Gestão manual:** acesse `/settings/suppression` para adicionar telefone, e-mail ou WhatsApp ID à lista de supressão.
- **Exclusão de dados de lead:** remova o registro em `businesses` (as tabelas filhas possuem `ON DELETE CASCADE`), mantendo apenas o identificador mínimo em `suppression_list` para evitar recontato futuro.
