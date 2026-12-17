import { notFound, redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { isPhoneSuppressed } from '@/modules/whatsapp/compliance';
import { ChatClient } from '@/components/conversations/chat-client';

export default async function ConversationDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect('/login');

  const { data: conversation } = await supabase
    .from('conversations')
    .select('*')
    .eq('id', id)
    .eq('user_id', user.id)
    .single();

  if (!conversation) notFound();

  const [messagesRes, bizRes, suppressed] = await Promise.all([
    supabase
      .from('messages')
      .select('*')
      .eq('conversation_id', conversation.id)
      .eq('user_id', user.id)
      .order('created_at', { ascending: true }),
    supabase
      .from('businesses')
      .select('name')
      .eq('id', conversation.business_id)
      .maybeSingle(),
    isPhoneSuppressed(supabase, user.id, conversation.whatsapp_phone),
  ]);

  return (
    <ChatClient
      initialConversation={conversation}
      initialMessages={messagesRes.data ?? []}
      businessName={bizRes.data?.name ?? conversation.whatsapp_phone}
      isSuppressed={suppressed}
    />
  );
}
