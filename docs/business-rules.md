# Regras de Negócio — LeadHunter AI

---

## 1. Deduplicação de Empresas

### Problema

O mesmo negócio pode aparecer em múltiplas pesquisas (pesquisa de hoje + pesquisa do mês passado), com variações de nome, telefone ou site. Excluir automaticamente registros "parecidos" é arriscado — pode haver duas clínicas com nomes similares na mesma cidade. A regra é: detectar candidatas a duplicata, nunca excluir automaticamente quando houver dúvida.

### Algoritmo em 4 etapas

O algoritmo executa na sequência abaixo. Se uma etapa encontra correspondência, para aí e registra o resultado sem continuar para a próxima.

#### Etapa 1 — Correspondência exata por domínio

Comparação exata do `website_domain` normalizado (minúsculas, sem `www.`, sem trailing slash).

```
"www.clinicasantos.com.br" → "clinicasantos.com.br"
```

Se outro registro do mesmo `user_id` tem o mesmo `website_domain`, a empresa é **duplicata confirmada**. Registrar `is_duplicate_of = id_do_original` e marcar `review_needed = FALSE` (confirmada automaticamente).

#### Etapa 2 — Correspondência exata por telefone normalizado

Comparação exata do `normalized_phone` (somente dígitos: DDD + número, sem +55).

```
"(63) 99999-1234" → "63999991234"
"+55 63 9999-1234" → "63999991234"
```

Se outro registro do mesmo `user_id` tem o mesmo `normalized_phone`, a empresa é **duplicata provável**. Registrar `is_duplicate_of`, `review_needed = FALSE` (automaticamente confirmada por telefone).

#### Etapa 3 — Correspondência por Place ID do Google

Se `google_place_id` não é nulo e existe outro registro do mesmo `user_id` com o mesmo `google_place_id`, a empresa é **duplicata confirmada**. O Place ID é o identificador único do Google para aquele estabelecimento.

#### Etapa 4 — Similaridade de nome + cidade

Calcular similaridade entre nomes normalizados (minúsculas, sem acentos) usando `pg_trgm`:

```sql
SELECT similarity(
  unaccent(lower('Clínica Dental Santos')),
  unaccent(lower('Clinica Santos'))
);
-- Retorna: 0.72
```

**Thresholds de decisão:**

| Score | Decisão |
|---|---|
| ≥ 0.90 | Duplicata automática confirmada (`review_needed = FALSE`) |
| 0.70 – 0.89 | Duplicata suspeita (`review_needed = TRUE`) — aguarda revisão manual |
| < 0.70 | Empresas distintas — inserir normalmente |

A similaridade considera apenas empresas na mesma cidade e estado.

### Fluxo de revisão manual

Quando `review_needed = TRUE`:

1. A empresa suspeita fica visível no dashboard em um card "Revisão necessária".
2. O usuário vê os dois registros lado a lado com os campos divergentes destacados.
3. O usuário pode:
   - **Confirmar duplicata**: marca `is_duplicate_of`, o registro suspeito fica oculto nas listagens normais
   - **Manter separado**: limpa `is_duplicate_of`, define `review_needed = FALSE`
   - **Mesclar campos**: mantém um registro com os melhores dados de ambos, exclui o outro (soft-delete com log)

**Nunca excluir automaticamente registros que apenas pareçam duplicatas.**

### Normalização de domínio

