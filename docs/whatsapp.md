# Módulo WhatsApp — LeadHunter AI

---

## 1. Arquitetura do Módulo

```mermaid
sequenceDiagram
    participant Meta as WhatsApp / Meta
    participant WH as Webhook Handler<br/>/api/webhooks/whatsapp
    participant Q as pgmq<br/>message_processing
    participant W as Worker<br/>message-processing
    participant DB as PostgreSQL
    participant RT as Supabase Realtime
    participant FE as Frontend (Chat UI)
    participant AI as AI Provider

    Meta->>WH: POST (nova mensagem)
    WH->>WH: Validar assinatura HMAC-SHA256
    WH->>Q: enqueue(payload)
    WH-->>Meta: HTTP 200 (imediato)

    Note over W: Worker processa em background
    W->>Q: dequeue
    W->>DB: INSERT messages (idempotência: wa_message_id)
    W->>DB: UPDATE conversations (last_message_at, session_expires_at)
    W->>DB: Verificar modo da conversa
    
    alt Modo: manual
        W->>RT: Notify (nova mensagem)
        RT-->>FE: Nova mensagem na caixa de entrada
    else Modo: assistido
        W->>AI: Gerar sugestão de resposta
        AI-->>W: JSON com sugestões
        W->>DB: Salvar sugestão (campo temporário)
        W->>RT: Notify (nova mensagem + sugestão)
        RT-->>FE: Mensagem + sugestão para aprovar
    else Modo: automático
        W->>AI: Gerar resposta automática
        AI-->>W: JSON com resposta + confidence
        alt confidence >= threshold
            W->>Meta: Enviar mensagem automática
            W->>DB: INSERT outbound message
        else confidence < threshold
            W->>DB: UPDATE conversation (mode: manual)
            W->>RT: Notify (escalação para humano)
        end
    end
```

---

## 2. Fluxo de Webhooks

### Verificação do Webhook (GET)

Quando o usuário configura o webhook no painel Meta, a Meta faz um GET para validar:

```typescript
// src/app/api/webhooks/whatsapp/route.ts

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);

  const mode = searchParams.get('hub.mode');
  const token = searchParams.get('hub.verify_token');
  const challenge = searchParams.get('hub.challenge');

  if (
    mode === 'subscribe' &&
    token === process.env.WHATSAPP_WEBHOOK_VERIFY_TOKEN &&
    challenge
  ) {
    return new Response(challenge, {
      status: 200,
      headers: { 'Content-Type': 'text/plain' }
    });
  }

  return new Response('Forbidden', { status: 403 });
}
```

### Recebimento de Eventos (POST)

```typescript
export async function POST(request: Request) {
  // 1. Validar assinatura HMAC-SHA256 (ver seção 3)
  const isValid = await validateWebhookSignature(request);
  if (!isValid) {
    return new Response('Unauthorized', { status: 401 });
  }

  // 2. Ler payload
  const body = await request.json();

  // 3. Enfileirar para processamento assíncrono
  // NÃO processar aqui — webhook deve retornar 200 em < 5 segundos
  const supabase = createServiceClient();
  await supabase.rpc('pgmq_send', {
    queue_name: 'message_processing',
    message: body
  });

  // 4. Retornar 200 imediatamente
  return new Response('OK', { status: 200 });
}
```

**Regra crítica:** O webhook handler NUNCA processa a mensagem diretamente. Ele apenas valida a assinatura e enfileira. A Meta pode reenviar o evento se não receber 200 em 5 segundos.

### Validação de Assinatura HMAC-SHA256

```typescript
async function validateWebhookSignature(request: Request): Promise<boolean> {
  const signature = request.headers.get('x-hub-signature-256');
  if (!signature) return false;

  const body = await request.text();
  const appSecret = process.env.WHATSAPP_APP_SECRET!;

  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(appSecret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );

  const mac = await crypto.subtle.sign('HMAC', key, encoder.encode(body));
  const computedSignature = `sha256=${Buffer.from(mac).toString('hex')}`;

  // Comparação timing-safe
  return timingSafeEqual(
    Buffer.from(signature),
    Buffer.from(computedSignature)
  );
}
```

### Idempotência — wa_message_id único

Cada mensagem tem um `wa_message_id` único fornecido pela Meta. O worker usa um `INSERT ... ON CONFLICT DO NOTHING` para garantir que a mesma mensagem não seja processada duas vezes:

```sql
INSERT INTO messages (wa_message_id, conversation_id, ...)
VALUES ($1, $2, ...)
ON CONFLICT (wa_message_id) DO NOTHING;
```

---

## 3. Três Modos de Operação

### 3.1 Modo Manual

**Comportamento:** Mensagens chegam na caixa de entrada e aguardam ação do usuário. A IA não age proativamente.

**IA disponível:** O usuário pode clicar em "Sugerir resposta" para obter sugestões sob demanda.

**Fluxo de envio:**
1. Usuário escreve mensagem na interface
2. Clica "Enviar"
3. Sistema verifica janela de 24h
4. Se janela aberta: envia como mensagem de sessão
5. Se janela expirada: exibe aviso e oferece templates disponíveis

