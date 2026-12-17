import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Settings } from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import { Button } from '@/components/ui/button';
import { ConversationsInboxClient } from '@/components/conversations/conversations-inbox-client';

export default async function ConversationsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect('/login');

  const { data: conversations } = await supabase
    .from('conversations')
    .select('*')
    .eq('user_id', user.id)
    .order('last_message_at', { ascending: false, nullsFirst: false });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-[var(--color-text)]">
            Conversas WhatsApp
          </h1>
          <p className="text-sm text-muted-foreground">
            Caixa de entrada em tempo real com controle de janela de 24h e modos de IA.
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          render={<Link href="/settings/integrations/whatsapp" />}
        >
          <Settings className="size-4" />
          Configurar WhatsApp
        </Button>
      </div>

      <ConversationsInboxClient
        userId={user.id}
        initialConversations={conversations ?? []}
      />
    </div>
  );
}
