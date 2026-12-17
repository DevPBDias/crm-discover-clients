import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Plus } from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import { Button } from '@/components/ui/button';
import { LeadsTableClient } from '@/components/leads/leads-table-client';

const PAGE_SIZE = 50;

const ALLOWED_SORT_COLUMNS = [
  'name',
  'category',
  'city',
  'opportunity_score',
  'crm_stage',
  'created_at',
] as const;

type SortColumn = (typeof ALLOWED_SORT_COLUMNS)[number];

interface LeadsSearchParams {
  q?: string;
  city?: string;
  state?: string;
  category?: string;
  stage?: string;
  opportunity?: string;
  minScore?: string;
  maxScore?: string;
  sortBy?: string;
  sortOrder?: string;
  page?: string;
}

export default async function LeadsPage({
  searchParams,
}: {
  searchParams: Promise<LeadsSearchParams>;
}) {
  const sp = await searchParams;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect('/login');

  const page = Math.max(1, Number(sp.page) || 1);
  const sortBy: SortColumn = ALLOWED_SORT_COLUMNS.includes(sp.sortBy as SortColumn)
    ? (sp.sortBy as SortColumn)
    : 'created_at';
  const sortOrder = sp.sortOrder === 'asc' ? 'asc' : 'desc';

  let query = supabase
    .from('businesses')
    .select('*', { count: 'exact' })
    .eq('user_id', user.id)
    .is('is_duplicate_of', null);

  if (sp.q?.trim()) {
    query = query.ilike('name', `%${sp.q.trim()}%`);
  }
  if (sp.city?.trim()) {
    query = query.ilike('city', `%${sp.city.trim()}%`);
  }
  if (sp.state?.trim()) {
    query = query.ilike('state', `%${sp.state.trim()}%`);
  }
  if (sp.category?.trim()) {
    query = query.ilike('category', `%${sp.category.trim()}%`);
  }
  if (sp.stage && sp.stage !== 'all') {
    query = query.eq('crm_stage', sp.stage as never);
  }
  if (sp.opportunity && sp.opportunity !== 'all') {
    query = query.eq('opportunity_level', sp.opportunity as never);
  }
  const minScore = Number(sp.minScore);
  if (sp.minScore && Number.isFinite(minScore)) {
    query = query.gte('opportunity_score', minScore);
  }
  const maxScore = Number(sp.maxScore);
  if (sp.maxScore && Number.isFinite(maxScore)) {
    query = query.lte('opportunity_score', maxScore);
  }

  const from = (page - 1) * PAGE_SIZE;
  const to = from + PAGE_SIZE - 1;

  const [leadsRes, reviewRes] = await Promise.all([
    query.order(sortBy, { ascending: sortOrder === 'asc' }).range(from, to),
    supabase
      .from('businesses')
      .select('*', { count: 'exact', head: true })
      .eq('user_id', user.id)
      .eq('review_needed', true),
  ]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-[var(--color-text)]">Leads</h1>
          <p className="text-sm text-muted-foreground">
            Empresas cadastradas via prospecção ou cadastro manual.
          </p>
        </div>
        <Button render={<Link href="/leads/new" />}>
          <Plus className="size-4" />
          Nova empresa
        </Button>
      </div>

      <LeadsTableClient
        businesses={leadsRes.data ?? []}
        totalCount={leadsRes.count ?? 0}
        page={page}
        pageSize={PAGE_SIZE}
        reviewCount={reviewRes.count ?? 0}
        initialFilters={{
          q: sp.q ?? '',
          city: sp.city ?? '',
          state: sp.state ?? '',
          category: sp.category ?? '',
          stage: sp.stage ?? 'all',
          opportunity: sp.opportunity ?? 'all',
          minScore: sp.minScore ?? '',
          maxScore: sp.maxScore ?? '',
          sortBy,
          sortOrder,
        }}
      />
    </div>
  );
}
