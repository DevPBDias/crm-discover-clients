# Segurança — LeadHunter AI

---

## 1. Proteção SSRF no Website Analyzer

O Website Analyzer faz requisições HTTP para URLs fornecidas por usuários (sites de empresas). Sem proteção, um atacante poderia usar o sistema para fazer requisições para recursos internos da infraestrutura (metadata endpoint da nuvem, localhost, redes privadas).

### IPs e ranges bloqueados

Antes de qualquer requisição a uma URL externa, o hostname é resolvido e o IP resultante é validado contra estas regras:

```typescript
// src/lib/security/ssrf-guard.ts

const BLOCKED_RANGES = [
  // Loopback
  '127.0.0.0/8',
  '::1/128',

  // Link-local
  '169.254.0.0/16',
  'fe80::/10',

  // RFC 1918 — redes privadas
  '10.0.0.0/8',
  '172.16.0.0/12',
  '192.168.0.0/16',

  // Cloud metadata endpoints
  '100.64.0.0/10',  // AWS, GCP, Azure instance metadata

  // Multicast e broadcast
  '224.0.0.0/4',
  '240.0.0.0/4',
  '255.255.255.255/32',
];

export async function validateUrlForFetch(url: string): Promise<void> {
  // 1. Verificar protocolo (apenas http/https)
  const parsed = new URL(url);
  if (!['http:', 'https:'].includes(parsed.protocol)) {
    throw new SSRFError(`Protocolo não permitido: ${parsed.protocol}`);
  }

  // 2. Resolver DNS
  const { address } = await dns.promises.lookup(parsed.hostname);

  // 3. Verificar se o IP está em range bloqueado
  for (const range of BLOCKED_RANGES) {
    if (ipInRange(address, range)) {
      throw new SSRFError(
        `URL resolve para IP privado/restrito: ${address}. Acesso bloqueado.`
      );
    }
  }

  // 4. Verificar se não é um endereço especial
  if (address === '0.0.0.0') {
    throw new SSRFError('IP inválido: 0.0.0.0');
  }
}
```

### Requisição segura com timeout

```typescript
export async function safeFetch(url: string, options?: RequestInit): Promise<Response> {
  await validateUrlForFetch(url);  // Lança se inválido

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 10_000);  // 10s timeout

  try {
    const response = await fetch(url, {
      ...options,
      signal: controller.signal,
      redirect: 'manual',  // Não seguir redirecionamentos automaticamente
    });

    // Se houver redirecionamento, validar o novo destino
    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get('location');
      if (location) {
        await validateUrlForFetch(new URL(location, url).toString());
        // Seguir o redirect validado
      }
    }

    return response;
  } finally {
    clearTimeout(timeoutId);
  }
}
```

### Regras adicionais

- **Protocolo:** Somente `http://` e `https://`. Nenhum `file://`, `ftp://`, `javascript:`, etc.
- **Timeout:** Máximo 10 segundos por requisição
- **Redirecionamentos:** Validar cada URL na cadeia de redirecionamento
- **Allowlist de portas:** Somente 80 e 443 (bloquear portas incomuns como 8080, 3000, 22)

---

## 2. Row Level Security (RLS)

### Princípios

Toda tabela com dados de negócio tem RLS habilitado. O padrão é: **deny all by default**.

```sql
-- Padrão aplicado em todas as tabelas
ALTER TABLE tabela ENABLE ROW LEVEL SECURITY;
-- Sem política = nenhuma linha, mesmo para o próprio usuário
```

### Como garantir que todo acesso use auth.uid()

As políticas usam `auth.uid()` que é resolvido a partir do JWT do Supabase. O cliente do browser usa a `anon key` + token de sessão do usuário. O RLS garante isolamento.

```sql
-- Padrão de política (SELECT)
CREATE POLICY "user_read_own" ON tabela
  FOR SELECT USING (user_id = auth.uid());
```

### Service Role — uso exclusivo no servidor

A `service_role` key bypassa o RLS. Deve ser usada **somente** em:
- Route Handlers (server-side)
- Server Actions
- Workers de jobs assíncronos

**Nunca:**
- Em Client Components
- Em variáveis com prefixo `NEXT_PUBLIC_`
- Em código que possa ser inspecionado no browser

```typescript
// src/services/supabase/server.ts (service role — somente servidor)
import { createClient } from '@supabase/supabase-js';

export function createServiceClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!  // SEM NEXT_PUBLIC_
  );
}

// src/services/supabase/client.ts (anon key — browser)
import { createBrowserClient } from '@supabase/ssr';

export function createBrowserSupabaseClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );
}
```

### Auditoria das políticas (Sprint 6)

```sql
-- Tabelas sem RLS habilitado
SELECT schemaname, tablename
FROM pg_tables
WHERE schemaname = 'public'
  AND tablename NOT IN (
    SELECT DISTINCT tablename
    FROM pg_policies
    WHERE schemaname = 'public'
  );

-- Listar todas as políticas ativas
SELECT tablename, policyname, cmd, qual
FROM pg_policies
WHERE schemaname = 'public'
ORDER BY tablename, cmd;
```

