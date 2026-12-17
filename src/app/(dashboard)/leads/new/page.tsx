'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowLeft, Loader2 } from 'lucide-react';
import { leadSchema, type LeadFormValues } from '@/lib/validations/leads';
import { createLead } from '@/modules/leads/actions';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';

export default function NewLeadPage() {
  const router = useRouter();
  const [submitError, setSubmitError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LeadFormValues>({
    resolver: zodResolver(leadSchema),
    defaultValues: {
      country: 'BR',
    },
  });

  async function onSubmit(values: LeadFormValues) {
    setSubmitError(null);
    const result = await createLead(values);
    if (result.error) {
      setSubmitError(result.error);
      return;
    }
    if (result.data) {
      router.push(`/leads/${result.data.id}`);
    } else {
      router.push('/leads');
    }
  }

  return (
    <div className="max-w-3xl space-y-6">
      <div className="flex items-center gap-2">
        <Button
          variant="ghost"
          size="icon-sm"
          render={<Link href="/leads" aria-label="Voltar" />}
        >
          <ArrowLeft className="size-4" />
        </Button>
        <h1 className="text-xl font-semibold text-[var(--color-text)]">
          Cadastrar empresa
        </h1>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Dados da empresa</CardTitle>
          <CardDescription>
            Telefone e domínio são normalizados e verificados contra duplicatas automaticamente.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="name">
                  Nome da empresa <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="name"
                  placeholder="Ex: Clínica Odontológica Santos"
                  aria-invalid={!!errors.name}
                  {...register('name')}
                />
                {errors.name && (
                  <p className="text-xs text-destructive">{errors.name.message}</p>
                )}
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="category">Categoria / Segmento</Label>
                <Input
                  id="category"
                  placeholder="Ex: Odontologia"
                  {...register('category')}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="phone">Telefone / WhatsApp</Label>
                <Input
                  id="phone"
                  placeholder="(63) 99999-1234"
                  {...register('phone')}
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="email">E-mail</Label>
                <Input
                  id="email"
                  type="email"
                  placeholder="contato@empresa.com.br"
                  aria-invalid={!!errors.email}
                  {...register('email')}
                />
                {errors.email && (
                  <p className="text-xs text-destructive">{errors.email.message}</p>
                )}
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="website">Website</Label>
                <Input
                  id="website"
                  placeholder="https://www.empresa.com.br"
                  {...register('website')}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="city">Cidade</Label>
                <Input id="city" placeholder="Palmas" {...register('city')} />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="state">Estado (UF)</Label>
                <Input id="state" placeholder="TO" {...register('state')} />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="country">País</Label>
                <Input id="country" placeholder="BR" {...register('country')} />
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="full_address">Endereço completo</Label>
              <Input
                id="full_address"
                placeholder="Av. Juscelino Kubitschek, 100"
                {...register('full_address')}
              />
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="instagram_url">Instagram</Label>
                <Input
                  id="instagram_url"
                  placeholder="https://instagram.com/..."
                  {...register('instagram_url')}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="facebook_url">Facebook</Label>
                <Input
                  id="facebook_url"
                  placeholder="https://facebook.com/..."
                  {...register('facebook_url')}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="linkedin_url">LinkedIn</Label>
                <Input
                  id="linkedin_url"
                  placeholder="https://linkedin.com/company/..."
                  {...register('linkedin_url')}
                />
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="notes">Observações</Label>
              <Textarea
                id="notes"
                placeholder="Anotações iniciais sobre este lead..."
                {...register('notes')}
              />
            </div>

            {submitError && (
              <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
                {submitError}
              </p>
            )}

            <div className="flex items-center gap-3 pt-2">
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? (
                  <>
                    <Loader2 className="size-4 animate-spin" />
                    Salvando…
                  </>
                ) : (
                  'Cadastrar empresa'
                )}
              </Button>
              <Button type="button" variant="outline" render={<Link href="/leads" />}>
                Cancelar
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