```typescript
function normalizeDomain(url: string): string | null {
  try {
    const parsed = new URL(url.startsWith('http') ? url : `https://${url}`);
    return parsed.hostname.replace(/^www\./, '').toLowerCase();
  } catch {
    return null;
  }
}
```

### Normalização de telefone

```typescript
function normalizePhone(phone: string): string {
  // Remove tudo exceto dígitos
  const digits = phone.replace(/\D/g, '');
  // Remove prefixo do Brasil (+55 ou 55)
  if (digits.startsWith('55') && digits.length > 11) {
    return digits.slice(2);
  }
  return digits;
}
```

---

## 2. Qualificação de Leads

### Critérios para uma empresa ser considerada qualificada

Uma empresa passa para o estágio `qualified` no CRM quando **todos** os critérios abaixo são atendidos:

1. **Score de oportunidade ≥ 50** (calculado pelo algoritmo de pontuação)
2. **Website analisado** (existe pelo menos uma análise em `website_analyses`)
3. **Fora da lista de supressão** (nenhum dos identificadores da empresa consta em `suppression_list`)
4. **Contato disponível** (tem telefone ou e-mail cadastrado)
5. **Sem opt-out registrado** nos canais de interesse

A qualificação pode ser manual (usuário arrasta no Kanban) ou automática (após análise da IA com score ≥ 50 o sistema sugere mover para `qualified`, o usuário confirma).

### Critérios para encaminhar ao CRM

Apenas empresas `qualified` aparecem no Kanban como candidatas ativas. Empresas em estágios anteriores (`new`, `analyzed`) ficam na listagem de leads mas não no funil ativo.

---

## 3. Pontuação de Oportunidade (0–100)

A pontuação representa o tamanho da oportunidade comercial: quanto maior, mais o profissional pode ajudar aquela empresa com seus serviços.

### Fatores e pesos

| Fator | Condição | Pontos |
|---|---|---|
| **Site ausente** | Empresa não tem site identificado | +30 |
| **Site muito ruim** | Performance < 30 no PageSpeed | +20 |
| **Site ruim** | Performance entre 30 e 49 | +10 |
| **Sem HTTPS** | `is_https = false` | +5 |
| **Sem responsividade** | `is_responsive = false` | +10 |
| **SEO fraco** | SEO score < 50 no PageSpeed | +10 |
| **Sem formulário de contato** | `has_contact_form = false` | +5 |
| **Sem link do WhatsApp** | `has_whatsapp_link = false` | +5 |
| **Redes sociais ativas mas sem site** | Tem Instagram/Facebook mas sem site | +10 |
| **Segmento premium** | Categorias como saúde, advocacia, contabilidade | +5 |
| **Localização alvo** | Palmas-TO (ou cidade configurada nas settings) | +5 |

**Pontuação máxima teórica:** 110 (capped em 100)

### Faixas de oportunidade

| Faixa | opportunity_level |
|---|---|
| 0 – 49 | low |
| 50 – 79 | medium |
| 80 – 100 | high |

### Raciocínio da IA

Além da pontuação calculada pelo algoritmo determinístico, a IA acrescenta:
- Validação dos fatores detectados
- Identificação de oportunidades específicas não cobertas pelo algoritmo (ex: "site em Flash obsoleto", "página sem indexação", "formulário quebrado")
- Sugestão de abordagem comercial personalizada
- Estimativa de valor do projeto (baseada nos serviços cadastrados pelo usuário)

O score final é a média ponderada entre o score algorítmico (60%) e o score da IA (40%).

---

## 4. Autorização de Contato (LGPD)

### Base legal para cold outreach B2B

No Brasil, a LGPD (Lei 13.709/2018) permite o uso de dados de pessoas jurídicas para contato comercial com base no **legítimo interesse** (Art. 7º, IX), desde que:

1. O contato seja relevante para a atividade do destinatário
2. Não prejudique os direitos do titular
3. O destinatário possa se opor facilmente (opt-out)

Contato com **decisores e sócios** de empresas, usando dados públicos (site, Google Maps, redes sociais), se enquadra nessa base legal **quando feito de forma individual e não massiva**.

### Como registrar opt-in

O opt-in é registrado em `contact_permissions` com `permission_type = 'opt_in'`. Situações que geram opt-in:

- **Implícito**: O prospect enviou uma mensagem primeiro (WhatsApp) → `source = 'inbound_message'`
- **Formulário**: Prospect preencheu um formulário com checkbox de consentimento → `source = 'web_form'`
- **Verbal documentado**: Usuário registra manualmente após confirmar verbalmente → `source = 'manual_verbal'`, `source_detail` descreve a conversa

Sempre registrar: canal, timestamp, fonte e detalhes da fonte.

### Como processar opt-out

Quando o prospect solicitar a remoção (via STOP, PARE, CANCELAR, "não quero mais contato", "me remova"):

1. Registrar `permission_type = 'opt_out'` em `contact_permissions` com `revoked_at = NOW()`
2. Adicionar à `suppression_list` com o identificador relevante (telefone, e-mail, wa_id)
3. Enviar mensagem de confirmação de remoção (único contato permitido após opt-out)
4. Nunca mais contatar esse identificador no contexto daquele usuário

O opt-out é **permanente e imediato**. Nenhum sistema pode ignorar um opt-out registrado.

### Prazo de retenção após opt-out

Os dados do `contact_permissions` (incluindo o opt-out) ficam armazenados **permanentemente** como evidência de conformidade. Os dados comerciais da empresa (`businesses`) podem ser mantidos para fins de registro histórico, mas nenhum contato pode ser iniciado.

---

## 5. Lista de Supressão

### Quem entra na lista

- Qualquer identificador (telefone, e-mail, wa_id) de um prospect que solicitou opt-out
- Identificadores adicionados manualmente pelo usuário (ex: concorrentes, fornecedores)
- Número identificado como inválido ou fora de serviço após múltiplas tentativas

### Consulta obrigatória antes de qualquer contato

Antes de qualquer tentativa de envio de mensagem ou e-mail, o sistema verifica:

```sql
SELECT EXISTS (
  SELECT 1 FROM suppression_list
  WHERE user_id = $1
    AND identifier_type = $2
    AND identifier_value = $3
) AS is_suppressed;
```

Se `is_suppressed = true`, o envio é bloqueado no nível do serviço, independentemente de qualquer outra condição.

### Impossibilidade de remoção sem processo

Registros da `suppression_list` não podem ser excluídos via interface normal. Uma remoção só pode ocorrer se:

1. O próprio titular dos dados solicitar formalmente (direito de retificação LGPD)
2. O processo for documentado com data, motivo e evidência da solicitação
3. Um novo opt-in for registrado após a remoção

---

## 6. Janela de Atendimento WhatsApp 24h

### Regra da Meta

A partir da última mensagem **recebida** do usuário (inbound), o remetente tem 24 horas para responder com mensagens de sessão (texto livre, sem custo adicional). Após esse período, apenas **mensagens de template aprovadas** podem ser enviadas (com custo).

### Rastreamento no sistema

O campo `conversations.session_expires_at` é atualizado toda vez que uma mensagem inbound é recebida:

```sql
UPDATE conversations
SET session_expires_at = NOW() + INTERVAL '24 hours',
    last_message_at = NOW()
