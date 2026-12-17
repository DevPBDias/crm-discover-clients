import { notFound, redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { ProposalDetailClient } from '@/components/proposals/proposal-detail-client';

export default async function ProposalDetailPage({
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

  const { data: proposal } = await supabase
    .from('sales_proposals')
    .select('*')
    .eq('id', id)
    .eq('user_id', user.id)
    .single();

  if (!proposal) notFound();

  const { data: business } = await supabase
    .from('businesses')
    .select('name')
    .eq('id', proposal.business_id)
    .maybeSingle();

  return (
    <ProposalDetailClient
      proposal={proposal}
      businessName={business?.name ?? 'Empresa'}
    />
  );
}