**Indicado para:** Negociações avançadas, clientes sensíveis, situações que exigem julgamento humano.

### 3.2 Modo Assistido

**Comportamento:** Quando uma mensagem inbound chega, a IA gera automaticamente uma sugestão e a exibe na interface. O usuário vê um banner com a sugestão e os botões "Enviar como está", "Editar e enviar" e "Descartar".

**A sugestão nunca é enviada automaticamente** no modo assistido.

**Timer de resposta:** Se o usuário não interagir após um tempo configurável (padrão: sem limite, mas status muda para `waiting`), a conversa fica visível na caixa de entrada com indicador de "Aguardando resposta".

**Fluxo completo:**
1. Mensagem inbound chega via webhook
2. Worker processa e chama Message Suggester
3. Sugestão salva temporariamente em `conversations.ai_context`
4. Notificação via Supabase Realtime para o frontend
5. Frontend exibe mensagem + sugestão em destaque
6. Usuário decide: enviar / editar / descartar
7. Se enviar: mensagem vai para a API da Meta
8. Sugestão é removida de `ai_context`

**Indicado para:** Maioria das prospecções. Mantém controle humano com eficiência da IA.

### 3.3 Modo Automático

**Comportamento:** A IA responde automaticamente dentro dos limites da base de conhecimento.

**Triggers de escalação obrigatória para humano:**

| Trigger | Detectado por |
|---|---|
| "quero falar com humano" / "atendente" / "pessoa" | Análise de intenção (NLU) |
| Confidence da IA < 0.70 | Campo `confidence` no JSON de saída |
| Pergunta fora do escopo | Campo `inScope: false` no JSON de saída |
| Valor mencionado > threshold configurável | Extração de entidade numérica |
| Insatisfação explícita | Análise de sentimento |
| 3 mensagens consecutivas sem resolução | Contador no `ai_context` |

**Processo de escalação:**
1. Worker detecta trigger
2. `UPDATE conversations SET mode = 'manual'`
3. Worker envia mensagem ao cliente: *"Um especialista assumirá seu atendimento em instantes."*
4. Worker notifica usuário via Supabase Realtime com alerta de alta prioridade
5. Conversa aparece no topo da caixa de entrada com tag "ESCALADO"

**Log completo:** Todas as respostas automáticas ficam em `messages` com `direction = 'outbound'`.

**Indicado para:** Triagem inicial, respostas a perguntas frequentes, qualificação básica.

---

## 4. Opt-in e Opt-out

### Formas válidas de Opt-in

| Forma | Como registrar | Nível de certeza |
|---|---|---|
| Cliente enviou mensagem primeiro | Automático ao receber inbound | Alto |
| Formulário web com checkbox | Sistema registra via API | Alto |
| Confirmação explícita em conversa | Worker detecta frase de confirmação | Médio |
| Registro manual pelo usuário | Usuário preenche no painel | Médio (documentar evidência) |

**Registro automático de opt-in implícito:**

```sql
-- Quando uma mensagem inbound chega de um número novo:
INSERT INTO contact_permissions (
  business_id, user_id, permission_type, channel,
  granted_at, source, source_detail
)
VALUES (
  $business_id, $user_id, 'opt_in', 'whatsapp',
  NOW(), 'inbound_message', $wa_message_id
)
ON CONFLICT DO NOTHING;
```

### Processamento de Opt-out

Palavras-chave que acionam opt-out automático (case-insensitive):
- STOP, PARE, PARAR, CANCELAR, REMOVER, SAIR, NÃO QUERO, ME REMOVA, DESCADASTRAR

**Fluxo de processamento:**

```typescript
async function processOptOut(
  message: InboundMessage,
  conversation: Conversation
): Promise<void> {
  // 1. Registrar opt-out em contact_permissions
  await supabase.from('contact_permissions').insert({
    business_id: conversation.business_id,
    user_id: conversation.user_id,
    permission_type: 'opt_out',
    channel: 'whatsapp',
    revoked_at: new Date().toISOString(),
    source: 'inbound_stop_keyword',
    source_detail: message.text
  });

  // 2. Adicionar à suppression_list
  await supabase.from('suppression_list').upsert({
    user_id: conversation.user_id,
    identifier_type: 'whatsapp_id',
    identifier_value: conversation.whatsapp_phone,
    reason: `Opt-out via mensagem: "${message.text}"`,
    added_at: new Date().toISOString()
  }, { onConflict: 'user_id,identifier_type,identifier_value' });

  // 3. Enviar confirmação de remoção (único contato permitido)
  await sendTemplate(conversation.whatsapp_phone, 'optout_confirmation', []);

  // 4. Fechar a conversa
  await supabase.from('conversations').update({
    status: 'closed',
    updated_at: new Date().toISOString()
  }).eq('id', conversation.id);
}
```

**Consulta obrigatória antes de qualquer envio:**

```typescript
async function checkSuppressionBeforeSend(
  userId: string,
  phone: string
): Promise<boolean> {
  const { data } = await supabase
    .from('suppression_list')
    .select('id')
    .eq('user_id', userId)
    .eq('identifier_type', 'whatsapp_id')
    .eq('identifier_value', normalizePhone(phone))
    .single();

  return data !== null; // true = suprimido, não enviar
}
```

