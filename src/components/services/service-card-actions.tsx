'use client';

import { useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { deleteService } from '@/modules/services/actions';
import type { Service } from '@/types';

interface ServiceCardActionsProps {
  service: Service;
}

export function ServiceCardActions({ service }: ServiceCardActionsProps) {
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function handleDisable() {
    setError(null);
    startTransition(async () => {
      const result = await deleteService(service.id);
      if (result.error) setError(result.error);
    });
  }

  if (!service.is_active) return null;

  return (
    <div className="flex flex-col items-end gap-1">
      <Button
        variant="ghost"
        size="sm"
        onClick={handleDisable}
        disabled={isPending}
      >
        {isPending ? 'Desativando…' : 'Desativar'}
      </Button>
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  );
}
