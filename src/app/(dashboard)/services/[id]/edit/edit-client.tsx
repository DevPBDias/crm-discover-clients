'use client';

import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ServiceForm } from '@/components/services/service-form';
import { updateService } from '@/modules/services/actions';
import type { Service } from '@/types';
import type { ServiceFormValues } from '@/lib/validations/services';

interface EditServiceClientProps {
  service: Service;
}

export function EditServiceClient({ service }: EditServiceClientProps) {
  const router = useRouter();

  async function handleSubmit(values: ServiceFormValues) {
    const result = await updateService(service.id, values);
    if (result.error) throw new Error(result.error);
    router.push(`/services/${service.id}`);
  }

  const defaultValues: Partial<ServiceFormValues> = {
    name: service.name,
    description: service.description ?? '',
    category: service.category ?? '',
    base_price: service.base_price ?? null,
    price_type: service.price_type,
    is_active: service.is_active,
  };

  return (
    <div className="max-w-2xl space-y-6">
      <div className="flex items-center gap-2">
        <Button
          variant="ghost"
          size="icon-sm"
          render={<Link href={`/services/${service.id}`} aria-label="Voltar" />}
        >
          <ArrowLeft className="size-4" />
        </Button>
        <h1 className="text-xl font-semibold text-[var(--color-text)]">
          Editar: {service.name}
        </h1>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Dados do serviço</CardTitle>
        </CardHeader>
        <CardContent>
          <ServiceForm
            defaultValues={defaultValues}
            onSubmit={handleSubmit}
            submitLabel="Salvar alterações"
            showIsActive
          />
        </CardContent>
      </Card>
    </div>
  );
}
