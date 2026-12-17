'use client';

import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ServiceForm } from '@/components/services/service-form';
import { createService } from '@/modules/services/actions';
import type { ServiceFormValues } from '@/lib/validations/services';

export default function NewServicePage() {
  const router = useRouter();

  async function handleSubmit(values: ServiceFormValues) {
    const result = await createService(values);
    if (result.error) throw new Error(result.error);
    router.push('/services');
  }

  return (
    <div className="max-w-2xl space-y-6">
      <div className="flex items-center gap-2">
        <Button
          variant="ghost"
          size="icon-sm"
          render={<Link href="/services" aria-label="Voltar" />}
        >
          <ArrowLeft className="size-4" />
        </Button>
        <h1 className="text-xl font-semibold text-[var(--color-text)]">Novo serviço</h1>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Dados do serviço</CardTitle>
        </CardHeader>
        <CardContent>
          <ServiceForm onSubmit={handleSubmit} submitLabel="Criar serviço" />
        </CardContent>
      </Card>
    </div>
  );
}
