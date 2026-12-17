'use client';

import { useState } from 'react';
import Link from 'next/link';
import { CheckCircle2, GitMerge, Split, Trash2, Loader2 } from 'lucide-react';
import { resolveDuplicate, type DuplicatePair } from '@/modules/leads/actions';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';

interface DuplicatesReviewClientProps {
  initialPairs: DuplicatePair[];
}

export function DuplicatesReviewClient({
  initialPairs,
}: DuplicatesReviewClientProps) {
  const [pairs, setPairs] = useState<DuplicatePair[]>(initialPairs);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleResolve(
    suspectId: string,
    action: 'confirm' | 'keep_separate' | 'merge'
  ) {
    setBusyId(suspectId);
    setError(null);
    const res = await resolveDuplicate(suspectId, action);
    setBusyId(null);

    if (res.error) {
      setError(res.error);
      return;
    }

    setPairs((prev) => prev.filter((p) => p.suspect.id !== suspectId));
  }

  if (pairs.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center gap-4 rounded-xl border border-dashed border-[var(--color-border)] py-20 text-center">
        <CheckCircle2 className="size-12 text-green-600/70" />
        <div>
          <h2 className="text-base font-medium">Nenhuma duplicata pendente</h2>
          <p className="text-sm text-muted-foreground">
            Todas as empresas suspeitas já foram revisadas.
          </p>
        </div>
        <Button variant="outline" render={<Link href="/leads" />}>
          Voltar para Leads
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {error && (
        <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {error}
        </p>
      )}

      {pairs.map(({ suspect, original }) => {
        const isBusy = busyId === suspect.id;
        return (
          <Card key={suspect.id}>
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <CardTitle className="text-base">Possível duplicata detectada</CardTitle>
                <Badge variant="secondary">Revisão manual</Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {/* Suspect */}
                <div className="rounded-lg border border-amber-300 bg-amber-50/40 p-4 space-y-1.5 text-sm">
                  <p className="text-xs font-semibold uppercase text-amber-800">
                    Novo registro suspeito
                  </p>
                  <p className="font-semibold">{suspect.name}</p>
                  <p className="text-muted-foreground">
                    {suspect.city ?? '—'}
                    {suspect.state ? `, ${suspect.state}` : ''}
                  </p>
                  <p className="text-muted-foreground">
                    Tel: {suspect.phone ?? '—'}
                  </p>
                  <p className="text-muted-foreground truncate">
                    Site: {suspect.website_domain ?? suspect.website ?? '—'}
                  </p>
                </div>

                {/* Original */}
                <div className="rounded-lg border border-[var(--color-border)] bg-muted/30 p-4 space-y-1.5 text-sm">
                  <p className="text-xs font-semibold uppercase text-muted-foreground">
                    Registro existente
                  </p>
                  {original ? (
                    <>
                      <p className="font-semibold">{original.name}</p>
                      <p className="text-muted-foreground">
                        {original.city ?? '—'}
                        {original.state ? `, ${original.state}` : ''}
                      </p>
                      <p className="text-muted-foreground">
                        Tel: {original.phone ?? '—'}
                      </p>
                      <p className="text-muted-foreground truncate">
                        Site: {original.website_domain ?? original.website ?? '—'}
                      </p>
                    </>
                  ) : (
                    <p className="text-muted-foreground">
                      Registro original não encontrado.
                    </p>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[var(--color-border)]">
                <Button
                  size="sm"
                  variant="outline"
                  disabled={isBusy}
                  onClick={() => handleResolve(suspect.id, 'merge')}
                >
                  {isBusy ? (
                    <Loader2 className="size-3.5 animate-spin" />
                  ) : (
                    <GitMerge className="size-3.5" />
                  )}
                  Mesclar dados no original
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={isBusy}
                  onClick={() => handleResolve(suspect.id, 'keep_separate')}
                >
                  <Split className="size-3.5" />
                  Manter separado
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  className="text-destructive hover:text-destructive"
                  disabled={isBusy}
                  onClick={() => handleResolve(suspect.id, 'confirm')}
                >
                  <Trash2 className="size-3.5" />
                  Confirmar duplicata (ocultar)
                </Button>
              </div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
