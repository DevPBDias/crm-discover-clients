import { createClient as createSupabaseAdmin } from '@supabase/supabase-js';
import type { Database, MessageStatus } from '@/types/database';
import { normalizePhone } from '@/lib/utils/normalizers';
import { createAIProvider } from '@/services/ai/factory';
import { sendWhatsAppTextMessage, sendWhatsAppTemplateMessage } from '@/services/whatsapp/client';
import { detectOptOutKeyword } from './compliance';
import { z } from 'zod';

interface MetaWebhookPayload {
  entry?: {
    changes?: {
      value?: {
        messages?: {
          id: string;
          from: string;
          timestamp: string;
          type: string;
          text?: { body?: string };
        }[];
        contacts?: { wa_id: string; profile?: { name?: string } }[];
        statuses?: {
          id: string;
          status: string;
          timestamp: string;
        }[];
      };
    }[];
  }[];
}

const ESCALATION_KEYWORDS = [
  'falar com humano',
  'atendente',
  'pessoa real',
  'gerente',
  'reclamação',
  'procon',
  'processo',
];

const AutoReplySchema = z.object({
  reply: z.string().max(800),
  confidence: z.number().min(0).max(1),
  shouldEscalate: z.boolean(),
});

/**
 * Processes an incoming Meta WhatsApp webhook payload asynchronously.
 */
