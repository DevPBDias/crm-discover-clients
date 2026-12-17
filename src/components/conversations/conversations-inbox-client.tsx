'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Search, MessageCircle } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { getWindowStatus } from '@/modules/whatsapp/compliance';
import type { Conversation } from '@/types';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';

const MODE_LABELS: Record<string, string> = {
  manual: 'Manual',
  assisted: 'Assistido',
  automatic: 'Automático',
};

const WINDOW_DOT: Record<'open' | 'expiring' | 'expired', { color: string; label: string }> = {
  open: { color: 'bg-green-500', label: 'Janela 24h aberta' },
  expiring: { color: 'bg-amber-500', label: 'Janela expirando' },
  expired: { color: 'bg-red-500', label: 'Janela expirada' },
};

export function ConversationsInboxClient({
  userId,
  initialConversations,
}: {
  userId: string;
  initialConversations: Conversation[];
}) {
  const [conversations, setConversations] =
    useState<Conversation[]>(initialConversations);
  const [search, setSearch] = useState('');
  const [nowMs] = useState(() => Date.now());

  useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel(`conversations:${userId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'conversations',
          filter: `user_id=eq.${userId}`,
        },
        (payload) => {
          if (payload.eventType === 'INSERT') {
            const inserted = payload.new as Conversation;
            setConversations((prev) => [inserted, ...prev]);
          } else if (payload.eventType === 'UPDATE') {
            const updated = payload.new as Conversation;
            setConversations((prev) =>
              prev
                .map((c) => (c.id === updated.id ? updated : c))
                .sort((a, b) =>
                  (b.last_message_at ?? b.created_at).localeCompare(
                    a.last_message_at ?? a.created_at
                  )
                )
            );
          }
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [userId]);

  const filtered = conversations.filter((c) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      (c.contact_name ?? '').toLowerCase().includes(q) ||
      c.whatsapp_phone.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-4">
      <div className="relative max-w-sm">
        <Search className="absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Buscar por nome ou número..."
          className="pl-8"
        />
      </div>

      {filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-[var(--color-border)] py-20 text-center">
          <MessageCircle className="size-12 text-muted-foreground/40" />
          <div>
            <h2 className="text-base font-medium">Nenhuma conversa ainda</h2>
            <p className="text-sm text-muted-foreground">
              Quando seus leads responderem no WhatsApp, as conversas aparecerão aqui em tempo real.
            </p>
          </div>
        </div>
      ) : (
        <div className="divide-y divide-[var(--color-border)] rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)]">
          {filtered.map((c) => {
            const wStatus = getWindowStatus(c.session_expires_at, nowMs);
            const dot = WINDOW_DOT[wStatus];

            return (
              <Link
                key={c.id}
                href={`/conversations/${c.id}`}
                className="flex items-center justify-between gap-4 p-4 hover:bg-muted/40 transition-colors"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2">
                    <span
                      className={`inline-block size-2.5 rounded-full ${dot.color}`}
                      title={dot.label}
                    />
                    <span className="font-medium text-sm text-[var(--color-text)] truncate">
                      {c.contact_name ?? c.whatsapp_phone}
                    </span>
                    <Badge variant="outline" className="text-xs">
                      {MODE_LABELS[c.mode] ?? c.mode}
                    </Badge>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {c.whatsapp_phone} · {dot.label}
                  </p>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  {c.unread_count > 0 && (
                    <Badge variant="default">{c.unread_count}</Badge>
                  )}
                  <span className="text-xs text-muted-foreground">
                    {c.last_message_at
                      ? new Date(c.last_message_at).toLocaleString('pt-BR')
                      : '—'}
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
