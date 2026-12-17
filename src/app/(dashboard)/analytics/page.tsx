import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { AnalyticsClient } from '@/components/analytics/analytics-client';

export default async function AnalyticsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect('/login');

  const [bizRes, propRes, aiRes] = await Promise.all([
    supabase
      .from('businesses')
      .select('crm_stage, category, opportunity_level, created_at')
      .eq('user_id', user.id)
      .is('is_duplicate_of', null),
    supabase
      .from('sales_proposals')
      .select('status, total_value, created_at')
      .eq('user_id', user.id),
    supabase
      .from('ai_interactions')
      .select('cost_usd, total_tokens, created_at')
      .eq('user_id', user.id),
  ]);

  return (
    <AnalyticsClient
      businesses={bizRes.data ?? []}
      proposals={propRes.data ?? []}
      aiInteractions={aiRes.data ?? []}
    />
  );
}