---

## 5. Templates Aprovados vs Mensagens de Sessão

### Quando usar mensagem de sessão (texto livre)

- Janela de 24h está aberta (`session_expires_at > NOW()`)
- Qualquer tipo de conteúdo: texto, imagem, documento, áudio, vídeo
- Sem custo adicional por mensagem

### Quando usar template

- Janela de 24h expirou ou não foi aberta
- Para iniciar uma conversa sem histórico
- Custo por mensagem enviada (varia por país, ~R$0.05–0.20 por template de marketing)

### Estrutura de um template aprovado

```
Categoria: UTILITY
Nome: proposta_enviada
Idioma: pt_BR

CABEÇALHO (TEXT): Proposta de {{1}}
CORPO: Olá {{2}}, preparei uma proposta personalizada para {{3}}.
       Acesse o link abaixo para visualizar: {{4}}
RODAPÉ: Responda PARE para cancelar.
BOTÃO (URL): Ver proposta → {{5}}
```

### Templates padrão do sistema

| Nome | Categoria | Uso |
|---|---|---|
| `proposta_enviada` | UTILITY | Notificação de proposta disponível |
| `follow_up_7d` | UTILITY | Acompanhamento após 7 dias sem resposta |
| `retomada_conversa` | UTILITY | Reabrir conversa após janela expirar |
| `optout_confirmation` | UTILITY | Confirmação de remoção da lista |

---

## 6. Janela de 24h

### Definição da Meta

A janela de 24 horas começa no momento em que o cliente envia qualquer mensagem (incluindo reações). Cada nova mensagem do cliente **renova** a janela por mais 24 horas a partir daquele momento.

### Rastreamento no sistema

```sql
-- Atualizar session_expires_at ao receber inbound
UPDATE conversations
SET
  session_expires_at = NOW() + INTERVAL '24 hours',
  last_message_at = NOW(),
  updated_at = NOW()
WHERE id = $conversation_id
  AND EXISTS (
    SELECT 1 FROM messages
    WHERE conversation_id = $conversation_id
      AND direction = 'inbound'
  );
```

### Decisão de envio na interface

A interface exibe, para cada conversa, um indicador de expiração da janela:

- **Verde** (> 6h): Janela aberta, envio livre
- **Amarelo** (< 6h): Janela expirando em breve
- **Vermelho/Expirado**: Apenas templates disponíveis

```typescript
function getWindowStatus(sessionExpiresAt: string | null) {
  if (!sessionExpiresAt) return 'expired';
  const expiresAt = new Date(sessionExpiresAt);
  const now = new Date();
  const hoursLeft = (expiresAt.getTime() - now.getTime()) / (1000 * 60 * 60);

  if (hoursLeft <= 0) return 'expired';
  if (hoursLeft <= 6) return 'expiring';
  return 'open';
}
```

### Ação quando a janela expira

Quando o usuário tenta enviar uma mensagem de texto com janela expirada:
1. Interface bloqueia o envio
2. Exibe modal: *"A janela de 24h desta conversa expirou. Para retomar o contato, envie um template aprovado."*
3. Lista os templates disponíveis para seleção

---

## 7. Transferência para Humano

### Triggers automáticos (modo automático → manual)

Ver seção 3.3 para a lista completa. Quando um trigger dispara:

1. Worker detecta condição de escalação
2. IA para de responder automaticamente
3. Envia mensagem de transição ao cliente
4. Notifica o usuário via Supabase Realtime
5. Conversa aparece na caixa de entrada com badge vermelho "ESCALADO"

### Como o usuário assume

1. Usuário clica na conversa escalada
2. Vê o histórico completo incluindo as respostas automáticas
3. Pode ver o motivo da escalação (campo `ai_context.escalation_reason`)
4. Responde manualmente (modo está em `manual`)
5. Pode ativar sugestões da IA clicando "Sugerir resposta"

### Como devolver para o bot

Apenas em conversas com modo `manual` que foram escaladas (campo `ai_context.was_escalated = true`):
1. Usuário clica em "Devolver para IA" na interface
2. `UPDATE conversations SET mode = 'automatic'`
3. `UPDATE conversations SET ai_context = jsonb_set(ai_context, '{was_escalated}', 'false')`

---

## 8. Rate Limits da Meta

| Recurso | Limite |
|---|---|
| Mensagens por segundo por número | 80 msg/s |
| Template de marketing por usuário/dia | Baseado em tier (começa ~250/dia) |
| Leitura de templates via API | 200 req/hora |
| Verificação de número de telefone | 10 req/hora |

### Estratégia de throttle

Para envios em lote (ex: campanha de follow-up), implementar rate limiting no worker:

```typescript
// Enviar com delay para respeitar 80 msg/s
const SEND_INTERVAL_MS = 50; // ~20 msg/s, conservador

for (const message of messagesToSend) {
  await sendWhatsAppMessage(message);
  await delay(SEND_INTERVAL_MS);
}
```

Nunca enviar mensagens em paralelo irrestrito para múltiplos números.
