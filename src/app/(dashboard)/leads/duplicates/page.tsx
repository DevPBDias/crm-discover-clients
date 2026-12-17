import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import { getDuplicateReviews } from '@/modules/leads/actions';
import { Button } from '@/components/ui/button';
import { DuplicatesReviewClient } from '@/components/leads/duplicates-review-client';

export default async function DuplicatesPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect('/login');

  const { data: pairs } = await getDuplicateReviews();

  return (
    <div className="max-w-4xl space-y-6">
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
            Revisão de duplicatas
          </h1>
          <p className="text-sm text-muted-foreground">
            Compare empresas com nomes semelhantes e decida como proceder.
          </p>
        </div>
      </div>

      <DuplicatesReviewClient initialPairs={pairs} />
    </div>
  );
}
