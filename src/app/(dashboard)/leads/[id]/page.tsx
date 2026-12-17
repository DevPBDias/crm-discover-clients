import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { ArrowLeft, Globe, Mail, MapPin, Phone, ExternalLink } from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { PoweredByGoogle } from '@/components/prospecting/powered-by-google';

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

  const { data: business } = await supabase
    .from('businesses')
    .select('*')
    .eq('id', id)
    .eq('user_id', user.id)
    .single();

  if (!business) notFound();

  return (
    <div className="max-w-3xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="icon-sm"
            render={<Link href="/leads" aria-label="Voltar" />}
          >
            <ArrowLeft className="size-4" />
          </Button>
          <h1 className="text-xl font-semibold text-[var(--color-text)]">
            {business.name}
          </h1>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="outline">{business.crm_stage}</Badge>
          {business.opportunity_level && (
            <Badge>{business.opportunity_level}</Badge>
          )}
        </div>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between gap-2">
            <CardTitle>Informações da empresa</CardTitle>
            {business.data_source === 'google_places' && <PoweredByGoogle />}
          </div>
        </CardHeader>
        <CardContent className="space-y-4 text-sm">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <p className="text-xs text-muted-foreground">Categoria</p>
              <p className="font-medium">{business.category ?? '—'}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Origem</p>
              <p className="font-medium">{business.data_source ?? 'manual'}</p>
            </div>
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

          {business.notes && (
            <div className="border-t border-[var(--color-border)] pt-4">
              <p className="text-xs text-muted-foreground mb-1">Observações</p>
              <p className="whitespace-pre-wrap text-sm">{business.notes}</p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