---

## 3. Validação de Assinatura de Webhooks Meta

A Meta envia um header `X-Hub-Signature-256` com cada POST ao webhook. Esse header contém um HMAC-SHA256 do corpo da requisição, usando o `App Secret` como chave.

### Implementação passo a passo

```typescript
// src/lib/security/webhook-validator.ts

export class InvalidWebhookSignatureError extends Error {
  constructor() {
    super('Assinatura do webhook inválida ou ausente');
    this.name = 'InvalidWebhookSignatureError';
  }
}

export async function validateMetaWebhookSignature(
  request: Request
): Promise<string> {
  // 1. Extrair a assinatura do header
  const signature = request.headers.get('x-hub-signature-256');
  if (!signature) {
    throw new InvalidWebhookSignatureError();
  }

  // 2. Ler o corpo como texto (antes de qualquer parse JSON)
  const rawBody = await request.text();

  // 3. Obter o App Secret
  const appSecret = process.env.WHATSAPP_APP_SECRET;
  if (!appSecret) {
    throw new Error('WHATSAPP_APP_SECRET não configurado');
  }

  // 4. Calcular HMAC-SHA256
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(appSecret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );

  const mac = await crypto.subtle.sign('HMAC', key, encoder.encode(rawBody));
  const computedHex = Buffer.from(mac).toString('hex');
  const expectedSignature = `sha256=${computedHex}`;

  // 5. Comparação timing-safe (evita timing attacks)
  const sigBuffer = Buffer.from(signature);
  const expBuffer = Buffer.from(expectedSignature);

  if (sigBuffer.length !== expBuffer.length) {
    throw new InvalidWebhookSignatureError();
  }

  let result = 0;
  for (let i = 0; i < sigBuffer.length; i++) {
    result |= sigBuffer[i] ^ expBuffer[i];
  }

  if (result !== 0) {
    throw new InvalidWebhookSignatureError();
  }

  // 6. Retornar o corpo raw para ser parseado
  return rawBody;
}
```

**Regra:** Requisições sem `X-Hub-Signature-256` válida retornam `401 Unauthorized`. Nunca processar um webhook sem validar a assinatura.

---

## 4. Rate Limiting

### Estratégia por rota

| Rota | Limite | Janela | Motivo |
|---|---|---|---|
| `POST /api/prospecting/search` | 10 req | 1 minuto | Proteger créditos da Google Places API |
| `POST /api/analysis/website` | 20 req | 1 minuto | Proteger créditos PageSpeed |
| `POST /api/ai/*` | 20 req | 1 minuto | Controlar custos de IA |
| `POST /api/whatsapp/send` | 60 req | 1 minuto | Respeitar limites da Meta |
| `POST /api/webhooks/whatsapp` | Sem limite | — | Webhook deve sempre aceitar |

### Implementação com Upstash Redis

```typescript
// src/lib/security/rate-limiter.ts

import { Ratelimit } from '@upstash/ratelimit';
import { Redis } from '@upstash/redis';

export const rateLimit = new Ratelimit({
  redis: Redis.fromEnv(),
  limiter: Ratelimit.slidingWindow(10, '1 m'),
  analytics: true,
});

// Uso em Route Handler
export async function POST(request: Request) {
  const userId = await getUserId(request);
  const { success, limit, reset, remaining } = await rateLimit.limit(userId);

  if (!success) {
    return Response.json(
      { error: 'Rate limit excedido. Tente novamente em alguns segundos.' },
      {
        status: 429,
        headers: {
          'X-RateLimit-Limit': limit.toString(),
          'X-RateLimit-Remaining': remaining.toString(),
          'X-RateLimit-Reset': reset.toString(),
        }
      }
    );
  }

  // ... processar requisição
}
```

**Fallback sem Redis:** Se `UPSTASH_REDIS_REST_URL` não estiver configurado, usar rate limiting in-memory (funciona em desenvolvimento, não adequado para múltiplas instâncias em produção).

---

## 5. Sanitização de Inputs

### Validação com Zod em todas as entradas

Toda entrada de dados (formulários, parâmetros de URL, corpo de requisições) é validada com Zod antes de qualquer processamento:

```typescript
// Exemplo: validação de formulário de prospecção
const SearchFormSchema = z.object({
  city: z.string().min(2).max(100).trim(),
  state: z.string().length(2).toUpperCase(),
  segment: z.string().min(2).max(200).trim(),
  keyword: z.string().max(100).trim().optional(),
  maxResults: z.number().int().min(1).max(60).default(20),
  radiusKm: z.number().int().min(1).max(50).optional(),
});
```

### Sanitização de URLs antes de fetch

Toda URL a ser analisada pelo Website Analyzer passa por:
1. Validação de formato (deve ser URL válida)
2. Verificação de protocolo (somente http/https)
3. Validação SSRF (ver seção 1)

