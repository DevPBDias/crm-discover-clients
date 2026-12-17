'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  CheckCircle2,
  Send,
  Printer,
  Save,
  Loader2,
  Lock,
} from 'lucide-react';
import {
  updateProposal,
  approveProposal,
  markProposalSent,
  updateProposalStatus,
} from '@/modules/proposals/actions';
import type { SalesProposal } from '@/types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

export function ProposalDetailClient({
  proposal,
  businessName,
}: {
  proposal: SalesProposal;
  businessName: string;
}) {
  const [title, setTitle] = useState(proposal.title);
  const [totalValue, setTotalValue] = useState(
    proposal.total_value !== null ? String(proposal.total_value) : ''
  );
  const [validUntil, setValidUntil] = useState(proposal.valid_until ?? '');
  const [notes, setNotes] = useState(proposal.notes ?? '');
  const [saving, setSaving] = useState(false);
  const [actionBusy, setActionBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setMessage(null);
    const num = totalValue.trim() ? Number(totalValue) : null;
    const res = await updateProposal(proposal.id, {
      title,
      total_value: Number.isFinite(num) ? num : null,
      valid_until: validUntil || null,
      notes: notes || null,
    });
    setSaving(false);
    if (res.error) setError(res.error);
    else setMessage('Proposta salva.');
  }

  async function handleApprove() {
    setActionBusy(true);
    setError(null);
    const res = await approveProposal(proposal.id);
    setActionBusy(false);
    if (res.error) setError(res.error);
    else setMessage('Proposta aprovada! Envio liberado.');
  }

  async function handleSend() {
    setActionBusy(true);
    setError(null);
    const res = await markProposalSent(proposal.id);
    setActionBusy(false);
    if (res.error) setError(res.error);
    else setMessage('Proposta marcada como enviada.');
  }

  async function handleAccept() {
    setActionBusy(true);
    const res = await updateProposalStatus(proposal.id, 'accepted');
    setActionBusy(false);
    if (res.error) setError(res.error);
    else setMessage('Proposta marcada como aceita!');
  }

  return (
    <div className="max-w-4xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="icon-sm"
            render={<Link href="/proposals" aria-label="Voltar" />}
          >
            <ArrowLeft className="size-4" />
          </Button>
          <div>
            <h1 className="text-xl font-semibold text-[var(--color-text)]">
              {proposal.title}
            </h1>
            <p className="text-xs text-muted-foreground">
              Cliente: {businessName} · Status: {proposal.status}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Badge variant={proposal.approved_by_user ? 'default' : 'secondary'}>
            {proposal.approved_by_user ? 'Aprovada' : 'Aguardando aprovação'}
          </Badge>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => window.print()}
          >
            <Printer className="size-3.5" />
            Exportar PDF
          </Button>
        </div>
      </div>

      {!proposal.approved_by_user && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900 print:hidden">
          <div className="flex items-center gap-2">
            <Lock className="size-4 shrink-0 text-amber-600" />
            <span>
              <strong>Envio bloqueado:</strong> revise e clique em &ldquo;Aprovar
              proposta&rdquo; antes de enviar ao cliente.
            </span>
          </div>
          <Button size="sm" disabled={actionBusy} onClick={handleApprove}>
            <CheckCircle2 className="size-3.5" />
            Aprovar proposta
          </Button>
        </div>
      )}

      {message && (
        <p className="rounded-md bg-green-50 px-3 py-2 text-sm text-green-700 print:hidden">
          {message}
        </p>
      )}
      {error && (
        <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive print:hidden">
          {error}
        </p>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Editor da Proposta</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSave} className="space-y-4">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="title">Título</Label>
              <Input
                id="title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="total_value">Valor total (R$)</Label>
                <Input
                  id="total_value"
                  type="number"
                  step="0.01"
                  value={totalValue}
                  onChange={(e) => setTotalValue(e.target.value)}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="valid_until">Validade</Label>
                <Input
                  id="valid_until"
                  type="date"
                  value={validUntil}
                  onChange={(e) => setValidUntil(e.target.value)}
                />
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="notes">Conteúdo / Escopo</Label>
              <Textarea
                id="notes"
                rows={10}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-2 print:hidden">
              <Button type="submit" variant="outline" disabled={saving}>
                {saving ? (
                  <>
                    <Loader2 className="size-4 animate-spin" />
                    Salvando…
                  </>
                ) : (
                  <>
                    <Save className="size-4" />
                    Salvar alterações
                  </>
                )}
              </Button>

              <Button
                type="button"
                disabled={!proposal.approved_by_user || actionBusy}
                onClick={handleSend}
              >
                <Send className="size-4" />
                Marcar como enviada
              </Button>

              {proposal.status === 'sent' && (
                <Button
                  type="button"
                  variant="secondary"
                  disabled={actionBusy}
                  onClick={handleAccept}
                >
                  <CheckCircle2 className="size-4" />
                  Marcar como aceita
                </Button>
              )}
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
