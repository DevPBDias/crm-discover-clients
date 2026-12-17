'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, ShieldAlert, Plus, Loader2 } from 'lucide-react';
import { addSuppressionEntry } from '@/modules/whatsapp/suppression-actions';
import type { SuppressionEntry } from '@/types';
import type { SuppressionIdentifierType } from '@/types/database';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

export function SuppressionClient({
  entries,
}: {
  entries: SuppressionEntry[];
}) {
  const [identifierType, setIdentifierType] =
    useState<SuppressionIdentifierType>('phone');
  const [identifierValue, setIdentifierValue] = useState('');
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    const res = await addSuppressionEntry({
      identifierType,
      identifierValue,
      reason,
    });
    setSaving(false);
    if (res.error) {
      setError(res.error);
      return;
    }
    setIdentifierValue('');
    setReason('');
  }

  return (
    <div className="max-w-3xl space-y-6">
      <div className="flex items-center gap-2">
        <Button
          variant="ghost"
          size="icon-sm"
          render={<Link href="/settings" aria-label="Voltar" />}
        >
          <ArrowLeft className="size-4" />
        </Button>
        <div>
          <h1 className="text-xl font-semibold text-[var(--color-text)]">
            Lista de Supressão (LGPD)
          </h1>
          <p className="text-xs text-muted-foreground">
            Contatos que solicitaram opt-out têm envios bloqueados permanentemente.
          </p>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Adicionar à lista de supressão</CardTitle>
          <CardDescription>
            Registros na lista de supressão não podem ser removidos sem processo formal.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleAdd} className="flex flex-wrap gap-2">
            <Select
              value={identifierType}
              onValueChange={(v) =>
                setIdentifierType((v as SuppressionIdentifierType) ?? 'phone')
              }
            >
              <SelectTrigger className="w-36">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="phone">Telefone</SelectItem>
                <SelectItem value="email">E-mail</SelectItem>
                <SelectItem value="whatsapp_id">WhatsApp ID</SelectItem>
              </SelectContent>
            </Select>
            <Input
              value={identifierValue}
              onChange={(e) => setIdentifierValue(e.target.value)}
              placeholder="(63) 99999-1234 ou email@..."
              className="flex-1 min-w-48"
            />
            <Input
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Motivo (opcional)"
              className="flex-1 min-w-40"
            />
            <Button type="submit" disabled={saving}>
              {saving ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Plus className="size-4" />
              )}
              Bloquear
            </Button>
          </form>
          {error && (
            <p className="mt-2 text-xs text-destructive">{error}</p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <ShieldAlert className="size-4 text-destructive" />
            Bloqueios registrados ({entries.length})
          </CardTitle>
        </CardHeader>
        <CardContent>
          {entries.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              Nenhum contato na lista de supressão.
            </p>
          ) : (
            <div className="divide-y divide-[var(--color-border)] text-sm">
              {entries.map((entry) => (
                <div
                  key={entry.id}
                  className="flex flex-wrap items-center justify-between gap-2 py-2.5"
                >
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <Badge variant="outline">{entry.identifier_type}</Badge>
                      <span className="font-medium">{entry.identifier_value}</span>
                    </div>
                    {entry.reason && (
                      <p className="text-xs text-muted-foreground">{entry.reason}</p>
                    )}
                  </div>
                  <span className="text-xs text-muted-foreground">
                    {new Date(entry.added_at).toLocaleDateString('pt-BR')}
                  </span>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
