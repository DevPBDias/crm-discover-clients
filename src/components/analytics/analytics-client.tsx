'use client';

import { useState } from 'react';
import { BarChart3, DollarSign, Cpu, TrendingUp } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

export interface AnalyticsBusinessRow {
  crm_stage: string;
  category: string | null;
  opportunity_level: string | null;
  created_at: string;
}

export interface AnalyticsProposalRow {
  status: string;
  total_value: number | null;
  created_at: string;
}

export interface AnalyticsAiRow {
  cost_usd: number;
  total_tokens: number;
  created_at: string;
}

const STAGE_ORDER = [
  'new',
  'analyzed',
  'qualified',
  'contact_authorized',
  'in_conversation',
  'in_negotiation',
  'proposal_sent',
  'closed_won',
] as const;

const STAGE_LABELS: Record<string, string> = {
  new: 'Novo',
  analyzed: 'Analisado',
  qualified: 'Qualificado',
  contact_authorized: 'Autorizado',
  in_conversation: 'Em conversa',
  in_negotiation: 'Negociação',
  proposal_sent: 'Proposta enviada',
  closed_won: 'Ganho',
};

function formatBrl(value: number): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(value);
}

export function AnalyticsClient({
  businesses,
  proposals,
  aiInteractions,
}: {
  businesses: AnalyticsBusinessRow[];
  proposals: AnalyticsProposalRow[];
  aiInteractions: AnalyticsAiRow[];
}) {
  const [period, setPeriod] = useState<'7' | '30' | '90' | 'all'>('30');
  const [nowMs] = useState(() => Date.now());

  const cutoffMs =
    period === 'all' ? 0 : nowMs - Number(period) * 86_400_000;

  const filteredBiz = businesses.filter(
    (b) => new Date(b.created_at).getTime() >= cutoffMs
  );
  const filteredProp = proposals.filter(
    (p) => new Date(p.created_at).getTime() >= cutoffMs
  );
  const filteredAi = aiInteractions.filter(
    (a) => new Date(a.created_at).getTime() >= cutoffMs
  );

  const stageCounts = STAGE_ORDER.map((stage) => ({
    stage,
    label: STAGE_LABELS[stage] ?? stage,
    count: filteredBiz.filter((b) => b.crm_stage === stage).length,
  }));
  const maxStageCount = Math.max(1, ...stageCounts.map((s) => s.count));

  const potentialRevenue = filteredProp
    .filter((p) =>
      ['draft', 'pending_approval', 'approved', 'sent', 'viewed'].includes(p.status)
    )
    .reduce((sum, p) => sum + Number(p.total_value ?? 0), 0);

  const realizedRevenue = filteredProp
    .filter((p) => p.status === 'accepted')
    .reduce((sum, p) => sum + Number(p.total_value ?? 0), 0);

  const totalAiCost = filteredAi.reduce((sum, a) => sum + Number(a.cost_usd ?? 0), 0);
  const totalTokens = filteredAi.reduce(
    (sum, a) => sum + Number(a.total_tokens ?? 0),
    0
  );

  const qualifiedCount = filteredBiz.filter(
    (b) => !['new', 'analyzed', 'no_interest'].includes(b.crm_stage)
  ).length;
  const conversionRate =
    filteredBiz.length > 0
      ? Math.round((qualifiedCount / filteredBiz.length) * 100)
      : 0;

  const segmentMap = new Map<string, number>();
  for (const b of filteredBiz) {
    const seg = b.category?.trim() || 'Sem categoria';
    segmentMap.set(seg, (segmentMap.get(seg) ?? 0) + 1);
  }
  const topSegments = Array.from(segmentMap.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-[var(--color-text)]">
            Indicadores Comerciais
          </h1>
          <p className="text-sm text-muted-foreground">
            Evolução do funil, faturamento, conversão e custo de IA por período.
          </p>
        </div>

        <div className="w-44">
          <Select
            value={period}
            onValueChange={(v) => setPeriod((v as '7' | '30' | '90' | 'all') ?? '30')}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="7">Últimos 7 dias</SelectItem>
              <SelectItem value="30">Últimos 30 dias</SelectItem>
              <SelectItem value="90">Últimos 90 dias</SelectItem>
              <SelectItem value="all">Todo o período</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* KPI cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground flex items-center justify-between">
              Taxa de Qualificação <TrendingUp className="size-4" />
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{conversionRate}%</p>
            <p className="text-xs text-muted-foreground">
              {qualifiedCount} de {filteredBiz.length} empresas
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground flex items-center justify-between">
              Faturamento Potencial <BarChart3 className="size-4" />
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{formatBrl(potentialRevenue)}</p>
            <p className="text-xs text-muted-foreground">Propostas em aberto</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground flex items-center justify-between">
              Faturamento Realizado <DollarSign className="size-4" />
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{formatBrl(realizedRevenue)}</p>
            <p className="text-xs text-muted-foreground">Propostas aceitas</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground flex items-center justify-between">
              Custo de IA <Cpu className="size-4" />
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">${totalAiCost.toFixed(4)}</p>
            <p className="text-xs text-muted-foreground">
              {totalTokens.toLocaleString('pt-BR')} tokens
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Funnel + Top segments */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Funil de Leads por Estágio</CardTitle>
            <CardDescription>Distribuição atual no período selecionado</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {stageCounts.map((s) => {
              const pct = Math.round((s.count / maxStageCount) * 100);
              return (
                <div key={s.stage} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium">{s.label}</span>
                    <span className="text-muted-foreground">{s.count}</span>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-muted overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[var(--color-primary)] transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Top 5 Segmentos</CardTitle>
            <CardDescription>Categorias com maior volume de leads</CardDescription>
          </CardHeader>
          <CardContent>
            {topSegments.length === 0 ? (
              <p className="py-10 text-center text-sm text-muted-foreground">
                Nenhum dado no período selecionado.
              </p>
            ) : (
              <div className="divide-y divide-[var(--color-border)] text-sm">
                {topSegments.map(([segment, count]) => (
                  <div
                    key={segment}
                    className="flex items-center justify-between py-2.5"
                  >
                    <span className="truncate font-medium">{segment}</span>
                    <Badge variant="secondary">{count}</Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
