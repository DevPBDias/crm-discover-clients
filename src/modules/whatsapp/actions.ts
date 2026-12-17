'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import {
  sendWhatsAppTextMessage,
  sendWhatsAppTemplateMessage,
} from '@/services/whatsapp/client';
import { createAIProvider } from '@/services/ai/factory';
import {
  isPhoneSuppressed,
  isWhatsAppWindowOpen,
} from './compliance';
import type { ConversationMode } from '@/types/database';
import type { Message } from '@/types';

export async function sendConversationMessage(
  conversationId: string,
  text: string
): Promise<{ message: Message | null; error: string | null }> {
  const trimmed = text.trim();
  if (!trimmed) return { message: null, error: 'Mensagem vazia' };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { message: null, error: 'Não autenticado' };

  const { data: conv, error: convErr } = await supabase
    .from('conversations')
    .select('*')
    .eq('id', conversationId)
    .eq('user_id', user.id)
    .single();

  if (convErr || !conv) {
    return {
      message: null,
      error: convErr?.message ?? 'Conversa não encontrada',
    };
  }

  // 1. Check suppression_list
  if (await isPhoneSuppressed(supabase, user.id, conv.whatsapp_phone)) {
    return {
      message: null,
      error: 'Envio bloqueado: número está na lista de supressão (opt-out).',
    };
  }

  // 2. Check 24h window
  if (!isWhatsAppWindowOpen(conv.session_expires_at)) {
    return {
      message: null,
      error: 'Janela de 24h expirada. Envie um template aprovado.',
    };
  }

  let waMessageId: string | null = null;
  try {
    const res = await sendWhatsAppTextMessage(conv.whatsapp_phone, trimmed);
    waMessageId = res.messages?.[0]?.id ?? null;
  } catch (err) {
    return {
      message: null,
      error: err instanceof Error ? err.message : 'Erro ao enviar via WhatsApp',
    };
  }

  const nowIso = new Date().toISOString();
  const { data: saved, error: insertErr } = await supabase
    .from('messages')
    .insert({
      conversation_id: conv.id,
      user_id: user.id,
      wa_message_id: waMessageId,
      direction: 'outbound',
      content_type: 'text',
      text_content: trimmed,
      status: 'sent',
      sent_at: nowIso,
    })
    .select()
    .single();

  if (insertErr) return { message: null, error: insertErr.message };

  await supabase
    .from('conversations')
    .update({ last_message_at: nowIso })
    .eq('id', conv.id)
    .eq('user_id', user.id);

  revalidatePath(`/conversations/${conversationId}`);
  revalidatePath('/conversations');
  return { message: saved, error: null };
}

export async function sendConversationTemplate(params: {
  conversationId: string;
  templateName: string;
  bodyParameters?: string[];
}): Promise<{ message: Message | null; error: string | null }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { message: null, error: 'Não autenticado' };

  const { data: conv } = await supabase
    .from('conversations')
    .select('*')
    .eq('id', params.conversationId)
    .eq('user_id', user.id)
    .single();

  if (!conv) return { message: null, error: 'Conversa não encontrada' };

  if (await isPhoneSuppressed(supabase, user.id, conv.whatsapp_phone)) {
    return {
      message: null,
      error: 'Envio bloqueado: número está na lista de supressão (opt-out).',
    };
  }

  let waMessageId: string | null = null;
  try {
    const res = await sendWhatsAppTemplateMessage({
      toPhone: conv.whatsapp_phone,
      templateName: params.templateName,
      bodyParameters: params.bodyParameters,
    });
    waMessageId = res.messages?.[0]?.id ?? null;
  } catch (err) {
    return {
      message: null,
      error:
        err instanceof Error ? err.message : 'Erro ao enviar template WhatsApp',
    };
  }

  const nowIso = new Date().toISOString();
  const { data: saved, error: insertErr } = await supabase
    .from('messages')
    .insert({
      conversation_id: conv.id,
      user_id: user.id,
      wa_message_id: waMessageId,
      direction: 'outbound',
      content_type: 'template',
      template_name: params.templateName,
      template_params: { params: params.bodyParameters ?? [] },
      text_content: `[Template: ${params.templateName}]`,
      status: 'sent',
      sent_at: nowIso,
    })
    .select()
    .single();

  if (insertErr) return { message: null, error: insertErr.message };

  await supabase
    .from('conversations')
    .update({ last_message_at: nowIso })
    .eq('id', conv.id)
    .eq('user_id', user.id);

  revalidatePath(`/conversations/${params.conversationId}`);
  revalidatePath('/conversations');
  return { message: saved, error: null };
}

export async function updateConversationMode(
  conversationId: string,
  mode: ConversationMode
): Promise<{ error: string | null }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { error: 'Não autenticado' };

  const { error } = await supabase
    .from('conversations')
    .update({ mode })
    .eq('id', conversationId)
    .eq('user_id', user.id);

  if (error) return { error: error.message };

  revalidatePath(`/conversations/${conversationId}`);
  revalidatePath('/conversations');
  return { error: null };
}

export async function suggestReplyWithAI(
  conversationId: string
): Promise<{ suggestion: string | null; error: string | null }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { suggestion: null, error: 'Não autenticado' };

  const [convRes, msgsRes] = await Promise.all([
    supabase
      .from('conversations')
      .select('*')
      .eq('id', conversationId)
      .eq('user_id', user.id)
      .single(),
    supabase
      .from('messages')
      .select('direction, text_content, created_at')
      .eq('conversation_id', conversationId)
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(10),
  ]);

  if (convRes.error || !convRes.data) {
    return { suggestion: null, error: 'Conversa não encontrada' };
  }

  try {
    const ai = createAIProvider();
    const history = (msgsRes.data ?? []).reverse();
    const res = await ai.complete(
      `Sugira uma resposta curta, natural e comercial em português para continuar esta conversa de WhatsApp:\n${JSON.stringify(
        history,
        null,
        2
      )}`,
      {
        userId: user.id,
        businessId: convRes.data.business_id,
        interactionType: 'message_suggestion',
        temperature: 0.3,
      }
    );

    return { suggestion: res.content.trim(), error: null };
  } catch (err) {
    return {
      suggestion: null,
      error: err instanceof Error ? err.message : 'Erro ao gerar sugestão',
    };
  }
}

export async function markConversationRead(
  conversationId: string
): Promise<void> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return;

  await supabase
    .from('conversations')
    .update({ unread_count: 0 })
    .eq('id', conversationId)
    .eq('user_id', user.id);
}
