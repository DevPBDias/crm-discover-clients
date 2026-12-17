'use client';

import { useState } from 'react';
import Link from 'next/link';
import { GripVertical, ExternalLink } from 'lucide-react';
import type { Business } from '@/types';
import type { CrmStage, OpportunityLevel } from '@/types/database';
import { updateBusinessStage } from '@/modules/crm/actions';
import { Badge } from '@/components/ui/badge';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

export interface KanbanBusiness extends Business {
  potential_value: number;
}

const KANBAN_STAGES: { id: CrmStage; label: string }[] = [
  { id: 'qualified', label: 'Qualificado' },
  { id: 'contact_authorized', label: 'Contato Autorizado' },
  { id: 'in_conversation', label: 'Em Conversa' },
  { id: 'in_negotiation', label: 'Em Negociação' },
  { id: 'proposal_sent', label: 'Proposta Enviada' },
  { id: 'closed_won', label: 'Ganho' },
  { id: 'closed_lost', label: 'Perdido' },
];

const OPP_VARIANT: Record<OpportunityLevel, 'default' | 'secondary' | 'outline'> = {
  high: 'default',
  medium: 'secondary',
  low: 'outline',
};

function formatCurrency(value: number): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    maximumFractionDigits: 0,
  }).format(value);
}

export function CrmKanbanClient({
  initialBusinesses,
}: {
  initialBusinesses: KanbanBusiness[];
}) {
  const [items, setItems] = useState<KanbanBusiness[]>(initialBusinesses);
  const [nowMs] = useState(() => Date.now());
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [minOpportunity, setMinOpportunity] = useState<string>('all');
  const [periodDays, setPeriodDays] = useState<string>('all');
  const [error, setError] = useState<string | null>(null);

  const filteredItems = items.filter((item) => {
    if (minOpportunity === 'high' && item.opportunity_level !== 'high') return false;
    if (
      minOpportunity === 'medium' &&
      item.opportunity_level !== 'high' &&
      item.opportunity_level !== 'medium'
    ) {
      return false;
    }

    if (periodDays !== 'all') {
      const days = Number(periodDays);
      const cutoff = nowMs - days * 86_400_000;
      if (new Date(item.updated_at).getTime() < cutoff) return false;
    }

    return true;
  });

  async function moveToStage(businessId: string, targetStage: CrmStage) {
    const previous = items;
    setError(null);
    setItems((prev) =>
      prev.map((b) => (b.id === businessId ? { ...b, crm_stage: targetStage } : b))
    );

    const res = await updateBusinessStage(businessId, targetStage);
    if (res.error) {
      setItems(previous);
      setError(res.error);
    }
  }

  return (
    <div className="space-y-4">
      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="w-48">
          <Select
            value={minOpportunity}
            onValueChange={(val) => setMinOpportunity(val ?? 'all')}
          >
            <SelectTrigger>
              <SelectValue placeholder="Oportunidade mínima" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todas as oportunidades</SelectItem>
              <SelectItem value="medium">Média ou Alta</SelectItem>
              <SelectItem value="high">Somente Alta</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="w-44">
          <Select
            value={periodDays}
            onValueChange={(val) => setPeriodDays(val ?? 'all')}
          >
            <SelectTrigger>
              <SelectValue placeholder="Período" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todo o período</SelectItem>
              <SelectItem value="7">Últimos 7 dias</SelectItem>
              <SelectItem value="30">Últimos 30 dias</SelectItem>
              <SelectItem value="90">Últimos 90 dias</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {error && (
        <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {error}
        </p>
      )}

      {/* Columns */}
      <div className="flex gap-4 overflow-x-auto pb-4">
        {KANBAN_STAGES.map((stage) => {
          const colItems = filteredItems.filter((b) => b.crm_stage === stage.id);
          const colTotal = colItems.reduce((sum, b) => sum + b.potential_value, 0);

          return (
            <div
              key={stage.id}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => {
                if (draggedId) {
                  void moveToStage(draggedId, stage.id);
                  setDraggedId(null);
                }
              }}
              className="flex w-72 shrink-0 flex-col rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-3"
            >
              <div className="mb-3 flex items-center justify-between gap-2 border-b border-[var(--color-border)] pb-2">
                <div>
                  <h2 className="text-sm font-semibold text-[var(--color-text)]">
                    {stage.label}
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    {formatCurrency(colTotal)}
                  </p>
                </div>
                <Badge variant="secondary">{colItems.length}</Badge>
              </div>

              <div className="flex flex-1 flex-col gap-2.5 min-h-32">
                {colItems.length === 0 ? (
                  <p className="py-8 text-center text-xs text-muted-foreground">
                    Arraste leads aqui
                  </p>
                ) : (
                  colItems.map((b) => (
                    <div
                      key={b.id}
                      draggable
                      onDragStart={() => setDraggedId(b.id)}
                      onDragEnd={() => setDraggedId(null)}
                      className="cursor-grab active:cursor-grabbing rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] p-3 space-y-2 hover:border-[var(--color-primary)]/50 transition-colors"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <GripVertical className="size-3.5 shrink-0 text-muted-foreground" />
                          <Link
                            href={`/leads/${b.id}`}
                            className="text-sm font-medium text-[var(--color-text)] truncate hover:underline"
                          >
                            {b.name}
                          </Link>
                        </div>
                        <Link
                          href={`/leads/${b.id}`}
                          aria-label="Abrir lead"
                          className="text-muted-foreground hover:text-[var(--color-text)]"
                        >
                          <ExternalLink className="size-3.5" />
                        </Link>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-1.5 text-xs">
                        {b.opportunity_level ? (
                          <Badge variant={OPP_VARIANT[b.opportunity_level]}>
                            {b.opportunity_level}
                          </Badge>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                        {b.opportunity_score !== null && (
                          <span className="font-medium text-muted-foreground">
                            Score: {b.opportunity_score}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                        <span>
                          Atualizado:{' '}
                          {new Date(b.updated_at).toLocaleDateString('pt-BR')}
                        </span>
                        {b.potential_value > 0 && (
                          <span className="font-medium text-[var(--color-text)]">
                            {formatCurrency(b.potential_value)}
                          </span>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
