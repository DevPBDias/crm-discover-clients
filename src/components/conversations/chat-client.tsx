'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Send,
  Sparkles,
  AlertTriangle,
  Check,
  CheckCheck,
  Lock,
  Loader2,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import {
  sendConversationMessage,
  sendConversationTemplate,
  updateConversationMode,
  suggestReplyWithAI,
  markConversationRead,
} from '@/modules/whatsapp/actions';
import { isWhatsAppWindowOpen } from '@/modules/whatsapp/compliance';
import type { Conversation, Message } from '@/types';
import type { ConversationMode } from '@/types/database';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

export function ChatClient({
  initialConversation,
  initialMessages,
  businessName,
  isSuppressed,
}: {
  initialConversation: Conversation;
  initialMessages: Message[];
  businessName: string;
  isSuppressed: boolean;
}) {
  const [conversation, setConversation] =
    useState<Conversation>(initialConversation);
  const [messages, setMessages] = useState<Message[]>(initialMessages);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [suggesting, setSuggesting] = useState(false);
  const [templateName, setTemplateName] = useState('hello_world');
  const [error, setError] = useState<string | null>(null);
  const [nowMs] = useState(() => Date.now());

  const windowOpen = isWhatsAppWindowOpen(conversation.session_expires_at, nowMs);
  const aiContext = conversation.ai_context as {
    suggested_reply?: string;
    escalated?: boolean;
    escalation_reason?: string;
  } | null;

  useEffect(() => {
    if (conversation.unread_count > 0) {
      void markConversationRead(conversation.id);
    }

    const supabase = createClient();
    const msgChannel = supabase
      .channel(`messages:${conversation.id}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'messages',
          filter: `conversation_id=eq.${conversation.id}`,
        },
        (payload) => {
          if (payload.eventType === 'INSERT') {
            const incoming = payload.new as Message;
            setMessages((prev) =>
              prev.some((m) => m.id === incoming.id) ? prev : [...prev, incoming]
            );
          } else if (payload.eventType === 'UPDATE') {
            const updated = payload.new as Message;
            setMessages((prev) =>
              prev.map((m) => (m.id === updated.id ? updated : m))
            );
          }
        }
      )
      .subscribe();

    const convChannel = supabase
      .channel(`conversation:${conversation.id}`)
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'conversations',
          filter: `id=eq.${conversation.id}`,
        },
        (payload) => {
          setConversation(payload.new as Conversation);
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(msgChannel);
      void supabase.removeChannel(convChannel);
    };
  }, [conversation.id, conversation.unread_count]);

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    if (!text.trim() || sending) return;
    setSending(true);
    setError(null);
    const res = await sendConversationMessage(conversation.id, text);
    setSending(false);
    if (res.error) {
      setError(res.error);
      return;
    }
    if (res.message) {
      setMessages((prev) =>
        prev.some((m) => m.id === res.message!.id) ? prev : [...prev, res.message!]
      );
      setText('');
    }
  }

  async function handleSendTemplate(e: React.FormEvent) {
    e.preventDefault();
    if (!templateName.trim() || sending) return;
    setSending(true);
    setError(null);
    const res = await sendConversationTemplate({
      conversationId: conversation.id,
      templateName: templateName.trim(),
    });
    setSending(false);
    if (res.error) {
      setError(res.error);
      return;
    }
    if (res.message) {
      setMessages((prev) =>
        prev.some((m) => m.id === res.message!.id) ? prev : [...prev, res.message!]
      );
    }
  }

  async function handleSuggest() {
    setSuggesting(true);
    setError(null);
    const res = await suggestReplyWithAI(conversation.id);
    setSuggesting(false);
    if (res.error) setError(res.error);
    else if (res.suggestion) setText(res.suggestion);
  }

  async function handleModeChange(mode: ConversationMode) {
    setConversation((prev) => ({ ...prev, mode }));
    const res = await updateConversationMode(conversation.id, mode);
    if (res.error) setError(res.error);
  }

  return (
    <div className="flex h-[calc(100vh-8rem)] flex-col rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] overflow-hidden">
      {/* Chat header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--color-border)] px-4 py-3">
        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="icon-sm"
            render={<Link href="/conversations" aria-label="Voltar" />}
          >
            <ArrowLeft className="size-4" />
          </Button>
          <div>
            <p className="text-sm font-semibold text-[var(--color-text)]">
              {conversation.contact_name ?? businessName}
            </p>
            <p className="text-xs text-muted-foreground">
              {conversation.whatsapp_phone} ·{' '}
              {windowOpen ? 'Janela 24h aberta' : 'Janela 24h expirada'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Select
            value={conversation.mode}
            onValueChange={(v) => void handleModeChange((v as ConversationMode) ?? 'manual')}
          >
            <SelectTrigger className="w-36 h-8 text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="manual">Manual</SelectItem>
              <SelectItem value="assisted">Assistido (IA)</SelectItem>
              <SelectItem value="automatic">Automático (IA)</SelectItem>
            </SelectContent>
          </Select>

          <Button
            variant="outline"
            size="sm"
            render={<Link href={`/leads/${conversation.business_id}`} />}
          >
            Ver Lead
          </Button>
        </div>
      </div>

      {/* Alerts */}
      {isSuppressed && (
        <div className="flex items-center gap-2 bg-destructive/10 px-4 py-2 text-xs text-destructive">
          <Lock className="size-3.5 shrink-0" />
          <span>
            Número na lista de supressão (opt-out). Envios bloqueados pela LGPD.
          </span>
        </div>
      )}

      {aiContext?.escalated && (
        <div className="flex items-center gap-2 bg-amber-50 px-4 py-2 text-xs text-amber-900 border-b border-amber-200">
          <AlertTriangle className="size-3.5 shrink-0 text-amber-600" />
          <span>
            <strong>Escalação para humano:</strong>{' '}
            {aiContext.escalation_reason ?? 'Bot transferiu para atendimento manual.'}
          </span>
        </div>
      )}

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[var(--color-bg)]">
        {messages.length === 0 ? (
          <p className="py-12 text-center text-sm text-muted-foreground">
            Nenhuma mensagem nesta conversa ainda.
          </p>
        ) : (
          messages.map((m) => {
            const isOut = m.direction === 'outbound';
            return (
              <div
                key={m.id}
                className={`flex ${isOut ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[75%] rounded-2xl px-3.5 py-2 text-sm space-y-1 ${
                    isOut
                      ? 'bg-[var(--color-primary)] text-white'
                      : 'bg-[var(--color-surface)] border border-[var(--color-border)] text-[var(--color-text)]'
                  }`}
                >
                  <p className="whitespace-pre-wrap">{m.text_content ?? ''}</p>
                  <div
                    className={`flex items-center justify-end gap-1 text-[10px] ${
                      isOut ? 'text-white/80' : 'text-muted-foreground'
                    }`}
                  >
                    <span>
                      {new Date(m.created_at).toLocaleTimeString('pt-BR', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                    {isOut &&
                      (m.status === 'read' ? (
                        <CheckCheck className="size-3 text-sky-200" />
                      ) : m.status === 'delivered' ? (
                        <CheckCheck className="size-3" />
                      ) : (
                        <Check className="size-3" />
                      ))}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Assisted AI suggestion */}
      {conversation.mode === 'assisted' && aiContext?.suggested_reply && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--color-border)] bg-primary/5 px-4 py-2 text-xs">
          <div className="flex items-center gap-2 min-w-0">
            <Sparkles className="size-3.5 text-[var(--color-primary)] shrink-0" />
            <span className="truncate">
              <strong>Sugestão IA:</strong> {aiContext.suggested_reply}
            </span>
          </div>
          <Button
            type="button"
            size="sm"
            variant="secondary"
            onClick={() => setText(aiContext.suggested_reply ?? '')}
          >
            Usar sugestão
          </Button>
        </div>
      )}

      {error && (
        <p className="bg-destructive/10 px-4 py-2 text-xs text-destructive">
          {error}
        </p>
      )}

      {/* Composer */}
      <div className="border-t border-[var(--color-border)] p-3">
        {isSuppressed ? (
          <p className="text-center text-xs text-muted-foreground py-1">
            Envio desabilitado (opt-out registrado).
          </p>
        ) : windowOpen ? (
          <form onSubmit={handleSend} className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={suggesting}
              onClick={handleSuggest}
              title="Sugerir resposta com IA"
            >
              {suggesting ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Sparkles className="size-4" />
              )}
              Sugerir
            </Button>
            <Input
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Digite uma mensagem e pressione Enter..."
              disabled={sending}
            />
            <Button type="submit" size="sm" disabled={sending || !text.trim()}>
              {sending ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Send className="size-4" />
              )}
              Enviar
            </Button>
          </form>
        ) : (
          <form
            onSubmit={handleSendTemplate}
            className="flex flex-wrap items-center gap-2"
          >
            <Badge variant="destructive" className="shrink-0">
              Janela 24h expirada
            </Badge>
            <Input
              value={templateName}
              onChange={(e) => setTemplateName(e.target.value)}
              placeholder="Nome do template aprovado (ex: hello_world)"
              className="flex-1 min-w-48"
            />
            <Button type="submit" size="sm" disabled={sending}>
              <Send className="size-4" />
              Enviar Template
            </Button>
          </form>
        )}
      </div>
    </div>
  );
}
