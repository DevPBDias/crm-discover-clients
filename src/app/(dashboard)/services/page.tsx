import Link from 'next/link';
import { Briefcase, Plus } from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import { redirect } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { ServiceCard } from '@/components/services/service-card';

export default async function ServicesPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect('/login');

  const { data: services } = await supabase
    .from('services')
    .select('*')
    .eq('user_id', user.id)
    .order('created_at', { ascending: false });

  const list = services ?? [];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold text-[var(--color-text)]">Serviços</h1>
        <Button render={<Link href="/services/new" />}>
          <Plus className="size-4" />
          Novo serviço
        </Button>
      </div>

      {list.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-4 py-20 text-center">
          <Briefcase className="size-16 text-muted-foreground/40" />
          <h2 className="text-lg font-medium">Nenhum serviço cadastrado</h2>
          <p className="max-w-sm text-sm text-muted-foreground">
            Crie seu catálogo de serviços para usar nas propostas
          </p>
          <Button render={<Link href="/services/new" />}>
            <Plus className="size-4" />
            Novo serviço
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {list.map((service) => (
            <ServiceCard key={service.id} service={service} />
          ))}
        </div>
      )}
    </div>
  );
}
