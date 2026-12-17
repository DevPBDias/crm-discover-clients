'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  Search,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Eye,
  AlertTriangle,
  Plus,
  Building2,
  Download,
} from 'lucide-react';
import type { Business } from '@/types';
import type { CrmStage } from '@/types/database';
import { bulkUpdateBusinessStage } from '@/modules/crm/actions';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

interface LeadsTableClientProps {
  businesses: Business[];
  totalCount: number;
  page: number;
  pageSize: number;
  reviewCount: number;
  initialFilters: {
    q: string;
    city: string;
    state: string;
    category: string;
    stage: string;
    opportunity: string;
    minScore: string;
    maxScore: string;
    sortBy: string;
    sortOrder: 'asc' | 'desc';
  };
}

const CRM_STAGE_LABELS: Record<string, string> = {
  new: 'Novo',
  analyzed: 'Analisado',
  qualified: 'Qualificado',
  contact_authorized: 'Autorizado',
  in_conversation: 'Em conversa',
  in_negotiation: 'Negociação',
  proposal_sent: 'Proposta enviada',
  closed_won: 'Ganho',
  closed_lost: 'Perdido',
  no_interest: 'Sem interesse',
};

const OPPORTUNITY_LABELS: Record<string, { label: string; variant: 'default' | 'secondary' | 'outline' }> = {
  high: { label: 'Alta', variant: 'default' },
  medium: { label: 'Média', variant: 'secondary' },
  low: { label: 'Baixa', variant: 'outline' },
};

