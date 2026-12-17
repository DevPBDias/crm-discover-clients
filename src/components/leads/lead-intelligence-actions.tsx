'use client';

import { useState } from 'react';
import { Sparkles, Globe, Loader2 } from 'lucide-react';
import {
  analyzeBusinessAction,
  qualifyBusinessWithAIAction,
} from '@/modules/lead-intelligence/actions';
import { Button } from '@/components/ui/button';

export function LeadIntelligenceActions({
  businessId,
  hasWebsite,
}: {
  businessId: string;
  hasWebsite: boolean;
}) {
  const [analyzing, setAnalyzing] = useState(false);
  const [qualifying, setQualifying] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleAnalyze() {
    setAnalyzing(true);
    setError(null);
    const res = await analyzeBusinessAction(businessId);
    setAnalyzing(false);
    if (res.error) setError(res.error);
  }

  async function handleQualify() {
    setQualifying(true);
    setError(null);
    const res = await qualifyBusinessWithAIAction(businessId);
    setQualifying(false);
    if (res.error) setError(res.error);
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={analyzing || qualifying}
          onClick={handleAnalyze}
        >
          {analyzing ? (
            <>
              <Loader2 className="size-3.5 animate-spin" />
              Analisando…
            </>
          ) : (
            <>
              <Globe className="size-3.5" />
              {hasWebsite ? 'Analisar Website' : 'Calcular Score'}
            </>
          )}
        </Button>

        <Button
          type="button"
          size="sm"
          disabled={analyzing || qualifying}
          onClick={handleQualify}
        >
          {qualifying ? (
            <>
              <Loader2 className="size-3.5 animate-spin" />
              Qualificando…
            </>
          ) : (
            <>
              <Sparkles className="size-3.5" />
              Qualificar com IA
            </>
          )}
        </Button>
      </div>

      {error && (
        <p className="rounded-md bg-destructive/10 px-3 py-2 text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
