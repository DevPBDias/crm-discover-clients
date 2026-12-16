# Roadmap — LeadHunter AI

6 sprints de 2 semanas cada. Total estimado: 12 semanas.

---

## Sprint 1 — Fundação
**Semanas 1–2**

### Objetivos

Ter o projeto Next.js configurado, banco de dados criado com schema completo, autenticação funcionando, layout base navegável e dashboard com empty states para todas as métricas.

### Entregas

**Setup do projeto**
- Criar projeto Next.js 15 com App Router e TypeScript strict
- Configurar Tailwind CSS v4 com tokens de design e variáveis CSS customizadas
- Instalar e configurar Shadcn UI com tema personalizado (paleta do produto)
- Configurar ESLint, Prettier e tsconfig strict
- Criar estrutura de pastas completa conforme `docs/architecture.md`
- Configurar `.env.example` e `.env.local`
- Configurar Supabase CLI e vincular ao projeto

**Banco de dados**
- Criar todas as migrations conforme `docs/database-schema.md` (17 tabelas + enums + funções + triggers)
- Habilitar extensões: uuid-ossp, pgcrypto, pg_trgm, unaccent, pgmq
- Criar filas pgmq: business_discovery, website_analysis, ai_qualification, message_processing, proposal_generation
- Configurar todas as políticas RLS
- Criar tipos TypeScript derivados do schema (pode usar `supabase gen types typescript`)

**Autenticação**
- Configurar Supabase Auth com magic link
- Criar páginas `/login` e `/register`
- Implementar middleware de proteção de rotas autenticadas
- Implementar trigger `handle_new_user()` → criação automática de profile
- Criar página de onboarding básica (completar nome e dados da empresa)

**Layout base**
- Criar Shell de layout (sidebar + header + área de conteúdo)
- Sidebar com todos os itens de navegação e ícones Lucide
- Header com avatar do usuário, dropdown de perfil e logout
- Layout responsivo (sidebar colapsável em mobile)
- Loading states com skeletons na sidebar

**Dashboard**
- Página `/dashboard` com todos os cards de métricas
- Empty states elaborados para todos os cards (sem dados ainda)
- Cards: total empresas, leads analisados, oportunidades altas, contatos autorizados, conversas ativas, propostas enviadas, negócios fechados, faturamento potencial, faturamento realizado
- Seções: "Atividades recentes" (empty state) e "Próximos follow-ups" (empty state)
- Gráfico placeholder de evolução comercial (Recharts com empty state)

**Serviços base**
- `src/services/supabase/server.ts` — cliente server-side (service role)
- `src/services/supabase/client.ts` — cliente browser (anon key)
- `src/services/ai/factory.ts` — factory de provedores de IA
- `src/lib/errors/` — tipos e handler centralizado de erros
- `src/lib/utils/` — funções utilitárias (cn, formatters de moeda/data)

### Critérios de Aceitação

- [ ] Login via magic link funciona end-to-end
- [ ] Profile criado automaticamente após primeiro login
- [ ] Rotas protegidas redirecionam para `/login` sem sessão
- [ ] Layout responsivo funciona em mobile (375px) e desktop (1440px)
- [ ] Todos os cards do dashboard exibem empty state correto
- [ ] Build sem erros de TypeScript (`tsc --noEmit` passa)
- [ ] Nenhuma chave secreta com prefixo `NEXT_PUBLIC_`
- [ ] Migrations aplicadas com sucesso no Supabase

### Dependências

- Conta Supabase criada (plano Free ou Pro)
- Conta Vercel vinculada ao repositório
- Node.js 20+ e pnpm instalados

---

## Sprint 2 — Prospecção e Cadastro
**Semanas 3–4**

### Objetivos

Central de prospecção funcionando com integração Google Places, empresas salvas no banco com deduplicação, histórico de pesquisas consultável.

### Entregas

**Integração Google Places API**
- `src/services/google-places/client.ts` — cliente da API com retry e error handling
- Endpoint Text Search (New) com todos os campos permitidos nos termos
- Endpoint Place Details (New) para enriquecimento
- Atribuição "Powered by Google" em todos os componentes que exibem dados do Places
- Respeitando termos: Place ID salvo, dados voláteis não persistidos

**Central de Prospecção (`/prospecting`)**
- Formulário de pesquisa completo: país, estado, cidade, segmento, palavra-chave, raio, fonte, max resultados
- Salvamento de pesquisas favoritas
- Validação com Zod + React Hook Form

**Processamento assíncrono via pgmq**
- Worker `jobs/business-discovery/` que faz dequeue e processa
- Route Handler `/api/cron/business-discovery` para o scheduler da Vercel
- Enqueue via Server Action ao submeter formulário
- Status em tempo real via Supabase Realtime (pending → running → completed)
- Barra de progresso ou spinner na UI enquanto job processa

