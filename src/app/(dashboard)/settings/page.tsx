'use client';

import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Loader2, CheckCircle2, XCircle } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { updateProfile } from '@/modules/settings/actions';
import type { Profile } from '@/types';
import type { ConversationMode, IntegrationProvider } from '@/types/database';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

interface ProfileFormValues {
  full_name: string;
  company_name: string;
  city: string;
  state: string;
  phone: string;
}

interface IntegrationDisplay {
  provider: IntegrationProvider;
  label: string;
  isActive: boolean;
}

const INTEGRATION_PROVIDERS: { key: IntegrationProvider; label: string }[] = [
  { key: 'google_places', label: 'Google Places' },
  { key: 'whatsapp', label: 'WhatsApp Business' },
  { key: 'openai', label: 'OpenAI' },
  { key: 'anthropic', label: 'Anthropic' },
  { key: 'google_ai', label: 'Google Gemini' },
  { key: 'pagespeed', label: 'PageSpeed Insights' },
];

const WHATSAPP_MODE_LABELS: Record<ConversationMode, string> = {
  manual: 'Manual — você responde tudo',
  assisted: 'Assistido — IA sugere respostas',
  automatic: 'Automático — IA responde sozinha',
};

export default function SettingsPage() {
  const supabase = createClient();

  const [profile, setProfile] = useState<Profile | null>(null);
  const [integrationDisplays, setIntegrationDisplays] = useState<IntegrationDisplay[]>(
    INTEGRATION_PROVIDERS.map((p) => ({ provider: p.key, label: p.label, isActive: false }))
  );
  const [whatsappIntegrationId, setWhatsappIntegrationId] = useState<string | null>(null);
  const [whatsappConfig, setWhatsappConfig] = useState<Record<string, unknown>>({});
  const [whatsappMode, setWhatsappMode] = useState<ConversationMode>('manual');
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileSuccess, setProfileSuccess] = useState(false);
  const [whatsappSaving, setWhatsappSaving] = useState(false);
  const [loading, setLoading] = useState(true);

  const { register, handleSubmit, reset } = useForm<ProfileFormValues>();

  useEffect(() => {
    async function loadData() {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) return;

      const profileRes = await supabase
        .from('profiles')
        .select('*')
        .eq('id', user.id)
        .single();

      if (profileRes.data) {
        setProfile(profileRes.data);
        reset({
          full_name: profileRes.data.full_name ?? '',
          company_name: profileRes.data.company_name ?? '',
          city: profileRes.data.city ?? '',
          state: profileRes.data.state ?? '',
          phone: profileRes.data.phone ?? '',
        });
      }

      const intRes = await supabase
        .from('integration_settings')
        .select('*')
        .eq('user_id', user.id);

      if (intRes.data) {
        setIntegrationDisplays(
          INTEGRATION_PROVIDERS.map((p) => {
            const found = intRes.data.find((i) => i.provider === p.key);
            return { provider: p.key, label: p.label, isActive: found?.is_active ?? false };
          })
        );

        const wa = intRes.data.find((i) => i.provider === 'whatsapp');
        if (wa) {
          setWhatsappIntegrationId(wa.id);
          let cfg: Record<string, unknown> = {};
          if (wa.config) {
            try {
              cfg = typeof wa.config === 'string'
                ? (JSON.parse(wa.config) as Record<string, unknown>)
                : {};
            } catch {
              cfg = {};
            }
          }
          setWhatsappConfig(cfg);
          const mode = cfg['conversation_mode'] as ConversationMode | undefined;
          if (mode) setWhatsappMode(mode);
        }
      }

      setLoading(false);
    }

    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function onProfileSubmit(values: ProfileFormValues) {
    setProfileSaving(true);
    setProfileSuccess(false);
    const { error } = await updateProfile({
      full_name: values.full_name || null,
      company_name: values.company_name || null,
      city: values.city || null,
      state: values.state || null,
      phone: values.phone || null,
    });
    setProfileSaving(false);
    if (!error) setProfileSuccess(true);
  }

  async function handleSaveWhatsappMode() {
    setWhatsappSaving(true);
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      setWhatsappSaving(false);
      return;
    }

    const newConfig = { ...whatsappConfig, conversation_mode: whatsappMode };

    if (whatsappIntegrationId) {
      await supabase
        .from('integration_settings')
        .update({
          config: JSON.stringify(newConfig),
          updated_at: new Date().toISOString(),
        })
        .eq('id', whatsappIntegrationId);
    } else {
      const res = await supabase
        .from('integration_settings')
        .insert({
          user_id: user.id,
          provider: 'whatsapp',
          config: JSON.stringify(newConfig),
          is_active: false,
        })
        .select('id')
        .single();
      if (res.data) setWhatsappIntegrationId(res.data.id);
    }

    setWhatsappConfig(newConfig);
    setWhatsappSaving(false);
  }

  if (loading) {
    return (
      <div className="max-w-2xl animate-pulse space-y-6">
        <div className="h-8 w-32 rounded bg-muted" />
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-10 w-full rounded-lg bg-muted" />
        ))}
      </div>
    );
  }

  return (
    <div className="max-w-2xl space-y-10">
      <div>
        <h1 className="text-2xl font-bold text-[var(--color-text)]">Configurações</h1>
        <p className="text-sm text-[var(--color-text-secondary)] mt-1">
          Gerencie seu perfil e integrações
        </p>
      </div>

      {/* Profile section */}
      <section className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6 space-y-5">
        <h2 className="text-base font-semibold text-[var(--color-text)]">Perfil</h2>
        <form onSubmit={handleSubmit(onProfileSubmit)} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="full_name">Nome completo</Label>
              <Input id="full_name" placeholder="Seu nome" {...register('full_name')} />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="company_name">Empresa</Label>
              <Input id="company_name" placeholder="Nome da empresa" {...register('company_name')} />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="phone">Telefone</Label>
              <Input id="phone" placeholder="+55 11 99999-0000" {...register('phone')} />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="city">Cidade</Label>
              <Input id="city" placeholder="São Paulo" {...register('city')} />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="state">Estado</Label>
              <Input id="state" placeholder="SP" {...register('state')} />
            </div>
          </div>
          <div className="flex items-center justify-between pt-2">
            {profileSuccess && (
              <span className="flex items-center gap-1.5 text-sm text-[var(--color-success)]">
                <CheckCircle2 className="size-4" /> Perfil salvo
              </span>
            )}
            <Button type="submit" disabled={profileSaving} className="ml-auto">
              {profileSaving && <Loader2 className="size-4 animate-spin" />}
              Salvar perfil
            </Button>
          </div>
        </form>
      </section>

      {/* Integrations section */}
      <section className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6 space-y-4">
        <h2 className="text-base font-semibold text-[var(--color-text)]">Integrações</h2>
        <p className="text-sm text-[var(--color-text-secondary)]">
          As integrações são configuradas via variáveis de ambiente no servidor.
        </p>
        <div className="space-y-2">
          {integrationDisplays.map(({ provider, label, isActive }) => (
            <div
              key={provider}
              className="flex items-center justify-between rounded-lg border border-[var(--color-border)] px-4 py-3"
            >
              <span className="text-sm font-medium text-[var(--color-text)]">{label}</span>
              <span
                className={[
                  'flex items-center gap-1.5 text-xs font-medium',
                  isActive
                    ? 'text-[var(--color-success)]'
                    : 'text-[var(--color-text-secondary)]',
                ].join(' ')}
              >
                {isActive ? (
                  <>
                    <CheckCircle2 className="size-3.5" />
                    Configurado via variáveis de ambiente
                  </>
                ) : (
                  <>
                    <XCircle className="size-3.5" />
                    Não configurado
                  </>
                )}
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* WhatsApp mode section */}
      <section className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6 space-y-4">
        <h2 className="text-base font-semibold text-[var(--color-text)]">Modo WhatsApp</h2>
        <p className="text-sm text-[var(--color-text-secondary)]">
          Define como a IA atua nas conversas do WhatsApp.
        </p>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="whatsapp_mode">Modo padrão</Label>
          <Select
            value={whatsappMode}
            onValueChange={(v) => setWhatsappMode(v as ConversationMode)}
          >
            <SelectTrigger id="whatsapp_mode" className="w-full max-w-sm">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {(Object.entries(WHATSAPP_MODE_LABELS) as [ConversationMode, string][]).map(
                ([value, label]) => (
                  <SelectItem key={value} value={value}>
                    {label}
                  </SelectItem>
                )
              )}
            </SelectContent>
          </Select>
        </div>
        <div className="flex justify-end">
          <Button onClick={handleSaveWhatsappMode} disabled={whatsappSaving}>
            {whatsappSaving && <Loader2 className="size-4 animate-spin" />}
            Salvar modo
          </Button>
        </div>
      </section>

      {/* Account info */}
      {profile && (
        <section className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6 space-y-2">
          <h2 className="text-base font-semibold text-[var(--color-text)]">Conta</h2>
          <div className="space-y-1 text-sm text-[var(--color-text-secondary)]">
            <p>
              E-mail:{' '}
              <span className="text-[var(--color-text)]">{profile.email}</span>
            </p>
            <p>
              Plano:{' '}
              <span className="text-[var(--color-text)] capitalize">{profile.plan}</span>
            </p>
          </div>
        </section>
      )}
    </div>
  );
}
