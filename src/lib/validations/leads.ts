import { z } from 'zod';

export const leadSchema = z.object({
  name: z
    .string()
    .min(2, 'Nome da empresa é obrigatório (mín. 2 caracteres)')
    .max(200, 'Nome muito longo'),
  category: z.string().max(120).optional(),
  description: z.string().max(2000).optional(),
  city: z.string().max(120).optional(),
  state: z.string().max(50).optional(),
  country: z.string().min(2, 'País é obrigatório').max(10),
  full_address: z.string().max(300).optional(),
  phone: z.string().max(40).optional(),
  email: z
    .union([z.string().email('E-mail inválido'), z.literal('')])
    .optional(),
  website: z.string().max(300).optional(),
  instagram_url: z.string().max(300).optional(),
  facebook_url: z.string().max(300).optional(),
  linkedin_url: z.string().max(300).optional(),
  notes: z.string().max(4000).optional(),
});

export type LeadFormValues = z.infer<typeof leadSchema>;
