import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { ProspectingClient } from '@/components/prospecting/prospecting-client';

export default async function ProspectingPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect('/login');

  const { data: history } = await supabase
    .from('search_jobs')
    .select('*')
    .eq('user_id', user.id)
    .order('created_at', { ascending: false })
    .limit(20);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-[var(--color-text)]">
          Central de Prospecção
        </h1>
        <p className="text-sm text-muted-foreground">
          Descubra novas empresas e importe para sua base de leads com deduplicação automática.
        </p>
      </div>

      <ProspectingClient initialHistory={history ?? []} />
    </div>
  );
}