**Listagem de empresas (`/leads`)**
- Tabela com colunas: nome, categoria, cidade, site, oportunidade, estágio, data
- Filtros: cidade, estado, categoria, estágio CRM, oportunidade
- Ordenação por qualquer coluna
- Paginação server-side (50 registros por página)
- Busca por nome
- Ação "Ver detalhes" → página `/leads/[id]`

**Cadastro manual de empresa**
- Modal ou página `/leads/new`
- Formulário com todos os campos de `businesses`
- Validação completa com Zod
- Normalização automática de telefone e domínio

**Deduplicação**
- Algoritmo das 4 etapas conforme `docs/business-rules.md`
- Card de "Revisão necessária" no dashboard quando `review_needed = TRUE`
- Interface de comparação lado a lado para revisar duplicatas suspeitas

**Histórico de pesquisas**
- Listagem de jobs anteriores com status, parâmetros e resultados
- Capacidade de repetir uma pesquisa

### Critérios de Aceitação

- [ ] Pesquisa retorna empresas do Google Places corretamente
- [ ] Dados respeitam termos do Google Places (Place ID salvo, sem fotos/reviews)
- [ ] "Powered by Google" visível em componentes com dados do Places
- [ ] Duplicatas por domínio/telefone/Place ID são detectadas automaticamente
- [ ] Jobs de pesquisa executam em background sem bloquear a UI
- [ ] Listagem de empresas filtra e pagina corretamente
- [ ] Cadastro manual funciona com validação

### Dependências

- Sprint 1 completo
- `GOOGLE_PLACES_API_KEY` configurada com Places API (New) habilitada

---

## Sprint 3 — Análise e Qualificação
**Semanas 5–6**

### Objetivos

Website Analyzer funcionando para todas as empresas, IA qualificando leads com score calculado, oportunidades visíveis na interface.

### Entregas

**Website Analyzer**
- `src/services/website-analyzer/` — serviço de análise
- Verificação HTTP: status code, HTTPS, certificado SSL, redirects
- Integração PageSpeed Insights API: performance, SEO, accessibility, best-practices scores
- Detecção de elementos: formulário de contato, link WhatsApp, telefone visível, endereço visível
- Worker `jobs/website-analysis/` com processamento assíncrono
- Enfileiramento automático após descoberta de empresa com site

**Scoring de oportunidade**
- Implementar algoritmo determinístico conforme `docs/business-rules.md`
- Fatores: site ausente/ruim, sem HTTPS, sem responsividade, SEO fraco, sem formulário, sem WhatsApp link, etc.
- Cálculo de `opportunity_score` (0–100) e `opportunity_level` (low/medium/high)
- Atualização automática de `businesses.opportunity_score` após análise

**Qualificação por IA**
- Implementar `OpenAIProvider`, `AnthropicProvider`, `GoogleAIProvider` conforme `docs/ai-system.md`
- Implementar agente `LeadQualifier` com schema Zod de saída
- Worker `jobs/ai-qualification/` que processa após website_analysis
- Registro obrigatório em `ai_interactions` com tokens e custo
- Alerta de custo diário quando `AI_DAILY_COST_ALERT_USD` é excedido

**Lead Intelligence (`/leads/[id]`)**
- Página de detalhe completa da empresa
- Score visual com gráfico radar dos 6 dimensões
- Lista de oportunidades identificadas pela IA
- Raciocínio da IA em linguagem natural
- Histórico de análises anteriores
- Sugestão de abordagem comercial

**Filtros avançados na listagem**
- Filtrar por `opportunity_level` (high/medium/low)
- Filtrar por `website_status` (found/not_found/etc.)
- Filtrar por score mínimo/máximo

### Critérios de Aceitação

- [ ] Análise executa em background para todos os sites com URL
- [ ] Score calculado para todas as empresas analisadas (mínimo 48h após discovery)
- [ ] IA retorna JSON válido que passa validação Zod
- [ ] Custo registrado em `ai_interactions` para toda chamada
- [ ] Página de detalhe exibe todas as informações da análise
- [ ] `chave PageSpeed` configurada (ou fallback sem chave funciona)

### Dependências

- Sprint 2 completo
- Chave de IA configurada (`OPENAI_API_KEY` ou alternativa)
- `PAGESPEED_API_KEY` (opcional, sem chave usa 25k/dia gratuitos)

---

## Sprint 4 — CRM e Propostas
**Semanas 7–8**

### Objetivos

CRM Kanban funcional com drag-and-drop, propostas geradas por IA com aprovação obrigatória, assistente comercial disponível, agenda de follow-ups.

### Entregas

