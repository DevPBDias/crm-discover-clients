'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  Search,
  Loader2,
  MapPin,
  Phone,
  Globe,
  CheckCircle2,
  Clock,
  RotateCcw,
  Download,
} from 'lucide-react';
import {
  prospectingSearchSchema,
  type ProspectingSearchValues,
} from '@/lib/validations/prospecting';
import {
  runLiveProspectingSearch,
  enqueueProspectingJob,
  importPlacesToLeads,
  type ImportSummary,
} from '@/modules/prospecting/actions';
import type { PlaceResult } from '@/services/google-places/types';
import type { SearchJob, SearchStatus } from '@/types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { PoweredByGoogle } from './powered-by-google';

interface ProspectingClientProps {
  initialHistory: SearchJob[];
}

const STATUS_BADGE: Record<SearchStatus, { label: string; variant: 'default' | 'secondary' | 'destructive' | 'outline' }> = {
  pending: { label: 'Na fila', variant: 'secondary' },
  running: { label: 'Executando', variant: 'default' },
  completed: { label: 'Concluída', variant: 'outline' },
  failed: { label: 'Falhou', variant: 'destructive' },
  cancelled: { label: 'Cancelada', variant: 'secondary' },
};

export function ProspectingClient({ initialHistory }: ProspectingClientProps) {
  const [history, setHistory] = useState<SearchJob[]>(initialHistory);
  const [places, setPlaces] = useState<PlaceResult[]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [searchError, setSearchError] = useState<string | null>(null);
  const [enqueueSuccess, setEnqueueSuccess] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);
  const [importSummary, setImportSummary] = useState<ImportSummary | null>(null);
  const [lastContext, setLastContext] = useState<{
    city: string;
    state?: string;
    country: string;
    segment: string;
  } | null>(null);

  const {
    register,
    handleSubmit,
    getValues,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ProspectingSearchValues>({
    resolver: zodResolver(prospectingSearchSchema),
    defaultValues: {
      country: 'BR',
      state: '',
      city: '',
      segment: '',
      keyword: '',
      radius_km: 10,
      source: 'google_places',
      max_results: 20,
    },
  });

  async function onLiveSearch(values: ProspectingSearchValues) {
    setSearchError(null);
    setEnqueueSuccess(null);
    setImportSummary(null);

    const res = await runLiveProspectingSearch(values);

    if (res.job) {
      setHistory((prev) => [res.job!, ...prev.filter((j) => j.id !== res.job!.id)]);
    }

    if (res.error) {
      setSearchError(res.error);
      setPlaces([]);
      setSelectedIds(new Set());
      return;
    }

    setPlaces(res.places);
    setSelectedIds(new Set(res.places.map((p) => p.id)));
    setLastContext({
      city: values.city,
      state: values.state,
      country: values.country,
      segment: values.segment,
    });
  }

  async function handleEnqueue() {
    setSearchError(null);
    setEnqueueSuccess(null);
    const values = getValues();
    const res = await enqueueProspectingJob(values);

    if (res.error) {
      setSearchError(res.error);
      return;
    }

    if (res.job) {
      setHistory((prev) => [res.job!, ...prev]);
      setEnqueueSuccess('Pesquisa adicionada à fila de processamento em background.');
    }
  }

  function toggleSelect(id: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleSelectAll() {
    if (selectedIds.size === places.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(places.map((p) => p.id)));
    }
  }

  async function handleImportSelected() {
    if (!lastContext || selectedIds.size === 0) return;
    setImporting(true);
    setSearchError(null);

    const selectedPlaces = places.filter((p) => selectedIds.has(p.id));
    const res = await importPlacesToLeads(selectedPlaces, lastContext);

    setImporting(false);
    if (res.error) {
      setSearchError(res.error);
      return;
    }

    setImportSummary(res.summary);
  }

  function handleRepeatSearch(job: SearchJob) {
    const values: ProspectingSearchValues = {
      country: job.country || 'BR',
      state: job.state ?? '',
      city: job.city,
      segment: job.segment,
      keyword: job.keyword ?? '',
      radius_km: job.radius_km ?? 10,
      source: 'google_places',
      max_results: Math.min(job.max_results || 20, 20),
    };
    reset(values);
    void onLiveSearch(values);
  }

  return (
    <div className="space-y-6">
      {/* Search form */}
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle>Nova pesquisa de prospecção</CardTitle>
              <CardDescription>
                Busque empresas por segmento e localização via Google Places.
              </CardDescription>
            </div>
            <PoweredByGoogle />
          </div>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit(onLiveSearch)} noValidate className="space-y-4">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="segment">
                  Segmento <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="segment"
                  placeholder="Ex: Clínicas odontológicas"
                  aria-invalid={!!errors.segment}
                  {...register('segment')}
                />
                {errors.segment && (
                  <p className="text-xs text-destructive">{errors.segment.message}</p>
                )}
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="city">
                  Cidade <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="city"
                  placeholder="Ex: Palmas"
                  aria-invalid={!!errors.city}
                  {...register('city')}
                />
                {errors.city && (
                  <p className="text-xs text-destructive">{errors.city.message}</p>
                )}
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="state">Estado (UF)</Label>
                <Input id="state" placeholder="Ex: TO" {...register('state')} />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
              <div className="flex flex-col gap-1.5 md:col-span-2">
                <Label htmlFor="keyword">Palavra-chave (opcional)</Label>
                <Input
                  id="keyword"
                  placeholder="Ex: implantes, estética"
                  {...register('keyword')}
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="radius_km">Raio (km)</Label>
                <Input
                  id="radius_km"
                  type="number"
                  min={1}
                  max={50}
                  {...register('radius_km', { valueAsNumber: true })}
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="max_results">Máx. resultados (1–20)</Label>
                <Input
                  id="max_results"
                  type="number"
                  min={1}
                  max={20}
                  {...register('max_results', { valueAsNumber: true })}
                />
              </div>
            </div>

            {searchError && (
              <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
                {searchError}
              </p>
            )}

            {enqueueSuccess && (
              <p className="rounded-md bg-green-50 px-3 py-2 text-sm text-green-700">
                {enqueueSuccess}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-3">
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? (
                  <>
                    <Loader2 className="size-4 animate-spin" />
                    Buscando…
                  </>
                ) : (
                  <>
                    <Search className="size-4" />
                    Buscar agora
                  </>
                )}
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={isSubmitting}
                onClick={handleEnqueue}
              >
                <Clock className="size-4" />
                Agendar em background
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Live results */}
      {places.length > 0 && (
        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <CardTitle>Resultados encontrados ({places.length})</CardTitle>
                <CardDescription>
                  Selecione as empresas que deseja importar para seus Leads.
                </CardDescription>
              </div>
              <div className="flex items-center gap-2">
                <Button type="button" variant="outline" size="sm" onClick={toggleSelectAll}>
                  {selectedIds.size === places.length ? 'Desmarcar todas' : 'Selecionar todas'}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  disabled={importing || selectedIds.size === 0}
                  onClick={handleImportSelected}
                >
                  {importing ? (
                    <>
                      <Loader2 className="size-4 animate-spin" />
                      Importando…
                    </>
                  ) : (
                    <>
                      <Download className="size-4" />
                      Importar ({selectedIds.size})
                    </>
                  )}
                </Button>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            {importSummary && (
              <div className="flex items-center gap-2 rounded-lg bg-green-50 px-3 py-2 text-sm text-green-800">
                <CheckCircle2 className="size-4 shrink-0" />
                <span>
                  Importação concluída: <strong>{importSummary.imported}</strong> novas,{' '}
                  <strong>{importSummary.duplicates}</strong> duplicadas ignoradas,{' '}
                  <strong>{importSummary.reviewNeeded}</strong> para revisão manual.
                </span>
              </div>
            )}

            <div className="divide-y divide-[var(--color-border)] rounded-lg border border-[var(--color-border)]">
              {places.map((place) => {
                const checked = selectedIds.has(place.id);
                return (
                  <label
                    key={place.id}
                    className="flex cursor-pointer items-start gap-3 p-3 hover:bg-muted/40 transition-colors"
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleSelect(place.id)}
                      className="mt-1 size-4 accent-[var(--color-primary)]"
                    />
                    <div className="flex-1 min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-medium text-sm text-[var(--color-text)]">
                          {place.displayName?.text ?? 'Sem nome'}
                        </span>
                        {place.primaryType && (
                          <Badge variant="outline" className="text-xs">
                            {place.primaryType}
                          </Badge>
                        )}
                      </div>
                      {place.formattedAddress && (
                        <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                          <MapPin className="size-3.5 shrink-0" />
                          <span className="truncate">{place.formattedAddress}</span>
                        </p>
                      )}
                      <div className="flex flex-wrap gap-4 text-xs text-muted-foreground">
                        {place.nationalPhoneNumber && (
                          <span className="flex items-center gap-1">
                            <Phone className="size-3" />
                            {place.nationalPhoneNumber}
                          </span>
                        )}
                        {place.websiteUri && (
                          <span className="flex items-center gap-1 truncate max-w-xs">
                            <Globe className="size-3 shrink-0" />
                            {place.websiteUri}
                          </span>
                        )}
                      </div>
                    </div>
                  </label>
                );
              })}
            </div>

            <div className="flex justify-end pt-1">
              <PoweredByGoogle />
            </div>
          </CardContent>
        </Card>
      )}

      {/* Search history */}
      <Card>
        <CardHeader>
          <CardTitle>Histórico de pesquisas</CardTitle>
          <CardDescription>Suas últimas 20 pesquisas de prospecção.</CardDescription>
        </CardHeader>
        <CardContent>
          {history.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              Nenhuma pesquisa realizada ainda.
            </p>
          ) : (
            <div className="divide-y divide-[var(--color-border)]">
              {history.map((job) => {
                const badge = STATUS_BADGE[job.status] ?? {
                  label: job.status,
                  variant: 'secondary' as const,
                };
                return (
                  <div
                    key={job.id}
                    className="flex flex-wrap items-center justify-between gap-3 py-3"
                  >
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-medium text-[var(--color-text)]">
                          {job.segment}
                          {job.keyword ? ` (${job.keyword})` : ''}
                        </span>
                        <Badge variant={badge.variant}>{badge.label}</Badge>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {job.city}
                        {job.state ? `, ${job.state}` : ''} ·{' '}
                        {job.results_count !== null
                          ? `${job.results_count} resultados`
                          : 'Aguardando'}
                      </p>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={isSubmitting}
                      onClick={() => handleRepeatSearch(job)}
                    >
                      <RotateCcw className="size-3.5" />
                      Repetir
                    </Button>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
