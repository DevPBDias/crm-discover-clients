'use client';

import Link from 'next/link';
import { Pencil, PowerOff } from 'lucide-react';
import type { Service } from '@/types';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { deleteService } from '@/modules/services/actions';

const PRICE_TYPE_LABELS: Record<Service['price_type'], string> = {
  fixed: 'Fixo',
  range: 'Faixa',
  custom: 'Personalizado',
};

function formatCurrency(value: number): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(value);
}

export function ServiceCard({ service }: { service: Service }) {
  async function handleDisable() {
    await deleteService(service.id);
  }

  return (
    <Card className="flex flex-col">
      <CardHeader>
        <div className="flex items-start justify-between gap-2">
          <CardTitle className="text-sm font-semibold text-[var(--color-text)] line-clamp-2">
            {service.name}
          </CardTitle>
          <Badge variant={service.is_active ? 'default' : 'secondary'} className="shrink-0">
            {service.is_active ? 'Ativo' : 'Inativo'}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="flex flex-col flex-1 gap-2">
        {service.description && (
          <p className="text-sm text-[var(--color-text-secondary)] line-clamp-2">
            {service.description}
          </p>
        )}
        <div className="flex flex-wrap gap-2 mt-auto">
          {service.category && (
            <Badge variant="outline">{service.category}</Badge>
          )}
          <Badge variant="outline">{PRICE_TYPE_LABELS[service.price_type]}</Badge>
        </div>
        {service.base_price != null && (
          <p className="text-base font-semibold text-[var(--color-text)]">
            {formatCurrency(service.base_price)}
          </p>
        )}
        <div className="flex items-center gap-2 mt-3 pt-3 border-t border-[var(--color-border)]">
          <Button
            variant="outline"
            size="sm"
            render={<Link href={`/services/${service.id}/edit`} />}
          >
            <Pencil className="size-3.5" />
            Editar
          </Button>
          {service.is_active && (
            <Button
              variant="ghost"
              size="sm"
              onClick={handleDisable}
              className="text-muted-foreground hover:text-destructive"
            >
              <PowerOff className="size-3.5" />
              Desativar
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