**CRM Kanban (`/crm`)**
- Visualização Kanban com colunas para cada `crm_stage`
- Cards com: nome da empresa, oportunidade, score, último contato
- Drag-and-drop entre colunas (usando `@dnd-kit/core`)
- Persistência de mudança de estágio via Server Action
- Filtros: por período, por oportunidade mínima
- Contador de itens por coluna
- Valor potencial agregado por coluna

**Tabela de leads avançada (`/leads`)**
- Filtros avançados combinados
- Ação em massa (mover estágio, adicionar tag)
- Exportação para CSV

**Página de detalhe completa (`/leads/[id]`)**
- Timeline de atividades (notas, ligações, e-mails, mudanças de estágio)
- Widget de notas com tipos (geral, ligação, reunião, e-mail, WhatsApp)
- Widget de atividades com criação de follow-up
- Análise do site com todos os dados do WebsiteAnalyzer
- Score com raciocínio da IA
- Assistente comercial: botão "Consultar IA" abre drawer com sugestões
- Histórico de propostas vinculadas

**Assistente Comercial**
- Implementar agente `CommercialAssistant` conforme `docs/ai-system.md`
- Drawer deslizante com contexto da negociação
- Input para pergunta contextual ao assistente
- Histórico de consultas da sessão

**Propostas (`/proposals`)**
- Listagem de propostas com status e valor
- Gerador de proposta: formulário → chama `ProposalGenerator` IA
- Editor de proposta (revisar e editar antes de aprovar)
- Fluxo de aprovação: botão "Aprovar" muda `approved_by_user = true`
- Envio bloqueado enquanto `approved_by_user = false`
- Geração de PDF (usando `@react-pdf/renderer` ou similar)
- Upload do PDF para Supabase Storage

**Atividades e Follow-ups**
- Formulário de criação de atividade (tipo, título, prazo, prioridade)
- Lista de follow-ups pendentes no dashboard
- Marcar como concluído
- Alerta visual quando prazo está próximo (< 24h)

### Critérios de Aceitação

- [ ] Kanban persiste mudanças de estágio imediatamente
- [ ] Proposta gerada por IA tem `status = 'pending_approval'` automaticamente
- [ ] Envio de proposta bloqueado sem aprovação explícita do usuário
- [ ] PDF gerado e acessível via Supabase Storage
- [ ] Follow-ups aparecem no dashboard na seção "Próximos follow-ups"
- [ ] Assistente comercial retorna JSON válido via LeadQualificationOutputSchema

### Dependências

- Sprint 3 completo
- `@dnd-kit/core` instalado e compatível com React 19

---

## Sprint 5 — WhatsApp
**Semanas 9–10**

### Objetivos

Integração WhatsApp completa funcionando: recebimento de mensagens em tempo real, caixa de entrada com três modos, gestão de opt-in/opt-out, templates aprovados.

### Entregas

**Configuração do webhook**
- Painel em `/settings/integrations/whatsapp`
- Formulário para configurar `WHATSAPP_PHONE_NUMBER_ID`, `ACCESS_TOKEN`, `APP_SECRET`, `VERIFY_TOKEN`
- Botão "Testar webhook" que verifica a configuração
- Status de conexão em tempo real

**Webhook handler**
- Route Handler `POST /api/webhooks/whatsapp`
- Validação de assinatura HMAC-SHA256 (ver `docs/security.md`)
- Enqueue imediato em pgmq (retorno 200 em < 500ms)
- Route Handler `GET /api/webhooks/whatsapp` para verificação do webhook

**Worker de mensagens**
- Worker `jobs/message-processing/` completo
- Parsear payload da Meta (mensagens, status updates, opt-out keywords)
- Deduplicação por `wa_message_id`
- Atualização de `session_expires_at` ao receber inbound
- Detecção de opt-out por palavras-chave (STOP, PARE, CANCELAR, etc.)
- Processamento dos três modos (manual, assistido, automático)
- Triggers de escalação no modo automático

**Caixa de entrada (`/conversations`)**
- Lista de conversas com preview da última mensagem
- Badge de não lidas
- Indicador de status da janela de 24h (verde/amarelo/vermelho)
- Indicador de modo (manual/assistido/automático)
- Busca por nome ou número

**Interface de chat (`/conversations/[id]`)**
- Histórico de mensagens estilo WhatsApp Web (bolhas, timestamps, status)
- Status de entrega (enviado/entregue/lido) com ícones
- Input de texto com envio por Enter
- Botão de envio bloqueado quando janela expirou (mostra templates)
- Sugestão da IA em destaque (modo assistido)
- Botão "Sugerir resposta" (modo manual)
- Seletor de modo (manual/assistido/automático)
- Alerta de escalação quando bot escala para humano

**Atualização em tempo real**
- Supabase Realtime subscription para `messages` por `conversation_id`
- Supabase Realtime subscription para `conversations` por `user_id`
- Novas mensagens aparecem instantaneamente sem refresh

