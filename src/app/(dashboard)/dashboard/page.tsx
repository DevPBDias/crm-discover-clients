import {
  Building2,
  Target,
  TrendingUp,
  Shield,
  MessageCircle,
  Send,
  CheckCircle2,
  DollarSign,
  BarChart3,
  Clock,
  CalendarCheck,
  AlertTriangle,
} from 'lucide-react';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import { redirect } from 'next/navigation';
import { MetricCard } from '@/components/dashboard/metric-card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

function getTomorrowIso(): string {
  return new Date(Date.now() + 24 * 3600 * 1000).toISOString();
}

export default async function DashboardPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect('/login');

  const [
    businessesResult,
    highOpportunityResult,
    contactsResult,
    conversationsResult,
    proposalsSentResult,
    proposalsAcceptedResult,
    revenueRealizedResult,
    revenuePotentialResult,
    leadsAnalyzedResult,
    reviewNeededResult,
    recentActivitiesResult,
    upcomingFollowUpsResult,
  ] = await Promise.all([
    supabase
      .from('businesses')
      .select('*', { count: 'exact', head: true })
      .eq('user_id', user.id),
    supabase
      .from('businesses')
      .select('*', { count: 'exact', head: true })
      .eq('user_id', user.id)
      .eq('opportunity_level', 'high'),
    supabase
      .from('contact_permissions')
      .select('*', { count: 'exact', head: true })
      .eq('user_id', user.id)
      .eq('permission_type', 'opt_in'),
    supabase
      .from('conversations')
      .select('*', { count: 'exact', head: true })
      .eq('user_id', user.id)
      .eq('status', 'open'),
    supabase
      .from('sales_proposals')
      .select('*', { count: 'exact', head: true })
      .eq('user_id', user.id)
      .eq('status', 'sent'),
    supabase
      .from('sales_proposals')
      .select('*', { count: 'exact', head: true })
      .eq('user_id', user.id)
      .eq('status', 'accepted'),
    supabase
      .from('sales_proposals')
      .select('total_value')
      .eq('user_id', user.id)
      .eq('status', 'accepted'),
    supabase
      .from('sales_proposals')
      .select('total_value')
      .eq('user_id', user.id)
      .in('status', ['draft', 'pending_approval', 'approved', 'sent']),
    supabase
      .from('businesses')
      .select('*', { count: 'exact', head: true })
      .eq('user_id', user.id)
      .not('opportunity_score', 'is', null),
    supabase
      .from('businesses')
      .select('*', { count: 'exact', head: true })
      .eq('user_id', user.id)
      .eq('review_needed', true),
    supabase
      .from('activities')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(5),
    supabase
      .from('activities')
      .select('*')
      .eq('user_id', user.id)
      .eq('is_completed', false)
      .not('due_at', 'is', null)
      .order('due_at', { ascending: true })
      .limit(5),
  ]);

  function formatCurrency(rows: { total_value: number | null }[] | null): string {
    const sum = (rows ?? []).reduce((acc, row) => acc + (row.total_value ?? 0), 0);
    return new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: 'BRL',
    }).format(sum);
  }

  const metrics = [
    {
      title: 'Empresas Cadastradas',
      value: businessesResult.count ?? 0,
      icon: Building2,
    },
    {
      title: 'Leads Analisados',
      value: leadsAnalyzedResult.count ?? 0,
      icon: BarChart3,
    },
    {
      title: 'Oportunidades Altas',
      value: highOpportunityResult.count ?? 0,
      icon: TrendingUp,
    },
    {
      title: 'Contatos Autorizados',
      value: contactsResult.count ?? 0,
      icon: Shield,
    },
    {
      title: 'Conversas Ativas',
      value: conversationsResult.count ?? 0,
      icon: MessageCircle,
    },
    {
      title: 'Propostas Enviadas',
      value: proposalsSentResult.count ?? 0,
      icon: Send,
    },
    {
      title: 'Negócios Fechados',
      value: proposalsAcceptedResult.count ?? 0,
      icon: CheckCircle2,
    },
    {
      title: 'Faturamento Potencial',
      value: formatCurrency(revenuePotentialResult.data as { total_value: number | null }[]),
      icon: Target,
    },
    {
      title: 'Faturamento Realizado',
      value: formatCurrency(revenueRealizedResult.data as { total_value: number | null }[]),
      icon: DollarSign,
    },
  ];

  const tomorrowIso = getTomorrowIso();
  const reviewCount = reviewNeededResult.count ?? 0;
  const recentActivities = recentActivitiesResult.data ?? [];
  const upcomingFollowUps = upcomingFollowUpsResult.data ?? [];

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-semibold text-[var(--color-text)]">Dashboard</h1>

      {reviewCount > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <div className="flex items-center gap-2">
            <AlertTriangle className="size-4 shrink-0 text-amber-600" />
            <span>
              <strong>Revisão necessária:</strong> {reviewCount}{' '}
              {reviewCount === 1
                ? 'empresa suspeita de duplicidade.'
                : 'empresas suspeitas de duplicidade.'}
            </span>
          </div>
          <Button variant="outline" size="sm" render={<Link href="/leads/duplicates" />}>
            Revisar agora
          </Button>
        </div>
      )}

      {/* Metric cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {metrics.map((metric) => (
          <MetricCard
            key={metric.title}
            title={metric.title}
            value={metric.value}
            icon={metric.icon}
          />
        ))}
      </div>

      {/* Recent activities */}
      <div className="space-y-3">
        <h2 className="text-base font-medium text-[var(--color-text)]">Atividades Recentes</h2>
        {recentActivities.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-[var(--color-border)] py-12 text-center">
            <Clock className="size-10 text-muted-foreground/40" />
            <p className="text-sm text-muted-foreground">Nenhuma atividade recente</p>
          </div>
        ) : (
          <div className="divide-y divide-[var(--color-border)] rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-4">
            {recentActivities.map((act) => (
              <div key={act.id} className="flex items-center justify-between py-3 text-sm">
                <div className="flex items-center gap-2">
                  <Badge variant="outline">{act.type}</Badge>
                  <Link href={`/leads/${act.business_id}`} className="hover:underline font-medium">
                    {act.title}
                  </Link>
                </div>
                <span className="text-xs text-muted-foreground">
                  {new Date(act.created_at).toLocaleDateString('pt-BR')}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Upcoming follow-ups */}
      <div className="space-y-3">
        <h2 className="text-base font-medium text-[var(--color-text)]">Próximos Follow-ups</h2>
        {upcomingFollowUps.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-[var(--color-border)] py-12 text-center">
            <CalendarCheck className="size-10 text-muted-foreground/40" />
            <p className="text-sm text-muted-foreground">Nenhum follow-up agendado</p>
          </div>
        ) : (
          <div className="divide-y divide-[var(--color-border)] rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-4">
            {upcomingFollowUps.map((fu) => {
              const isUrgent = Boolean(fu.due_at && fu.due_at <= tomorrowIso);
              return (
                <div key={fu.id} className="flex items-center justify-between py-3 text-sm">
                  <div className="flex items-center gap-2">
                    <Badge variant={isUrgent ? 'destructive' : 'secondary'}>
                      {isUrgent ? 'Urgente (<24h)' : fu.priority}
                    </Badge>
                    <Link href={`/leads/${fu.business_id}`} className="hover:underline font-medium">
                      {fu.title}
                    </Link>
                  </div>
                  <span className="text-xs text-muted-foreground">
                    {fu.due_at ? new Date(fu.due_at).toLocaleString('pt-BR') : '—'}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
