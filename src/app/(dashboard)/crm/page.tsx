import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import {
  CrmKanbanClient,
  type KanbanBusiness,
} from '@/components/crm/crm-kanban-client';

export default async function CrmPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect('/login');

  const [businessesRes, proposalsRes] = await Promise.all([
    supabase
      .from('businesses')
      .select('*')
      .eq('user_id', user.id)
      .is('is_duplicate_of', null)
      .not('crm_stage', 'in', '("new","analyzed","no_interest")')
      .order('updated_at', { ascending: false }),
    supabase
      .from('sales_proposals')
      .select('business_id, total_value, status')
      .eq('user_id', user.id)
      .neq('status', 'rejected')
      .neq('status', 'expired'),
  ]);

  const valueByBusiness = new Map<string, number>();
  for (const p of proposalsRes.data ?? []) {
    const prev = valueByBusiness.get(p.business_id) ?? 0;
    valueByBusiness.set(p.business_id, prev + Number(p.total_value ?? 0));
  }

  const kanbanBusinesses: KanbanBusiness[] = (businessesRes.data ?? []).map(
    (b) => ({
      ...b,
      potential_value: valueByBusiness.get(b.id) ?? 0,
    })
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-[var(--color-text)]">
          CRM Kanban
        </h1>
        <p className="text-sm text-muted-foreground">
          Arraste os leads qualificados entre os estágios do funil comercial.
        </p>
      </div>

      <CrmKanbanClient initialBusinesses={kanbanBusinesses} />
    </div>
  );
}
