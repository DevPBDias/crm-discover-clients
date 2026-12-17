import { z } from 'zod';

export const ProposalGeneratorOutputSchema = z.object({
  title: z.string().max(150),
  executiveSummary: z.string().max(1500),
  diagnosedProblems: z
    .array(
      z.object({
        problem: z.string(),
        impact: z.string(),
        evidence: z.string(),
      })
    )
    .max(5),
  proposedServices: z
    .array(
      z.object({
        serviceId: z.string().optional(),
        name: z.string(),
        description: z.string().max(400),
        deliverables: z.array(z.string()).max(6),
        price: z.number().nonnegative(),
      })
    )
    .min(1),
  totalValue: z.number().nonnegative(),
  validDays: z.number().int().min(1).max(30).default(15),
  nextSteps: z.string().max(500),
});

export type ProposalGeneratorOutput = z.infer<typeof ProposalGeneratorOutputSchema>;

export const CommercialAssistantOutputSchema = z.object({
  situationSummary: z.string().max(500),
  nextStepRecommendation: z.object({
    action: z.string().max(250),
    rationale: z.string().max(400),
    urgency: z.enum(['low', 'medium', 'high']),
  }),
  alerts: z
    .array(
      z.object({
        type: z.enum(['opportunity', 'risk', 'objection', 'buying_signal']),
        message: z.string().max(250),
      })
    )
    .max(3),
  relevantKnowledge: z.array(z.string()).max(3),
  suggestedMessage: z.string().max(600).optional(),
  crmStageRecommendation: z
    .enum([
      'new',
      'analyzed',
      'qualified',
      'contact_authorized',
      'in_conversation',
      'in_negotiation',
      'proposal_sent',
      'closed_won',
      'closed_lost',
      'no_interest',
    ])
    .optional(),
});

export type CommercialAssistantOutput = z.infer<
  typeof CommercialAssistantOutputSchema
>;
