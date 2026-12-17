'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { FileText, Sparkles, Loader2, Eye, CheckCircle2, Clock } from 'lucide-react';
import { generateProposalWithAI } from '@/modules/proposals/actions';
import type { Business, SalesProposal } from '@/types';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

export interface ProposalWithBusiness extends SalesProposal {
  business_name: string;
}

const STATUS_LABELS: Record<string, string> = {
  draft: 'Rascunho',
  pending_approval: 'Aguardando aprovação',
  approved: 'Aprovada',
  sent: 'Enviada',
  viewed: 'Visualizada',
  accepted: 'Aceita',
  rejected: 'Recusada',
  expired: 'Expirada',
};

function formatCurrency(val: number | null): string {
  if (val === null) return '—';
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(val);
}

export function ProposalsClient({
  initialProposals,
  businesses,
}: {
  initialProposals: ProposalWithBusiness[];
  businesses: Pick<Business, 'id' | 'name'>[];
}) {
  const router = useRouter();
  const [selectedBusinessId, setSelectedBusinessId] = useState<string>(
    businesses[0]?.id ?? ''
  );
  const [instructions, setInstructions] = useState('');
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleGenerate(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedBusinessId) {
      setError('Selecione uma empresa.');
      return;
    }

    setGenerating(true);
    setError(null);
    const res = await generateProposalWithAI({
      businessId: selectedBusinessId,
      customInstructions: instructions,
    });
    setGenerating(false);

    if (res.error) {
      setError(res.error);
      return;
    }

    if (res.proposal) {
      router.push(`/proposals/${res.proposal.id}`);
    }
  }

  return (
    <div className="space-y-6">
      {/* AI Generator */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Sparkles className="size-4 text-[var(--color-primary)]" />
            Gerar Proposta com IA
          </CardTitle>
          <CardDescription>
            Toda proposta gerada fica com status &ldquo;Aguardando aprovação&rdquo; até sua revisão explícita.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleGenerate} className="space-y-4">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <Label>Empresa</Label>
                <Select
                  value={selectedBusinessId}
                  onValueChange={(val) => setSelectedBusinessId(val ?? '')}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Selecione uma empresa" />
                  </SelectTrigger>
                  <SelectContent>
                    {businesses.map((b) => (
                      <SelectItem key={b.id} value={b.id}>
                        {b.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="instructions">Instruções adicionais (opcional)</Label>
                <Textarea
                  id="instructions"
                  rows={2}
                  value={instructions}
                  onChange={(e) => setInstructions(e.target.value)}
                  placeholder="Ex: Focar em redesign responsivo + SEO local"
                />
              </div>
            </div>

            {error && (
              <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
                {error}
              </p>
            )}

            <Button type="submit" disabled={generating || businesses.length === 0}>
              {generating ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  Gerando proposta…
                </>
              ) : (
                <>
                  <Sparkles className="size-4" />
                  Gerar proposta com IA
                </>
              )}
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Proposals list */}
      {initialProposals.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-[var(--color-border)] py-16 text-center">
          <FileText className="size-10 text-muted-foreground/40" />
          <p className="text-sm font-medium">Nenhuma proposta criada ainda</p>
          <p className="text-xs text-muted-foreground">
            Use o gerador acima para criar sua primeira proposta comercial.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {initialProposals.map((p) => (
            <Card key={p.id}>
              <CardHeader>
                <div className="flex items-start justify-between gap-2">
                  <div className="space-y-1 min-w-0">
                    <CardTitle className="text-base truncate">{p.title}</CardTitle>
                    <CardDescription>{p.business_name}</CardDescription>
                  </div>
                  <Badge variant={p.approved_by_user ? 'default' : 'secondary'}>
                    {STATUS_LABELS[p.status] ?? p.status}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Valor total</span>
                  <span className="font-semibold">{formatCurrency(p.total_value)}</span>
                </div>
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span className="flex items-center gap-1">
                    {p.approved_by_user ? (
                      <>
                        <CheckCircle2 className="size-3.5 text-green-600" />
                        Aprovada pelo usuário
                      </>
                    ) : (
                      <>
                        <Clock className="size-3.5 text-amber-600" />
                        Aprovação pendente
                      </>
                    )}
                  </span>
                  <span>
                    Criada em {new Date(p.created_at).toLocaleDateString('pt-BR')}
                  </span>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  className="w-full"
                  render={<Link href={`/proposals/${p.id}`} />}
                >
                  <Eye className="size-3.5" />
                  Revisar / Gerenciar
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
