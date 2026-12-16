# Integrações — LeadHunter AI

---

## 1. Google Places API

### Obtendo credenciais

1. Acesse [console.cloud.google.com](https://console.cloud.google.com)
2. Crie um projeto ou selecione um existente
3. Em **APIs & Services > Library**, habilite:
   - **Places API (New)** — versão atual recomendada
   - **Maps JavaScript API** — se for exibir mapa no frontend
4. Em **APIs & Services > Credentials**, clique **Create Credentials > API Key**
5. Clique na chave criada e adicione restrições:
   - **Application restrictions**: HTTP referrers (para frontend) ou IP addresses (para backend)
   - **API restrictions**: Restringir às APIs habilitadas acima
6. Copie a chave para `GOOGLE_PLACES_API_KEY` no `.env.local`

### Termos de Uso Críticos

A Google Places API tem restrições específicas que o sistema deve respeitar:

**Proibido:**
- Armazenar dados de Places em banco de dados permanente (exceto Place ID)
- Exibir dados de Places em aplicação sem o logo "Powered by Google"
- Usar dados de Places para alimentar outro banco de dados ou diretório
- Compartilhar ou revender dados de Places
- Scraping ou automação não autorizada

**Permitido:**
- Armazenar Place ID indefinidamente para referência
- Exibir dados de Places em tempo real com atribuição adequada
- Usar dados de Places para enriquecer a experiência do usuário dentro do aplicativo

### Endpoints utilizados

#### Text Search (New)

```
POST https://places.googleapis.com/v1/places:searchText
```

Usado para buscar empresas por segmento e localização.

```json
{
  "textQuery": "clínicas odontológicas em Palmas TO",
  "locationBias": {
    "circle": {
      "center": { "latitude": -10.1689, "longitude": -48.3317 },
      "radius": 5000
    }
  },
  "maxResultCount": 20,
  "languageCode": "pt-BR"
}
```

**Campos disponíveis (FieldMask):** `places.id,places.displayName,places.formattedAddress,places.nationalPhoneNumber,places.websiteUri,places.primaryType,places.rating,places.userRatingCount`

#### Place Details (New)

```
GET https://places.googleapis.com/v1/places/{place_id}
```

Usado para obter detalhes adicionais de um lugar específico.

**Campos disponíveis:** `id,displayName,formattedAddress,nationalPhoneNumber,internationalPhoneNumber,websiteUri,regularOpeningHours,primaryType,types`

### Limites e Custos Estimados

| Endpoint | Preço por 1.000 requisições | Nível gratuito/mês |
|---|---|---|
| Text Search (Basic) | $17.00 | $200 de crédito |
| Place Details (Basic) | $17.00 | — |
| Place Details (Advanced) | $25.00 | — |

Para o MVP com ~50 pesquisas/mês e ~500 Place Details, o custo estimado fica abaixo do crédito gratuito de $200.

### Estratégia de uso no sistema

```
Usuário pesquisa → Text Search (ao vivo) → Resultados exibidos com "Powered by Google"
                                          → Usuário confirma → Place ID salvo no banco
                                          → Place Details consultado → dados voláteis
                                            preenchem formulário temporariamente
                                          → Usuário revisa e confirma → dados ficam no banco
                                            (origem: usuário, não Google)
```

Dados salvos em `businesses` têm `data_source = 'google_places'` e `data_source_detail = place_id` como rastreabilidade. O dado final pertence ao registro do usuário, não ao Google.

---

## 2. WhatsApp Business Cloud API (Meta)

### Pré-requisitos

1. **Conta Meta Business** verificada em [business.facebook.com](https://business.facebook.com)
2. **Número de telefone dedicado** (não pode ser número pessoal em uso no WhatsApp)
3. **App Meta for Developers** criado em [developers.facebook.com](https://developers.facebook.com)
4. **Produto WhatsApp** adicionado ao app
5. App aprovado pela Meta (pode levar dias úteis)

### Configuração do Webhook

No painel do app Meta, em **WhatsApp > Configuration**:

**Webhook URL:** `https://seu-dominio.vercel.app/api/webhooks/whatsapp`

**Verify Token:** qualquer string segura que você define (armazenar em `WHATSAPP_WEBHOOK_VERIFY_TOKEN`)

**Webhook Fields a subscrever:**
- `messages` — mensagens recebidas e status de entrega
- `message_template_status_update` — mudanças no status de aprovação de templates

### Verificação do Webhook (GET)

Quando a Meta verifica o webhook, envia um GET com:
- `hub.mode = 'subscribe'`
- `hub.verify_token` = o token que você definiu
- `hub.challenge` = número aleatório para echo

```typescript
// src/app/api/webhooks/whatsapp/route.ts
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const mode = searchParams.get('hub.mode');
  const token = searchParams.get('hub.verify_token');
  const challenge = searchParams.get('hub.challenge');

  if (mode === 'subscribe' && token === process.env.WHATSAPP_WEBHOOK_VERIFY_TOKEN) {
    return new Response(challenge, { status: 200 });
  }
  return new Response('Forbidden', { status: 403 });
}
```

### Tipos de Mensagens

**Mensagens de sessão** (janela de 24h aberta):
- Texto, imagem, documento, áudio, vídeo
- Reações, respostas (reply)
- Sem custo adicional na janela de 24h

**Mensagens de template** (fora da janela ou iniciando conversa):
- Apenas templates aprovados pela Meta
- Custo por mensagem enviada (varia por país e categoria)
- Categorias: `UTILITY` (confirmações, avisos), `MARKETING` (ofertas, promoções), `AUTHENTICATION` (OTP)

### Criação e Submissão de Templates

Via API (ou pelo painel Meta Business Manager):

```
POST https://graph.facebook.com/v20.0/{phone_number_id}/message_templates
```

```json
{
  "name": "proposta_enviada",
  "language": "pt_BR",
  "category": "UTILITY",
  "components": [
    {
      "type": "HEADER",
      "format": "TEXT",
      "text": "Proposta de {{1}}"
    },
    {
      "type": "BODY",
      "text": "Olá {{2}}, preparei uma proposta personalizada para {{3}}. Clique abaixo para visualizar."
    },
    {
      "type": "FOOTER",
      "text": "Você pode responder PARE para cancelar."
    }
  ]
}
```

Templates são submetidos para revisão da Meta. Status possíveis: `PENDING`, `APPROVED`, `REJECTED`. O webhook `message_template_status_update` notifica mudanças.

### Janela de 24h e como monitorar

A janela abre quando o cliente envia qualquer mensagem. O campo `conversations.session_expires_at` é atualizado com `NOW() + '24 hours'` a cada mensagem inbound.

### Opt-in obrigatório e formas válidas

A Meta exige opt-in explícito antes de iniciar qualquer conversa. Formas válidas:
- O próprio cliente enviou uma mensagem (opt-in implícito)
- Checkbox em formulário web com texto claro
- Confirmação verbal documentada pelo usuário do sistema

### Rate Limits

| Tipo | Limite |
|---|---|
| Mensagens por segundo por número | 80 msg/s |
| Iniciação de conversas de marketing | Baseado em tier do número |
| Leitura de templates | 200 req/hora |

### Sandbox para testes

No painel Meta for Developers > WhatsApp > API Setup, há números de teste gratuitos. No sandbox, templates não precisam ser aprovados. Use para validar o webhook e o fluxo de envio antes de conectar o número real.

---

## 3. PageSpeed Insights API

### Endpoint

```
GET https://www.googleapis.com/pagespeedonline/v5/runPagespeed
```

**Parâmetros:**

| Parâmetro | Valores | Descrição |
|---|---|---|
| `url` | URL completa | Site a analisar |
| `strategy` | `mobile` ou `desktop` | Dispositivo simulado |
| `category` | `performance,seo,accessibility,best-practices` | Categorias a incluir |
| `key` | API Key | Opcional, aumenta limite |

**Exemplo de requisição:**

```
GET https://www.googleapis.com/pagespeedonline/v5/runPagespeed
  ?url=https://clinicasantos.com.br
  &strategy=mobile
  &category=performance
  &category=seo
  &key=SUA_CHAVE
```

### Interpretação dos Scores

| Score | Faixa | Cor |
|---|---|---|
| 0 – 49 | Ruim | Vermelho |
| 50 – 89 | Precisa melhorar | Laranja |
| 90 – 100 | Bom | Verde |

### Métricas relevantes (Core Web Vitals)

| Métrica | Campo no JSON | O que mede |
|---|---|---|
| LCP | `lighthouseResult.audits.largest-contentful-paint` | Carregamento do maior elemento |
| FCP | `lighthouseResult.audits.first-contentful-paint` | Primeiro conteúdo visível |
| CLS | `lighthouseResult.audits.cumulative-layout-shift` | Estabilidade visual |
| TBT | `lighthouseResult.audits.total-blocking-time` | Capacidade de resposta |

**Scores das categorias:**

```
lighthouseResult.categories.performance.score  (0 a 1 → multiplicar por 100)
lighthouseResult.categories.seo.score
lighthouseResult.categories.accessibility.score
lighthouseResult.categories['best-practices'].score
```

### Limites de requisições

| Situação | Limite diário |
|---|---|
| Sem chave de API | 25.000 req/dia |
| Com chave de API | 60.000 req/dia |
| Por IP (sem chave) | 1.000 req/dia |

### Limitações importantes

- **Não funciona em localhost**: a URL precisa ser pública e acessível pela internet
- **Tempo de resposta**: a análise pode demorar 10–30 segundos por URL
- **Sites lentos**: podem causar timeout — implementar timeout de 60s no worker
- **Sites em Cloudflare com bot protection**: podem bloquear o Lighthouse

### Dados salvos no banco

```typescript
// Campos relevantes mapeados de raw_pagespeed_data para website_analyses
{
  performance_score: Math.round(result.categories.performance.score * 100),
  seo_score: Math.round(result.categories.seo.score * 100),
  accessibility_score: Math.round(result.categories.accessibility.score * 100),
  best_practices_score: Math.round(result.categories['best-practices'].score * 100),
  raw_pagespeed_data: result  // JSON completo para referência
}
```

---

## 4. Supabase

### Configuração do Projeto

1. Crie um projeto em [supabase.com/dashboard](https://app.supabase.com)
2. Em **Project Settings > API**, copie:
   - **Project URL** → `NEXT_PUBLIC_SUPABASE_URL`
   - **anon public key** → `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - **service_role key** → `SUPABASE_SERVICE_ROLE_KEY`

### Auth — Magic Link + OAuth Google

Configurar em **Authentication > Providers**:

**Email (Magic Link):** Habilitado por padrão. Configurar email personalizado em **Authentication > Email Templates**.

**Google OAuth:**
1. Criar credenciais OAuth 2.0 no Google Cloud Console
2. Redirect URI: `https://[project-ref].supabase.co/auth/v1/callback`
3. Adicionar Client ID e Secret no Supabase

**Redirect URL após login:** `https://seu-dominio.vercel.app/dashboard`

### Storage — Buckets

Criar bucket `proposals` para PDFs de propostas:

```sql
INSERT INTO storage.buckets (id, name, public)
VALUES ('proposals', 'proposals', false);

-- Política: usuário acessa apenas seus próprios arquivos
CREATE POLICY "proposals_user_access" ON storage.objects
  FOR ALL USING (
    bucket_id = 'proposals' AND
    (storage.foldername(name))[1] = auth.uid()::TEXT
  );
```

Estrutura de path: `proposals/{user_id}/{proposal_id}.pdf`

### Realtime — Subscriptions

Configurar subscriptions no frontend para:

```typescript
// Novas mensagens em conversa aberta
supabase
  .channel('messages')
  .on('postgres_changes', {
    event: 'INSERT',
    schema: 'public',
    table: 'messages',
    filter: `conversation_id=eq.${conversationId}`
  }, handleNewMessage)
  .subscribe();

// Atualização de status de jobs
supabase
  .channel('search_jobs')
  .on('postgres_changes', {
    event: 'UPDATE',
    schema: 'public',
    table: 'search_jobs',
    filter: `user_id=eq.${userId}`
  }, handleJobUpdate)
  .subscribe();
```

Habilitar Realtime nas tabelas em **Database > Replication**.

### pgmq — Filas de Jobs

```sql
-- Criar fila
SELECT pgmq.create('business_discovery');

-- Enfileirar job (retorna msg_id)
SELECT pgmq.send(
  'business_discovery',
  '{"jobId": "abc123", "searchId": "xyz456"}'::jsonb
);

-- Dequeue (bloqueia mensagem por 30 segundos)
SELECT * FROM pgmq.read('business_discovery', 30, 10);
-- Retorna: msg_id, read_ct, enqueued_at, vt, message

-- Confirmar processamento
SELECT pgmq.delete('business_discovery', msg_id);

-- Ver tamanho da fila
SELECT * FROM pgmq.metrics('business_discovery');
```

### CLI — Migrations

```bash
# Instalar
npm install -g supabase

# Login
supabase login

# Vincular ao projeto
supabase link --project-ref abc123def456

# Criar nova migration
supabase migration new create_businesses_table

# Aplicar migrations localmente
supabase db reset

# Ver diff do banco atual vs migrations
supabase db diff

# Aplicar em produção
supabase db push
```

---

## 5. Variáveis de Ambiente

| Variável | Descrição | Obrigatório | Onde obter |
|---|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | URL do projeto Supabase | ✅ | Project Settings > API |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Chave anônima pública | ✅ | Project Settings > API |
| `SUPABASE_SERVICE_ROLE_KEY` | Chave de serviço (somente servidor) | ✅ | Project Settings > API |
| `NEXTAUTH_URL` | URL base da aplicação | ✅ | Definir como `http://localhost:3000` em dev |
| `NEXTAUTH_SECRET` | Secret para sessões | ✅ | `openssl rand -base64 32` |
| `GOOGLE_PLACES_API_KEY` | Chave Google Places API (New) | ✅ | Google Cloud Console |
| `PAGESPEED_API_KEY` | Chave PageSpeed Insights | ⚪ Opcional | Google Cloud Console |
| `AI_PROVIDER` | Provedor de IA ativo | ✅ | `openai`, `anthropic` ou `google` |
| `AI_DAILY_COST_ALERT_USD` | Alerta de custo diário em USD | ⚪ Opcional | Definir (ex: `5.00`) |
| `OPENAI_API_KEY` | Chave OpenAI | ⚪ Se AI_PROVIDER=openai | platform.openai.com |
| `OPENAI_DEFAULT_MODEL` | Modelo OpenAI padrão | ⚪ Opcional | Ex: `gpt-4o-mini` |
| `ANTHROPIC_API_KEY` | Chave Anthropic | ⚪ Se AI_PROVIDER=anthropic | console.anthropic.com |
| `ANTHROPIC_DEFAULT_MODEL` | Modelo Anthropic padrão | ⚪ Opcional | Ex: `claude-3-haiku-20240307` |
| `GOOGLE_AI_API_KEY` | Chave Google AI (Gemini) | ⚪ Se AI_PROVIDER=google | aistudio.google.com |
| `GOOGLE_AI_DEFAULT_MODEL` | Modelo Gemini padrão | ⚪ Opcional | Ex: `gemini-1.5-flash` |
| `WHATSAPP_PHONE_NUMBER_ID` | ID do número WhatsApp Business | ✅ para WhatsApp | Meta for Developers |
| `WHATSAPP_ACCESS_TOKEN` | Token de sistema permanente | ✅ para WhatsApp | Meta for Developers |
| `WHATSAPP_WEBHOOK_VERIFY_TOKEN` | Token de verificação do webhook | ✅ para WhatsApp | Você define |
| `WHATSAPP_APP_SECRET` | App Secret para validar assinatura | ✅ para WhatsApp | Meta for Developers |
| `WHATSAPP_API_VERSION` | Versão da Cloud API | ✅ para WhatsApp | Ex: `v20.0` |
| `NEXT_PUBLIC_APP_URL` | URL pública da aplicação | ✅ | Ex: `http://localhost:3000` |
| `WEBHOOK_BASE_URL` | URL base pública para webhooks | ✅ em produção | Ex: `https://app.vercel.app` |
| `UPSTASH_REDIS_REST_URL` | URL do Redis Upstash | ⚪ Opcional | upstash.com |
| `UPSTASH_REDIS_REST_TOKEN` | Token do Redis Upstash | ⚪ Opcional | upstash.com |
| `SENTRY_DSN` | DSN do Sentry (servidor) | ⚪ Opcional | sentry.io |
| `NEXT_PUBLIC_SENTRY_DSN` | DSN do Sentry (browser) | ⚪ Opcional | sentry.io |
