import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import {
  ProposalsClient,
  type ProposalWithBusiness,
} from '@/components/proposals/proposals-client';

export default async function ProposalsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect('/login');

  const [proposalsRes, businessesRes] = await Promise.all([
    supabase
      .from('sales_proposals')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false }),
    supabase
      .from('businesses')
      .select('id, name')
      .eq('user_id', user.id)
      .is('is_duplicate_of', null)
      .order('name', { ascending: true }),
  ]);

  const bizMap = new Map(
    (businessesRes.data ?? []).map((b) => [b.id, b.name])
  );

  const proposals: ProposalWithBusiness[] = (proposalsRes.data ?? []).map((p) => ({
    ...p,
    business_name: bizMap.get(p.business_id) ?? 'Empresa',
  }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-[var(--color-text)]">
          Propostas Comerciais
        </h1>
        <p className="text-sm text-muted-foreground">
          Gere, revise, aprove e exporte propostas comerciais para seus leads.
        </p>
      </div>

      <ProposalsClient
        initialProposals={proposals}
        businesses={businessesRes.data ?? []}
      />
    </div>
  );
}
