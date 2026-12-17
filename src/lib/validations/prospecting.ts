import { z } from 'zod';

export const prospectingSearchSchema = z.object({
  country: z.string().min(2, 'País é obrigatório').max(10),
  state: z.string().max(50).optional(),
  city: z.string().min(2, 'Cidade é obrigatória').max(100),
  segment: z.string().min(2, 'Segmento é obrigatório').max(120),
  keyword: z.string().max(120).optional(),
  radius_km: z.number().min(1, 'Mínimo 1 km').max(50, 'Máximo 50 km'),
  source: z.enum(['google_places']),
  max_results: z.number().min(1, 'Mínimo 1').max(20, 'Máximo 20 por busca'),
});

export type ProspectingSearchValues = z.infer<typeof prospectingSearchSchema>;