**Envio de mensagens**
- Verificação de suppression_list antes de qualquer envio
- Verificação de janela de 24h antes de qualquer envio
- Envio de texto (sessão aberta)
- Envio de template com preenchimento de variáveis (janela expirada)
- Tracking de status via webhook status updates

**Opt-in e Opt-out**
- Registro automático de opt-in implícito (primeira mensagem inbound)
- Processamento automático de opt-out por palavras-chave
- Envio automático de confirmação de opt-out
- Interface para ver e gerenciar suppression_list em `/settings/suppression`

### Critérios de Aceitação

- [ ] Webhook validado pela Meta com sucesso
- [ ] Mensagens recebidas aparecem na interface em < 2 segundos
- [ ] Opt-out processa imediatamente e bloqueia envios futuros
- [ ] Modo automático escala para humano nos 6 triggers definidos
- [ ] Janela de 24h rastreada e exibida corretamente
- [ ] Sugestão de IA gerada automaticamente no modo assistido (< 5s após receber mensagem)
- [ ] Nenhuma mensagem enviada para número na suppression_list

### Dependências

- Sprint 4 completo
- Conta Meta Business verificada
- Número WhatsApp Business dedicado (não em uso pessoal)
- App Meta aprovado com produto WhatsApp configurado
- Template `optout_confirmation` submetido e aprovado pela Meta

---

## Sprint 6 — Finalização e Deploy
**Semanas 11–12**

### Objetivos

Métricas completas, auditoria de segurança, otimização de performance, deploy em produção, monitoramento configurado.

### Entregas

**Página de Indicadores Comerciais (`/analytics`)**
- Gráfico de evolução do funil (leads por estágio ao longo do tempo) — Recharts BarChart
- Taxa de conversão por estágio (new → analyzed → qualified → ...)
- Faturamento potencial (soma dos valores das propostas em aberto)
- Faturamento realizado (soma das propostas `accepted`)
- Custo de IA por período (soma de `ai_interactions.cost_usd`)
- Top 5 segmentos com mais oportunidades
- Tempo médio por estágio
- Filtro por período (7d, 30d, 90d, personalizado)

**Dashboard — completar métricas reais**
- Substituir todos os empty states por dados reais onde existem dados
- Conectar cards às queries reais do banco
- Próximos follow-ups: lista das 5 próximas atividades não concluídas

**Auditoria de segurança**
- Executar query de verificação de RLS (todas as tabelas têm políticas?)
- Verificar se há variáveis `NEXT_PUBLIC_` com valores secretos
- Testar proteção SSRF com URLs de redes privadas
- Verificar validação de assinatura do webhook com payload inválido
- Revisar todos os formulários: validação Zod em 100% dos campos

**Testes end-to-end das rotas críticas**
- Login → redirect para dashboard
- Criar pesquisa → job enfileirado → job processado → empresa salva
- Empresa com site → análise executada → score calculado
- Proposta gerada por IA → não pode ser enviada sem aprovação
- Webhook WhatsApp com opt-out → supressão imediata

**Otimização de performance**
- Auditar bundle size com `@next/bundle-analyzer`
- Verificar queries N+1 nas listagens (usar joins ou batch queries)
- Configurar `next/image` para imagens de avatares
- Verificar cache de queries TanStack Query
- Lazy loading de módulos pesados (Recharts, PDF renderer)

**CI/CD e Deploy**
- Configurar variáveis de ambiente na Vercel (prod + preview)
- Configurar domínio personalizado na Vercel
- Habilitar deploy automático na branch `main`
- Configurar cron jobs da Vercel para workers (ou pg_cron)

**Monitoramento**
- Configurar Sentry (erro tracking)
- Configurar alertas de erro por e-mail
- Dashboard de logs básico: erros de jobs, erros de API, chamadas de IA

**Documentação de operação**
- `docs/runbook.md` — como reiniciar jobs travados, como rotacionar chaves, como processar solicitações LGPD
- README atualizado com instruções de produção

### Critérios de Aceitação

- [ ] Lighthouse score ≥ 80 na página `/dashboard` (mobile e desktop)
- [ ] 100% das tabelas com RLS habilitado e políticas configuradas
- [ ] Build de produção sem `TypeScript errors` e sem `ESLint errors`
- [ ] Deploy automático funciona ao fazer push na `main`
- [ ] Sentry configurado e capturando erros em produção
- [ ] Nenhuma chave secreta exposta no bundle JavaScript
- [ ] Todos os workers de jobs funcionando via cron

### Dependências

- Sprint 5 completo
- Domínio personalizado comprado e configurado
- Conta Sentry criada (plano Free suficiente)
- Conta Vercel Pro (se necessário para cron jobs com frequência maior)
