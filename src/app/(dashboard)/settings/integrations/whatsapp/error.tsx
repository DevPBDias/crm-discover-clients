'use client';

import { Button } from '@/components/ui/button';

export default function WhatsAppSettingsError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-4 py-20 text-center">
      <p className="text-sm text-muted-foreground">
        Algo deu errado ao carregar as configurações do WhatsApp.
      </p>
      <Button variant="outline" onClick={reset}>
        Tentar novamente
      </Button>
    </div>
  );
}
