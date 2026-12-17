import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

function formatPrice(price: number | null): string {
  if (price === null) return '—';
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(price);
}

const PRICE_TYPE_LABELS: Record<string, string> = {
  fixed: 'Fixo',
  range: 'Faixa',
  custom: 'Personalizado',
};

export default async function ServiceDetailPage({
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

  const { data: service } = await supabase
    .from('services')
    .select('*')
    .eq('id', id)
    .eq('user_id', user.id)
    .single();

  if (!service) notFound();

  return (
    <div className="max-w-2xl space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="icon-sm"
            render={<Link href="/services" aria-label="Voltar" />}
          >
            <ArrowLeft className="size-4" />
          </Button>
          <h1 className="text-xl font-semibold text-[var(--color-text)]">{service.name}</h1>
        </div>
        <Button variant="outline" render={<Link href={`/services/${id}/edit`} />}>
          Editar
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Detalhes do serviço</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap gap-2">
            <Badge variant={service.is_active ? 'default' : 'outline'}>
              {service.is_active ? 'Ativo' : 'Inativo'}
            </Badge>
            {service.category && (
              <Badge variant="secondary">{service.category}</Badge>
            )}
          </div>

          {service.description && (
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Descrição
              </p>
              <p className="mt-1 text-sm">{service.description}</p>
            </div>
          )}

          <div className="grid grid-cols-2 gap-4">
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Preço base
              </p>
              <p className="mt-1 text-lg font-semibold">{formatPrice(service.base_price)}</p>
            </div>
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Tipo de preço
              </p>
              <p className="mt-1 text-sm">
                {PRICE_TYPE_LABELS[service.price_type] ?? service.price_type}
              </p>
            </div>
          </div>

          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Criado em
            </p>
            <p className="mt-1 text-sm">
              {new Date(service.created_at).toLocaleDateString('pt-BR', {
                day: 'numeric',
                month: 'long',
                year: 'numeric',
              })}
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
