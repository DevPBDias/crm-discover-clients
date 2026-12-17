import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import {
  ArrowLeft,
  Globe,
  Mail,
  MapPin,
  Phone,
  ExternalLink,
  CheckCircle2,
  XCircle,
  Sparkles,
  History,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { PoweredByGoogle } from '@/components/prospecting/powered-by-google';
import { OpportunityRadarChart } from '@/components/leads/opportunity-radar-chart';
import { LeadIntelligenceActions } from '@/components/leads/lead-intelligence-actions';
import { LeadCrmWidgets } from '@/components/leads/lead-crm-widgets';
import type { LeadQualificationOutput } from '@/modules/lead-intelligence/schemas';

export default async function LeadDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect('/login');

  const [bizRes, analysesRes, notesRes, activitiesRes, proposalsRes] =
    await Promise.all([
      supabase
        .from('businesses')
        .select('*')
        .eq('id', id)
        .eq('user_id', user.id)
        .single(),
      supabase
        .from('website_analyses')
        .select('*')
        .eq('business_id', id)
        .eq('user_id', user.id)
        .order('analyzed_at', { ascending: false })
        .limit(5),
      supabase
        .from('lead_notes')
        .select('*')
        .eq('business_id', id)
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(20),
      supabase
        .from('activities')
        .select('*')
        .eq('business_id', id)
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(20),
      supabase
        .from('sales_proposals')
        .select('*')
        .eq('business_id', id)
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(10),
    ]);

  const business = bizRes.data;
  if (!business) notFound();

  const analyses = analysesRes.data ?? [];
  const latest = analyses[0] ?? null;
  const aiOutput = (latest?.opportunities ?? null) as LeadQualificationOutput | null;
  const factors =
    (latest?.issues as { factors?: string[] } | null)?.factors ?? [];

  return (
    <div className="max-w-5xl space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="icon-sm"
            render={<Link href="/leads" aria-label="Voltar" />}
          >
            <ArrowLeft className="size-4" />
          </Button>
          <div>
            <h1 className="text-xl font-semibold text-[var(--color-text)]">
              {business.name}
            </h1>
            <p className="text-xs text-muted-foreground">
              {business.category ?? 'Sem categoria'} · Estágio: {business.crm_stage}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {business.opportunity_score !== null && (
            <Badge variant="default" className="text-sm px-3 py-1">
              Score: {business.opportunity_score}/100
            </Badge>
          )}
          <LeadIntelligenceActions
            businessId={business.id}
            hasWebsite={Boolean(business.website)}
          />
        </div>
      </div>

      {/* Business info */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between gap-2">
            <CardTitle>Informações da empresa</CardTitle>
            {business.data_source === 'google_places' && <PoweredByGoogle />}
          </div>
        </CardHeader>
        <CardContent className="space-y-4 text-sm">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="flex items-start gap-2">
              <Phone className="mt-0.5 size-4 text-muted-foreground" />
              <div>
                <p className="text-xs text-muted-foreground">Telefone</p>
                <p className="font-medium">{business.phone ?? '—'}</p>
              </div>
            </div>
            <div className="flex items-start gap-2">
              <Mail className="mt-0.5 size-4 text-muted-foreground" />
              <div>
                <p className="text-xs text-muted-foreground">E-mail</p>
                <p className="font-medium">{business.email ?? '—'}</p>
              </div>
            </div>
            <div className="flex items-start gap-2">
              <Globe className="mt-0.5 size-4 text-muted-foreground" />
              <div>
                <p className="text-xs text-muted-foreground">Website</p>
                {business.website ? (
                  <a
                    href={business.website}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-medium text-[var(--color-primary)] hover:underline"
                  >
                    {business.website_domain ?? business.website}
                    <ExternalLink className="size-3" />
                  </a>
                ) : (
                  <p className="font-medium">—</p>
                )}
              </div>
            </div>
            <div className="flex items-start gap-2">
              <MapPin className="mt-0.5 size-4 text-muted-foreground" />
              <div>
                <p className="text-xs text-muted-foreground">Localização</p>
                <p className="font-medium">
                  {business.full_address ??
                    (business.city
                      ? `${business.city}${business.state ? `, ${business.state}` : ''}`
                      : '—')}
                </p>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Website & AI Intelligence */}
      {!latest ? (
        <Card>
          <CardContent className="py-12 text-center space-y-2">
            <Sparkles className="size-8 mx-auto text-muted-foreground/50" />
            <p className="text-sm font-medium">Nenhuma análise realizada ainda</p>
            <p className="text-xs text-muted-foreground">
              Clique em &ldquo;Analisar Website&rdquo; ou &ldquo;Qualificar com IA&rdquo; acima para gerar o diagnóstico.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Technical / PageSpeed card */}
          <Card>
            <CardHeader>
              <CardTitle>Diagnóstico Técnico</CardTitle>
              <CardDescription>
                Status do site: {latest.website_status} · Analisado em{' '}
                {new Date(latest.analyzed_at).toLocaleDateString('pt-BR')}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4 text-sm">
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-lg border border-[var(--color-border)] p-3">
                  <p className="text-xs text-muted-foreground">Performance</p>
                  <p className="text-lg font-bold">
                    {latest.performance_score !== null ? `${latest.performance_score}/100` : '—'}
                  </p>
                </div>
                <div className="rounded-lg border border-[var(--color-border)] p-3">
                  <p className="text-xs text-muted-foreground">SEO</p>
                  <p className="text-lg font-bold">
                    {latest.seo_score !== null ? `${latest.seo_score}/100` : '—'}
                  </p>
                </div>
                <div className="rounded-lg border border-[var(--color-border)] p-3">
                  <p className="text-xs text-muted-foreground">Acessibilidade</p>
                  <p className="text-lg font-bold">
                    {latest.accessibility_score !== null ? `${latest.accessibility_score}/100` : '—'}
                  </p>
                </div>
                <div className="rounded-lg border border-[var(--color-border)] p-3">
                  <p className="text-xs text-muted-foreground">Boas Práticas</p>
                  <p className="text-lg font-bold">
                    {latest.best_practices_score !== null ? `${latest.best_practices_score}/100` : '—'}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs">
                {[
                  { label: 'HTTPS', ok: latest.is_https },
                  { label: 'Responsivo', ok: latest.is_responsive },
                  { label: 'Formulário de contato', ok: latest.has_contact_form },
                  { label: 'Link WhatsApp', ok: latest.has_whatsapp_link },
                ].map((item) => (
                  <div key={item.label} className="flex items-center gap-1.5">
                    {item.ok ? (
                      <CheckCircle2 className="size-3.5 text-green-600" />
                    ) : (
                      <XCircle className="size-3.5 text-muted-foreground" />
                    )}
                    <span>{item.label}</span>
                  </div>
                ))}
              </div>

              {factors.length > 0 && (
                <div className="border-t border-[var(--color-border)] pt-3">
                  <p className="text-xs font-medium text-muted-foreground mb-2">
                    Fatores do Score Determinístico
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {factors.map((f) => (
                      <Badge key={f} variant="outline" className="text-xs">
                        {f}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Radar & AI Reasoning */}
          <Card>
            <CardHeader>
              <CardTitle>Inteligência de Oportunidade (IA)</CardTitle>
              <CardDescription>
                {aiOutput
                  ? `Confiança: ${Math.round(aiOutput.confidence * 100)}% · Tom recomendado: ${aiOutput.recommendedApproach.tone}`
                  : 'Clique em "Qualificar com IA" para gerar análise completa.'}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {aiOutput?.scores ? (
                <>
                  <OpportunityRadarChart scores={aiOutput.scores} />
                  <div className="space-y-2 text-sm">
                    <p className="text-xs font-medium text-muted-foreground">
                      Raciocínio da IA
                    </p>
                    <p className="text-sm leading-relaxed">{aiOutput.reasoning}</p>
                  </div>
                  <div className="rounded-lg bg-muted/40 p-3 space-y-1 text-sm">
                    <p className="text-xs font-medium text-muted-foreground">
                      Abordagem recomendada
                    </p>
                    <p>{aiOutput.recommendedApproach.openingAngle}</p>
                  </div>
                </>
              ) : (
                <p className="py-10 text-center text-sm text-muted-foreground">
                  Qualificação por IA ainda não executada para este lead.
                </p>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* AI Opportunities list */}
      {aiOutput?.opportunities && aiOutput.opportunities.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Oportunidades Identificadas pela IA</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {aiOutput.opportunities.map((opp, idx) => (
              <div
                key={idx}
                className="rounded-lg border border-[var(--color-border)] p-4 space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium text-sm">{opp.title}</span>
                  <Badge variant={opp.impact === 'high' ? 'default' : 'secondary'}>
                    {opp.impact}
                  </Badge>
                </div>
                <p className="text-xs text-muted-foreground">{opp.description}</p>
                <p className="text-xs font-medium text-[var(--color-primary)]">
                  Serviço: {opp.serviceCategory}
                </p>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Analysis history */}
      {analyses.length > 1 && (
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <History className="size-4 text-muted-foreground" />
              <CardTitle className="text-base">Histórico de Análises</CardTitle>
            </div>
          </CardHeader>
          <CardContent className="divide-y divide-[var(--color-border)] text-sm">
            {analyses.map((a) => (
              <div key={a.id} className="flex items-center justify-between py-2">
                <span>
                  {new Date(a.analyzed_at).toLocaleString('pt-BR')} — {a.website_status}
                </span>
                <span className="text-xs text-muted-foreground">
                  Perf: {a.performance_score ?? '—'} · SEO: {a.seo_score ?? '—'}
                </span>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* CRM Widgets: Assistant, Notes, Activities, Proposals */}
      <LeadCrmWidgets
        businessId={business.id}
        initialNotes={notesRes.data ?? []}
        initialActivities={activitiesRes.data ?? []}
        proposals={proposalsRes.data ?? []}
      />
    </div>
  );
}