```typescript
function sanitizeUrl(input: string): string {
  const url = input.trim();
  if (!url.startsWith('http')) {
    return `https://${url}`;
  }
  return url;
}
```

### Escape de dados em prompts de IA

Dados de entrada do usuário ou de fontes externas são separados das instruções nos prompts (ver `docs/ai-system.md`, seção 5).

---

## 6. Secrets Management

### Regras de classificação de variáveis

| Prefixo | Visível no browser | Uso |
|---|---|---|
| `NEXT_PUBLIC_` | ✅ Sim | Apenas chaves públicas (anon key, URL do Supabase) |
| _(sem prefixo)_ | ❌ Não | Chaves secretas, service role, tokens de API |

### Chaves que NUNCA têm prefixo NEXT_PUBLIC_

```
SUPABASE_SERVICE_ROLE_KEY
GOOGLE_PLACES_API_KEY
PAGESPEED_API_KEY
OPENAI_API_KEY
ANTHROPIC_API_KEY
GOOGLE_AI_API_KEY
WHATSAPP_ACCESS_TOKEN
WHATSAPP_APP_SECRET
WHATSAPP_WEBHOOK_VERIFY_TOKEN
NEXTAUTH_SECRET
```

### Como verificar se há vazamento

```bash
# Verificar se algum secret está sendo bundleado no JavaScript
# Executar após build
grep -r "sk-" .next/static/
grep -r "SUPABASE_SERVICE" .next/static/
```

### Rotação de chaves

Ao suspeitar de vazamento:
1. Revogar a chave comprometida imediatamente no console do provedor
2. Gerar nova chave
3. Atualizar em todas as plataformas (Vercel env vars, .env.local)
4. Redeploy
5. Verificar logs de uso da chave comprometida para identificar uso não autorizado

---

## 7. LGPD

### Dados coletados e finalidade

| Dado | Finalidade | Base legal |
|---|---|---|
| Nome e contato da empresa | Prospecção e comunicação comercial | Legítimo interesse (Art. 7º, IX) |
| Site e redes sociais | Análise de oportunidade | Legítimo interesse |
| Histórico de conversas | Gestão do relacionamento | Execução de contrato / Legítimo interesse |
| Dados de consentimento | Conformidade com LGPD | Obrigação legal |
| Logs de IA | Auditoria de qualidade e custos | Legítimo interesse |

### Período de retenção

| Tipo de dado | Período |
|---|---|
| Dados comerciais (businesses, leads) | Enquanto o usuário mantiver conta ativa |
| Histórico de conversas (messages) | 1 ano após encerramento da conversa |
| Registros de consentimento | Permanente (evidência legal) |
| Lista de supressão | Permanente |
| Logs de IA | 90 dias |
| Análises de sites | 180 dias (sobrescritas por análises mais recentes) |

### Processo de exclusão (direito ao esquecimento)

Quando um prospect solicitar exclusão dos seus dados (LGPD, Art. 18):
1. Usuário do sistema registra a solicitação
2. Sistema anonimiza dados pessoais (não exclui registros que são obrigação legal)
3. Adiciona à suppression_list (garantir não recontato)
4. Retém apenas: `contact_permissions` (evidência legal), `suppression_list` (prevenção de recontato)

### Cold outreach B2B e legítimo interesse

O sistema é projetado para contato B2B individual, não massivo. Para ser legítimo:
- Contato relevante para a atividade do destinatário (oferecer serviço web a empresa sem site é relevante)
- Volume controlado (não spam em massa)
- Opt-out claro e processado imediatamente

---

## 8. Checklist — O Que Nunca Fazer

| ❌ Nunca fazer | Consequência |
|---|---|
| Usar `SUPABASE_SERVICE_ROLE_KEY` em variável com `NEXT_PUBLIC_` | Expõe controle total do banco ao browser |
| Usar service_role no Client Component | Mesmo que acima |
| Armazenar chaves de API no código-fonte | Exposição em repositório |
| Fazer `fetch` para URLs arbitrárias sem validação SSRF | Permite acesso a redes internas |
| Processar webhook da Meta sem validar `X-Hub-Signature-256` | Permite injeção de eventos falsos |
| Enviar mensagem WhatsApp sem verificar suppression_list | Viola LGPD e termos da Meta |
| Armazenar dados do Google Places permanentemente sem re-fetch | Viola termos da Google Places API |
| Incluir dados externos em prompts de IA sem separação explícita | Vulnerável a prompt injection |
| Executar worker assíncrono com anon key em vez de service_role | Worker não consegue acessar dados de outros usuários, preso pelo RLS |
| Commitar `.env.local` ou qualquer arquivo com chaves reais | Exposição de credenciais no git |
| Excluir registros de `suppression_list` sem processo documentado | Pode resultar em recontato indevido e violação LGPD |
| Enviar proposta gerada por IA sem `approved_by_user = true` | Risco de enviar proposta com erros ou valores incorretos |
| Fazer `git add .env*` | Commitar segredos acidentalmente |
| Armazenar fotos ou reviews do Google Places | Violação explícita dos termos da Google Places API |
| Usar número pessoal do WhatsApp na integração | Risco de banimento e mistura com uso pessoal |
