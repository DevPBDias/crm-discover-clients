'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Target, Loader2 } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from '@/components/ui/card';

const loginSchema = z.object({
  email: z.string().email('E-mail inválido'),
  password: z.string().min(6, 'A senha deve ter no mínimo 6 caracteres'),
});

type LoginFormValues = z.infer<typeof loginSchema>;

export default function LoginPage() {
  const router = useRouter();
  const supabase = createClient();

  const [authError, setAuthError] = useState<string | null>(null);
  const [magicLinkSent, setMagicLinkSent] = useState(false);
  const [magicLinkLoading, setMagicLinkLoading] = useState(false);

  const {
    register,
    handleSubmit,
    getValues,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
  });

  async function onSubmit(values: LoginFormValues) {
    setAuthError(null);
    const { error } = await supabase.auth.signInWithPassword({
      email: values.email,
      password: values.password,
    });

    if (error) {
      setAuthError(error.message);
      return;
    }

    router.push('/dashboard');
  }

  async function handleMagicLink() {
    const email = getValues('email');
    if (!email) {
      setAuthError('Digite seu e-mail antes de solicitar o link mágico.');
      return;
    }

    setMagicLinkLoading(true);
    setAuthError(null);

    const { error } = await supabase.auth.signInWithOtp({ email });

    setMagicLinkLoading(false);

    if (error) {
      setAuthError(error.message);
      return;
    }

    setMagicLinkSent(true);
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[var(--color-bg)] px-4">
      <Card className="w-full max-w-sm">
        <CardHeader className="items-center text-center">
          <div className="mb-2 flex items-center gap-2 text-primary">
            <Target className="size-7" />
            <span className="text-xl font-semibold tracking-tight">
              LeadHunter AI
            </span>
          </div>
          <CardTitle className="text-lg">Entrar na sua conta</CardTitle>
          <CardDescription>
            Use seu e-mail e senha ou receba um link mágico.
          </CardDescription>
        </CardHeader>

        <CardContent>
          <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="email">E-mail</Label>
              <Input
                id="email"
                type="email"
                placeholder="voce@exemplo.com"
                autoComplete="email"
                aria-invalid={!!errors.email}
                {...register('email')}
              />
              {errors.email && (
                <p className="text-xs text-destructive">{errors.email.message}</p>
              )}
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="password">Senha</Label>
              <Input
                id="password"
                type="password"
                placeholder="••••••••"
                autoComplete="current-password"
                aria-invalid={!!errors.password}
                {...register('password')}
              />
              {errors.password && (
                <p className="text-xs text-destructive">
                  {errors.password.message}
                </p>
              )}
            </div>

            {authError && (
              <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
                {authError}
              </p>
            )}

            {magicLinkSent && (
              <p className="rounded-md bg-green-50 px-3 py-2 text-sm text-green-700">
                Verifique seu e-mail — enviamos um link de acesso!
              </p>
            )}

            <Button type="submit" disabled={isSubmitting} className="w-full">
              {isSubmitting ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  Entrando…
                </>
              ) : (
                'Entrar'
              )}
            </Button>

            <Button
              type="button"
              variant="outline"
              className="w-full"
              disabled={magicLinkLoading}
              onClick={handleMagicLink}
            >
              {magicLinkLoading ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  Enviando…
                </>
              ) : (
                'Entrar com Link Mágico'
              )}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
