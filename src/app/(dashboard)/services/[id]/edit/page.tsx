'use client';

import { use } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { updateService } from '@/modules/services/actions';
import type { ServiceFormValues } from '@/lib/validations/services';
import { ServiceForm } from '@/components/services/service-form';
import { createClient } from '@/lib/supabase/client';
import { useEffect, useState } from 'react';
import type { Service } from '@/types';
import { Skeleton } from '@/components/ui/skeleton';

export default function EditServicePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const router = useRouter();
  const [service, setService] = useState<Service | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    async function loadService() {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        router.push('/login');
        return;
      }

      const { data } = await supabase
        .from('services')
        .select('*')
        .eq('id', id)
        .eq('user_id', user.id)
        .single();

      if (!data) {
        setNotFound(true);
      } else {
        setService(data);
      }
      setLoading(false);
    }

    loadService();
  }, [id, router]);

  async function handleSubmit(values: ServiceFormValues) {
    const { error } = await updateService(id, values);
    if (!error) {
      router.push(`/services/${id}`);
    }
  }

  if (loading) {
    return (
      <div className="max-w-2xl space-y-6">
        <Skeleton className="h-8 w-48" />
        <div className="space-y-4">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-10 w-full rounded-lg" />
          ))}
        </div>
      </div>
    );
  }

  if (notFound) {
    return (
      <div className="flex flex-col items-center justify-center gap-4 py-20">
        <p className="text-sm text-[var(--color-text-secondary)]">
          Serviço não encontrado.
        </p>
        <Link
          href="/services"
          className="text-sm text-[var(--color-primary)] hover:underline"
        >
          Voltar para serviços
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-2xl space-y-6">
      <div className="flex items-center gap-3">
        <Link
          href={`/services/${id}`}
          className="flex items-center gap-1.5 text-sm text-[var(--color-text-secondary)] hover:text-[var(--color-text)] transition-colors"
        >
          <ArrowLeft className="size-4" />
          Voltar
        </Link>
      </div>

      <div>
        <h1 className="text-2xl font-bold text-[var(--color-text)]">Editar serviço</h1>
        <p className="text-sm text-[var(--color-text-secondary)] mt-1">
          {service?.name}
        </p>
      </div>

      <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6">
        {service && (
          <ServiceForm
            defaultValues={{
              name: service.name,
              description: service.description ?? undefined,
              category: service.category ?? undefined,
              base_price: service.base_price ?? undefined,
              price_type: service.price_type,
              is_active: service.is_active,
            }}
            onSubmit={handleSubmit}
            submitLabel="Salvar alterações"
            showIsActive
          />
        )}
      </div>
    </div>
  );
}
