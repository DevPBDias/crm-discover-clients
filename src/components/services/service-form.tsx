'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Loader2 } from 'lucide-react';
import { serviceSchema, type ServiceFormValues } from '@/lib/validations/services';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

interface ServiceFormProps {
  defaultValues?: Partial<ServiceFormValues>;
  onSubmit: (values: ServiceFormValues) => Promise<void>;
  submitLabel?: string;
  showIsActive?: boolean;
}

export function ServiceForm({
  defaultValues,
  onSubmit,
  submitLabel = 'Salvar',
  showIsActive = false,
}: ServiceFormProps) {
  const [submitError, setSubmitError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<ServiceFormValues>({
    resolver: zodResolver(serviceSchema),
    defaultValues: {
      name: defaultValues?.name ?? '',
      description: defaultValues?.description ?? '',
      category: defaultValues?.category ?? '',
      base_price: defaultValues?.base_price ?? null,
      price_type: defaultValues?.price_type ?? 'fixed',
      is_active: defaultValues?.is_active ?? true,
    },
  });

  const priceType = watch('price_type');
  const isActive = watch('is_active');

  async function handleFormSubmit(values: ServiceFormValues) {
    setSubmitError(null);
    try {
      await onSubmit(values);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Erro ao salvar serviço');
    }
  }

  return (
    <form onSubmit={handleSubmit(handleFormSubmit)} noValidate className="space-y-4">
      {/* Name */}
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="name">
          Nome do serviço <span className="text-destructive">*</span>
        </Label>
        <Input
          id="name"
          placeholder="Ex: Desenvolvimento de Site"
          aria-invalid={!!errors.name}
          {...register('name')}
        />
        {errors.name && (
          <p className="text-xs text-destructive">{errors.name.message}</p>
        )}
      </div>

      {/* Description */}
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="description">Descrição</Label>
        <Textarea
          id="description"
          placeholder="Descreva brevemente o serviço..."
          {...register('description')}
        />
      </div>

      {/* Category */}
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="category">Categoria</Label>
        <Input
          id="category"
          placeholder="Ex: Web, Marketing, Consultoria"
          {...register('category')}
        />
      </div>

      {/* Price row */}
      <div className="grid grid-cols-2 gap-4">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="base_price">Preço base (R$)</Label>
          <Input
            id="base_price"
            type="number"
            step="0.01"
            min="0"
            placeholder="0,00"
            aria-invalid={!!errors.base_price}
            {...register('base_price', {
              setValueAs: (v: unknown) =>
                v === '' || v === undefined || v === null
                  ? null
                  : parseFloat(String(v)),
            })}
          />
          {errors.base_price && (
            <p className="text-xs text-destructive">{errors.base_price.message}</p>
          )}
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="price_type">Tipo de preço</Label>
          <Select
            value={priceType}
            onValueChange={(value) =>
              setValue('price_type', value as 'fixed' | 'range' | 'custom')
            }
          >
            <SelectTrigger id="price_type" className="w-full">
              <SelectValue placeholder="Selecione..." />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="fixed">Fixo</SelectItem>
              <SelectItem value="range">Faixa</SelectItem>
              <SelectItem value="custom">Personalizado</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* is_active toggle — only shown in edit mode */}
      {showIsActive && (
        <div className="flex items-center gap-3">
          <input
            id="is_active"
            type="checkbox"
            checked={isActive}
            onChange={(e) => setValue('is_active', e.target.checked)}
            className="h-4 w-4 rounded border-input accent-[var(--color-primary)]"
          />
          <Label htmlFor="is_active">Serviço ativo</Label>
        </div>
      )}

      {submitError && (
        <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {submitError}
        </p>
      )}

      <Button type="submit" disabled={isSubmitting} className="w-full">
        {isSubmitting ? (
          <>
            <Loader2 className="size-4 animate-spin" />
            Salvando…
          </>
        ) : (
          submitLabel
        )}
      </Button>
    </form>
  );
}