WHERE id = $conversation_id;
```

### Decisão de envio

Antes de qualquer envio outbound:

```typescript
function canSendSessionMessage(conversation: Conversation): boolean {
  if (!conversation.session_expires_at) return false;
  return new Date() < new Date(conversation.session_expires_at);
}
```

Se `canSendSessionMessage` retorna `false`:
- Mensagens de texto livre são **bloqueadas**
- Apenas templates aprovados podem ser enviados
- A interface avisa o usuário: "Janela de 24h expirada. Use um template aprovado para retomar o contato."

---

## 7. Modos do Assistente de IA nas Conversas

### Manual

O usuário escreve todas as mensagens. A IA fica disponível como botão "Sugerir resposta" para uso sob demanda. Nenhuma mensagem é enviada ou preparada automaticamente.

Indicado para: negociações sensíveis, clientes VIP, situações fora do script.

### Assistido

Quando uma mensagem inbound chega, a IA gera automaticamente uma sugestão de resposta e a exibe na interface com um botão "Enviar" e "Editar". O usuário vê a sugestão, pode editá-la e decide se envia.

A sugestão **nunca é enviada automaticamente** no modo assistido. Se o usuário não interagir dentro de um tempo configurável, a conversa fica com status `waiting`.

Indicado para: maioria das conversas de prospecção, onde há um fluxo previsível mas o usuário quer controle.

### Automático

A IA responde automaticamente dentro das regras da base de conhecimento. Triggers de **escalação obrigatória para o humano**:

1. Cliente usa frases como "falar com humano", "quero falar com alguém", "atendente"
2. IA com confiança baixa (campo `confidence` no JSON de saída < 0.7)
3. Pergunta fora do escopo da base de conhecimento
4. Menção de valores acima de um threshold configurável (ex: R$ 5.000)
5. Cliente demonstra insatisfação explícita

Quando um trigger dispara: converter `conversation.mode` para `manual`, notificar o usuário via Supabase Realtime, enviar ao cliente: "Um de nossos especialistas assumirá o atendimento em breve."

**Todo envio no modo automático é registrado** em `messages` com `direction = 'outbound'` para auditoria completa.

---

## 8. Regras de Propostas

### Geração por IA

O Proposal Generator cria uma proposta estruturada baseada nos dados da empresa, análise do site e catálogo de serviços do usuário. A proposta gerada recebe `status = 'pending_approval'` e `ai_generated = true`.

### Aprovação obrigatória

**Nenhuma proposta gerada por IA pode ser enviada sem aprovação explícita do usuário.** O fluxo é:

1. IA gera proposta → `status = 'pending_approval'`
2. Usuário revisa na interface de edição de propostas
3. Usuário clica "Aprovar e enviar" → `status = 'approved'`, `approved_by_user = true`, `approved_at = NOW()`
4. Sistema envia → `status = 'sent'`, `sent_at = NOW()`

Propostas em `pending_approval` não aparecem na listagem de "enviadas" nem são contabilizadas nas métricas de propostas ativas.

### Campos obrigatórios antes de envio

- `title` (preenchido)
- `services` (array com pelo menos 1 serviço)
- `total_value` (valor definido)
- `valid_until` (data de validade)
- `approved_by_user = true`

### Validade máxima

Propostas têm validade máxima de 30 dias a partir de `sent_at`. O campo `valid_until` não pode ser definido com mais de 30 dias de distância da data de envio. Propostas expiradas mudam automaticamente para `status = 'expired'` via trigger ou job diário.

---

## 9. Regras de Uso do Google Places

### O que pode ser armazenado

| Dado | Pode armazenar? | Condição |
|---|---|---|
| Place ID | ✅ Sim | Permitido pelos termos para linkback |
| Nome do estabelecimento | ✅ Sim | Para exibição com atribuição |
| Categoria do Place | ✅ Sim | Para exibição com atribuição |
| Endereço formatado | ⚠️ Limitado | Não persistir por mais de 30 dias sem re-fetch |
| Telefone (do Place Details) | ⚠️ Limitado | Referência temporária; dado definitivo vem de outras fontes |
| Fotos do Google Maps | ❌ Não | Proibido copiar fotos dos Places |
| Reviews/Avaliações | ❌ Não | Proibido copiar e redistribuir reviews |
| Coordenadas lat/lng | ⚠️ Limitado | Para exibição em mapa com atribuição |

### Atribuição obrigatória

Qualquer dado derivado do Google Places deve exibir "Powered by Google" com o logo oficial do Google. Isso se aplica a qualquer tela que mostre dados originados da API.

### Como o sistema usa o Google Places

1. **Busca ao vivo**: O usuário pesquisa → sistema chama a API em tempo real → exibe resultados
2. **Place ID salvo**: Apenas o `google_place_id` é persistido no banco para identificação futura
3. **Dados voláteis não persistidos**: Telefone, endereço e nome do Places são usados temporariamente para preencher o formulário de cadastro da empresa, mas o dado definitivo no banco vem da revisão/confirmação pelo usuário
4. **Nunca enriquecer outras bases**: Dados do Places não podem ser usados para alimentar outras ferramentas, vendidos ou compartilhados

### Proibições explícitas

- Scraping de páginas do Google Maps (HTML, JavaScript)
- Uso de proxies para aumentar limites da API
- Armazenamento de dados do Places como base de dados permanente
- Redistribuição de qualquer dado originado do Places
- Uso de Place Details para construir diretórios de empresas