export function LeadsTableClient({
  businesses,
  totalCount,
  page,
  pageSize,
  reviewCount,
  initialFilters,
}: LeadsTableClientProps) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [q, setQ] = useState(initialFilters.q);
  const [city, setCity] = useState(initialFilters.city);
  const [state, setState] = useState(initialFilters.state);
  const [category, setCategory] = useState(initialFilters.category);
  const [minScore, setMinScore] = useState(initialFilters.minScore);
  const [maxScore, setMaxScore] = useState(initialFilters.maxScore);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkStage, setBulkStage] = useState<CrmStage>('qualified');

  function handleExportCsv() {
    const headers = ['Nome', 'Categoria', 'Cidade', 'Estado', 'Telefone', 'Site', 'Score', 'Estágio'];
    const rows = businesses.map((b) => [
      b.name,
      b.category ?? '',
      b.city ?? '',
      b.state ?? '',
      b.phone ?? '',
      b.website ?? '',
      b.opportunity_score ?? '',
      b.crm_stage,
    ]);
    const csv = [headers, ...rows]
      .map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `leads-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleBulkStage() {
    if (selectedIds.size === 0) return;
    await bulkUpdateBusinessStage(Array.from(selectedIds), bulkStage);
    setSelectedIds(new Set());
  }

  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));

  function updateParams(updates: Record<string, string | null>) {
    const params = new URLSearchParams(searchParams.toString());
    for (const [key, val] of Object.entries(updates)) {
      if (!val || val === 'all') {
        params.delete(key);
      } else {
        params.set(key, val);
      }
    }
    if (!('page' in updates)) {
      params.delete('page');
    }
    router.push(`/leads?${params.toString()}`);
  }

  function handleFilterSubmit(e: React.FormEvent) {
    e.preventDefault();
    updateParams({
      q: q.trim() || null,
      city: city.trim() || null,
      state: state.trim() || null,
      category: category.trim() || null,
      minScore: minScore.trim() || null,
      maxScore: maxScore.trim() || null,
    });
  }

  function handleSort(column: string) {
    const nextOrder =
      initialFilters.sortBy === column && initialFilters.sortOrder === 'asc'
        ? 'desc'
        : 'asc';
    updateParams({ sortBy: column, sortOrder: nextOrder });
  }

  return (
    <div className="space-y-4">
      {reviewCount > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <div className="flex items-center gap-2">
            <AlertTriangle className="size-4 shrink-0 text-amber-600" />
            <span>
              <strong>{reviewCount}</strong>{' '}
              {reviewCount === 1
                ? 'empresa suspeita de duplicidade aguarda revisão.'
                : 'empresas suspeitas de duplicidade aguardam revisão.'}
            </span>
          </div>
          <Button variant="outline" size="sm" render={<Link href="/leads/duplicates" />}>
            Revisar duplicatas
          </Button>
        </div>
      )}

      {/* Filters */}
      <form
        onSubmit={handleFilterSubmit}
        className="grid grid-cols-1 gap-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 md:grid-cols-6"
      >
        <div className="relative md:col-span-2">
          <Search className="absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Buscar por nome..."
            className="pl-8"
          />
        </div>
        <Input
          value={city}
          onChange={(e) => setCity(e.target.value)}
          placeholder="Cidade"
        />
        <Input
          value={state}
          onChange={(e) => setState(e.target.value)}
          placeholder="UF"
        />
        <Input
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          placeholder="Categoria"
        />
        <Button type="submit" variant="secondary">
          Filtrar
        </Button>

        <div className="md:col-span-2">
          <Select
            value={initialFilters.stage}
            onValueChange={(val) => updateParams({ stage: val ?? 'all' })}
          >
            <SelectTrigger>
              <SelectValue placeholder="Estágio CRM" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos os estágios</SelectItem>
              {Object.entries(CRM_STAGE_LABELS).map(([key, label]) => (
                <SelectItem key={key} value={key}>
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="md:col-span-2">
          <Select
            value={initialFilters.opportunity}
            onValueChange={(val) => updateParams({ opportunity: val ?? 'all' })}
          >
            <SelectTrigger>
              <SelectValue placeholder="Oportunidade" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todas as oportunidades</SelectItem>
              <SelectItem value="high">Alta</SelectItem>
              <SelectItem value="medium">Média</SelectItem>
              <SelectItem value="low">Baixa</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <Input
          type="number"
          min={0}
          max={100}
          value={minScore}
          onChange={(e) => setMinScore(e.target.value)}
          placeholder="Score mín."
        />
        <Input
          type="number"
          min={0}
          max={100}
          value={maxScore}
          onChange={(e) => setMaxScore(e.target.value)}
          placeholder="Score máx."
        />
      </form>

      {/* Table */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          {selectedIds.size > 0 && (
            <>
              <span className="text-xs text-muted-foreground">
                {selectedIds.size} selecionada(s):
              </span>
              <Select
                value={bulkStage}
                onValueChange={(v) => setBulkStage((v as CrmStage) ?? 'qualified')}
              >
                <SelectTrigger className="w-44 h-8 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(CRM_STAGE_LABELS).map(([k, label]) => (
                    <SelectItem key={k} value={k}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button type="button" size="sm" variant="secondary" onClick={handleBulkStage}>
                Mover estágio
              </Button>
            </>
          )}
        </div>
        {businesses.length > 0 && (
          <Button type="button" size="sm" variant="outline" onClick={handleExportCsv}>
            <Download className="size-3.5" />
            Exportar CSV
          </Button>
        )}
      </div>

      {businesses.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-4 rounded-xl border border-dashed border-[var(--color-border)] py-20 text-center">
          <Building2 className="size-12 text-muted-foreground/40" />
          <div>
            <h2 className="text-base font-medium">Nenhuma empresa encontrada</h2>
            <p className="text-sm text-muted-foreground">
              Prospecione pelo Google Places ou cadastre manualmente.
            </p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" render={<Link href="/prospecting" />}>
              Ir para Prospecção
            </Button>
            <Button render={<Link href="/leads/new" />}>
              <Plus className="size-4" />
              Cadastrar empresa
            </Button>
          </div>
        </div>
      ) : (
        <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-8">
                  <input
                    type="checkbox"
                    aria-label="Selecionar todos"
                    checked={businesses.length > 0 && selectedIds.size === businesses.length}
                    onChange={(e) => {
                      if (e.target.checked) {
                        setSelectedIds(new Set(businesses.map((b) => b.id)));
                      } else {
                        setSelectedIds(new Set());
                      }
                    }}
                  />
                </TableHead>
                <TableHead>
                  <button
                    type="button"
                    onClick={() => handleSort('name')}
                    className="inline-flex items-center gap-1 font-medium hover:text-[var(--color-text)]"
                  >
                    Nome <ArrowUpDown className="size-3.5" />
                  </button>
                </TableHead>
                <TableHead>
                  <button
                    type="button"
                    onClick={() => handleSort('category')}
                    className="inline-flex items-center gap-1 font-medium hover:text-[var(--color-text)]"
                  >
                    Categoria <ArrowUpDown className="size-3.5" />
                  </button>
                </TableHead>
                <TableHead>
                  <button
                    type="button"
                    onClick={() => handleSort('city')}
                    className="inline-flex items-center gap-1 font-medium hover:text-[var(--color-text)]"
                  >
                    Cidade <ArrowUpDown className="size-3.5" />
                  </button>
                </TableHead>
                <TableHead>Site</TableHead>
                <TableHead>
                  <button
                    type="button"
                    onClick={() => handleSort('opportunity_score')}
                    className="inline-flex items-center gap-1 font-medium hover:text-[var(--color-text)]"
                  >
                    Oportunidade <ArrowUpDown className="size-3.5" />
                  </button>
                </TableHead>
                <TableHead>
                  <button
                    type="button"
                    onClick={() => handleSort('crm_stage')}
                    className="inline-flex items-center gap-1 font-medium hover:text-[var(--color-text)]"
                  >
                    Estágio <ArrowUpDown className="size-3.5" />
                  </button>
                </TableHead>
                <TableHead>
                  <button
                    type="button"
                    onClick={() => handleSort('created_at')}
                    className="inline-flex items-center gap-1 font-medium hover:text-[var(--color-text)]"
                  >
                    Data <ArrowUpDown className="size-3.5" />
                  </button>
                </TableHead>
                <TableHead className="text-right">Ações</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {businesses.map((b) => {
                const opp = b.opportunity_level
                  ? OPPORTUNITY_LABELS[b.opportunity_level]
                  : null;
                return (
                  <TableRow key={b.id}>
                    <TableCell>
                      <input
                        type="checkbox"
                        aria-label={`Selecionar ${b.name}`}
                        checked={selectedIds.has(b.id)}
                        onChange={() => {
                          setSelectedIds((prev) => {
                            const next = new Set(prev);
                            if (next.has(b.id)) next.delete(b.id);
                            else next.add(b.id);
                            return next;
                          });
                        }}
                      />
                    </TableCell>
                    <TableCell className="font-medium max-w-48 truncate">
                      {b.name}
                    </TableCell>
                    <TableCell className="text-muted-foreground max-w-36 truncate">
                      {b.category ?? '—'}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {b.city ? `${b.city}${b.state ? `, ${b.state}` : ''}` : '—'}
                    </TableCell>
                    <TableCell>
                      {b.website_domain ? (
                        <a
                          href={b.website ?? `https://${b.website_domain}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-xs text-[var(--color-primary)] hover:underline"
                        >
                          {b.website_domain}
                          <ExternalLink className="size-3" />
                        </a>
                      ) : (
                        <span className="text-muted-foreground text-xs">—</span>
                      )}
                    </TableCell>
                    <TableCell>
                      {opp ? (
                        <Badge variant={opp.variant}>{opp.label}</Badge>
                      ) : (
                        <span className="text-xs text-muted-foreground">Não analisado</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline">
                        {CRM_STAGE_LABELS[b.crm_stage] ?? b.crm_stage}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {new Date(b.created_at).toLocaleDateString('pt-BR')}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        variant="ghost"
                        size="sm"
                        render={<Link href={`/leads/${b.id}`} />}
                      >
                        <Eye className="size-3.5" />
                        Ver detalhes
                      </Button>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>

          {/* Pagination */}
          <div className="flex items-center justify-between border-t border-[var(--color-border)] px-4 py-3 text-xs text-muted-foreground">
            <span>
              Mostrando {(page - 1) * pageSize + 1}–
              {Math.min(page * pageSize, totalCount)} de {totalCount} empresas
            </span>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={page <= 1}
                onClick={() => updateParams({ page: String(page - 1) })}
              >
                <ChevronLeft className="size-4" />
                Anterior
              </Button>
              <span>
                Página {page} de {totalPages}
              </span>
              <Button
                variant="outline"
                size="sm"
                disabled={page >= totalPages}
                onClick={() => updateParams({ page: String(page + 1) })}
              >
                Próxima
                <ChevronRight className="size-4" />
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
