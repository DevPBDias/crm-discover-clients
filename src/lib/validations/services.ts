/**
 * Decision: The DB `services` table has: id, user_id, name, description,
 * category, base_price, price_type, is_active, created_at, updated_at.
 * Richer fields (features, differentials, estimated_days) do NOT exist in
 * the DB schema. This schema only maps to actual DB columns — no fake fields.
 *
 * Note: Zod v4 does not support `invalid_type_error` in z.number() — use
 * z.coerce.number() with a custom message via .refine() instead.
 */

import { z } from 'zod';
import type { PriceType } from '@/types/database';

export const serviceSchema = z.object({
  name: z
    .string()
    .min(1, 'Nome é obrigatório')
    .max(100, 'Nome deve ter no máximo 100 caracteres'),
  description: z.string().optional(),
  category: z.string().optional(),
  // base_price: null means no price set; use optional nullable
  base_price: z.number().nonnegative('O preço não pode ser negativo').nullable().optional(),
  price_type: z.enum(['fixed', 'range', 'custom'] as [PriceType, PriceType, PriceType]),
  is_active: z.boolean(),
});

export type ServiceFormValues = z.infer<typeof serviceSchema>;
