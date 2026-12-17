import { z } from 'zod';

export const LeadQualificationOutputSchema = z.object({
  totalScore: z
    .number()
    .int()
    .min(0)
    .max(100)
    .describe('Score total de oportunidade de 0 a 100'),

  opportunityLevel: z
    .enum(['low', 'medium', 'high'])
    .describe('Classificação do nível de oportunidade'),

  scores: z.object({
    website: z.number().int().min(0).max(30),
    seo: z.number().int().min(0).max(10),
    mobile: z.number().int().min(0).max(10),
    contact: z.number().int().min(0).max(10),
    social: z.number().int().min(0).max(10),
    market: z.number().int().min(0).max(10),
  }),

  reasoning: z
    .string()
    .min(20)
    .max(1500)
    .describe('Raciocínio detalhado em português brasileiro'),

  opportunities: z
    .array(
      z.object({
        title: z.string(),
        description: z.string(),
        impact: z.enum(['low', 'medium', 'high']),
        serviceCategory: z.string(),
      })
    )
    .max(5),

  recommendedApproach: z.object({
    tone: z.enum(['consultative', 'direct', 'educational']),
    openingAngle: z.string().max(400),
    keyPainPoints: z.array(z.string()).max(3),
    estimatedValueRange: z
      .object({
        min: z.number(),
        max: z.number(),
        currency: z.literal('BRL'),
      })
      .optional(),
  }),

  confidence: z.number().min(0).max(1),
});

export type LeadQualificationOutput = z.infer<typeof LeadQualificationOutputSchema>;