export async function processWhatsAppWebhookPayload(
  payload: MetaWebhookPayload
): Promise<void> {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceRoleKey) return;

  const admin = createSupabaseAdmin<Database>(supabaseUrl, serviceRoleKey);

  for (const entry of payload.entry ?? []) {
    for (const change of entry.changes ?? []) {
      const value = change.value;
      if (!value) continue;

      // 1. Delivery/read status updates
      for (const st of value.statuses ?? []) {
        const mappedStatus = (['sent', 'delivered', 'read', 'failed'].includes(st.status)
          ? st.status
          : 'sent') as MessageStatus;

        const patch: Database['public']['Tables']['messages']['Update'] = {
          status: mappedStatus,
        };
        if (mappedStatus === 'delivered') patch.delivered_at = new Date().toISOString();
        if (mappedStatus === 'read') patch.read_at = new Date().toISOString();

        await admin
          .from('messages')
          .update(patch)
          .eq('wa_message_id', st.id);
      }

      // 2. Inbound messages
      for (const msg of value.messages ?? []) {
        // Idempotency check by wa_message_id
        const { data: existingMsg } = await admin
          .from('messages')
          .select('id')
          .eq('wa_message_id', msg.id)
          .maybeSingle();

        if (existingMsg) continue;

        const normalized = normalizePhone(msg.from) ?? `+${msg.from}`;
        const contactName =
          value.contacts?.find((c) => c.wa_id === msg.from)?.profile?.name ?? null;
        const textBody = msg.text?.body ?? '';

        // Find conversation by phone
        const { data: conv } = await admin
          .from('conversations')
          .select('*')
          .in('whatsapp_phone', [normalized, msg.from])
          .limit(1)
          .maybeSingle();

        if (!conv) continue;

        const nowIso = new Date().toISOString();
        const expiresIso = new Date(Date.now() + 24 * 3600 * 1000).toISOString();

        await admin.from('messages').insert({
          conversation_id: conv.id,
          user_id: conv.user_id,
          wa_message_id: msg.id,
          direction: 'inbound',
          content_type: 'text',
          text_content: textBody,
          status: 'delivered',
          delivered_at: nowIso,
        });

        // Implicit opt-in on first inbound message
        await admin.from('contact_permissions').insert({
          business_id: conv.business_id,
          user_id: conv.user_id,
          permission_type: 'opt_in',
          channel: 'whatsapp',
          granted_at: nowIso,
          source: 'whatsapp_inbound',
        });

        // Check opt-out keyword
        if (detectOptOutKeyword(textBody)) {
          await admin.from('suppression_list').insert({
            user_id: conv.user_id,
            identifier_type: 'phone',
            identifier_value: normalized,
            reason: `Opt-out via WhatsApp: "${textBody.slice(0, 100)}"`,
          });

          await admin
            .from('conversations')
            .update({
              mode: 'manual',
              status: 'closed',
              last_message_at: nowIso,
              session_expires_at: expiresIso,
              unread_count: conv.unread_count + 1,
            })
            .eq('id', conv.id);

          try {
            await sendWhatsAppTemplateMessage({
              toPhone: conv.whatsapp_phone,
              templateName: 'optout_confirmation',
            });
          } catch {
            // Template may not be configured in dev
          }
          continue;
        }

        // Update conversation window & unread count
        await admin
          .from('conversations')
          .update({
            contact_name: conv.contact_name ?? contactName,
            last_message_at: nowIso,
            session_expires_at: expiresIso,
            unread_count: conv.unread_count + 1,
          })
          .eq('id', conv.id);

        // Mode-specific handling
        if (conv.mode === 'assisted' && textBody) {
          try {
            const ai = createAIProvider();
            const suggestion = await ai.complete(
              `Gere uma sugestão curta e educada de resposta para esta mensagem do cliente: "${textBody}"`,
              {
                userId: conv.user_id,
                businessId: conv.business_id,
                interactionType: 'message_suggestion',
                temperature: 0.3,
              }
            );
            await admin
              .from('conversations')
              .update({
                ai_context: {
                  ...(conv.ai_context ?? {}),
                  suggested_reply: suggestion.content,
                },
              })
              .eq('id', conv.id);
          } catch {
            // Ignore AI failure in background
          }
        } else if (conv.mode === 'automatic' && textBody) {
          const hasEscalationKeyword = ESCALATION_KEYWORDS.some((kw) =>
            textBody.toLowerCase().includes(kw)
          );

          if (hasEscalationKeyword) {
            await admin
              .from('conversations')
              .update({
                mode: 'manual',
                ai_context: {
                  ...(conv.ai_context ?? {}),
                  escalated: true,
                  escalation_reason: 'Palavra-chave de escalação detectada',
                },
              })
              .eq('id', conv.id);
            continue;
          }

          try {
            const ai = createAIProvider();
            const auto = await ai.completeStructured(
              `Responda ao cliente de forma objetiva e comercial. Mensagem: "${textBody}". Retorne JSON { reply, confidence (0-1), shouldEscalate (boolean) }.`,
              AutoReplySchema,
              {
                userId: conv.user_id,
                businessId: conv.business_id,
                interactionType: 'message_suggestion',
                temperature: 0.2,
              }
            );

            if (auto.data.shouldEscalate || auto.data.confidence < 0.7) {
              await admin
                .from('conversations')
                .update({
                  mode: 'manual',
                  ai_context: {
                    ...(conv.ai_context ?? {}),
                    escalated: true,
                    escalation_reason: 'Baixa confiança da IA ou solicitação de humano',
                  },
                })
                .eq('id', conv.id);
            } else {
              const sent = await sendWhatsAppTextMessage(
                conv.whatsapp_phone,
                auto.data.reply
              );
              await admin.from('messages').insert({
                conversation_id: conv.id,
                user_id: conv.user_id,
                wa_message_id: sent.messages?.[0]?.id ?? null,
                direction: 'outbound',
                content_type: 'text',
                text_content: auto.data.reply,
                status: 'sent',
                sent_at: new Date().toISOString(),
              });
            }
          } catch {
            await admin
              .from('conversations')
              .update({
                mode: 'manual',
                ai_context: {
                  ...(conv.ai_context ?? {}),
                  escalated: true,
                  escalation_reason: 'Falha ao gerar resposta automática',
                },
              })
              .eq('id', conv.id);
          }
        }
      }
    }
  }
}
