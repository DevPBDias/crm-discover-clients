'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, CheckCircle2, XCircle, Loader2, ShieldAlert } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';

export function WhatsAppSettingsClient({
  envStatus,
}: {
  envStatus: {
    phoneNumberId: boolean;
    accessToken: boolean;
    appSecret: boolean;
    verifyToken: boolean;
  };
}) {
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<string | null>(null);

  async function handleTestWebhook() {
    setTesting(true);
    setTestResult(null);
    try {
      const res = await fetch('/api/webhooks/whatsapp?hub.mode=subscribe&hub.challenge=ping&hub.verify_token=invalid');
      setTestResult(
        res.status === 403
          ? 'Endpoint ativo e respondendo corretamente (verificação de token funcionando).'
          : `Endpoint respondeu com status ${res.status}.`
      );
    } catch {
      setTestResult('Falha ao contatar /api/webhooks/whatsapp.');
    } finally {
      setTesting(false);
    }
  }

  const items = [
    { label: 'WHATSAPP_PHONE_NUMBER_ID', ok: envStatus.phoneNumberId },
    { label: 'WHATSAPP_ACCESS_TOKEN', ok: envStatus.accessToken },
    { label: 'WHATSAPP_APP_SECRET', ok: envStatus.appSecret },
    { label: 'WHATSAPP_WEBHOOK_VERIFY_TOKEN', ok: envStatus.verifyToken },
  ];

  const allConfigured = items.every((i) => i.ok);

  return (
    <div className="max-w-2xl space-y-6">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="icon-sm"
            render={<Link href="/settings" aria-label="Voltar" />}
          >
            <ArrowLeft className="size-4" />
          </Button>
          <h1 className="text-xl font-semibold text-[var(--color-text)]">
            Integração WhatsApp Business
          </h1>
        </div>
        <Badge variant={allConfigured ? 'default' : 'secondary'}>
          {allConfigured ? 'Configurado' : 'Pendente'}
        </Badge>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Variáveis de Ambiente & Webhook</CardTitle>
          <CardDescription>
            As credenciais da Meta são lidas exclusivamente no servidor via variáveis de ambiente.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="divide-y divide-[var(--color-border)] rounded-lg border border-[var(--color-border)] px-3">
            {items.map((item) => (
              <div key={item.label} className="flex items-center justify-between py-2.5 text-sm">
                <code className="text-xs">{item.label}</code>
                {item.ok ? (
                  <span className="flex items-center gap-1 text-xs text-green-600">
                    <CheckCircle2 className="size-3.5" />
                    Definida
                  </span>
                ) : (
                  <span className="flex items-center gap-1 text-xs text-muted-foreground">
                    <XCircle className="size-3.5" />
                    Não definida
                  </span>
                )}
              </div>
            ))}
          </div>

          <div className="rounded-lg bg-muted/40 p-3 text-xs space-y-1">
            <p className="font-medium">URL do Webhook para painel Meta:</p>
            <code>/api/webhooks/whatsapp</code>
          </div>

          {testResult && (
            <p className="rounded-md bg-muted px-3 py-2 text-xs">{testResult}</p>
          )}

          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" size="sm" disabled={testing} onClick={handleTestWebhook}>
              {testing ? (
                <>
                  <Loader2 className="size-3.5 animate-spin" />
                  Testando…
                </>
              ) : (
                'Testar webhook'
              )}
            </Button>
            <Button variant="outline" size="sm" render={<Link href="/settings/suppression" />}>
              <ShieldAlert className="size-3.5" />
              Lista de Supressão (Opt-out)
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
