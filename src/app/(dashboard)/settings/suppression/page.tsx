import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { SuppressionClient } from '@/components/settings/suppression-client';

export default async function SuppressionPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect('/login');

  const { data: entries } = await supabase
    .from('suppression_list')
    .select('*')
    .eq('user_id', user.id)
    .order('added_at', { ascending: false });

  return <SuppressionClient entries={entries ?? []} />;
}
