export type { Database } from './database';

export type Profile = import('./database').Database['public']['Tables']['profiles']['Row'];
export type Service = import('./database').Database['public']['Tables']['services']['Row'];
export type ServiceInsert = import('./database').Database['public']['Tables']['services']['Insert'];
export type ServiceUpdate = import('./database').Database['public']['Tables']['services']['Update'];
export type Business = import('./database').Database['public']['Tables']['businesses']['Row'];
export type SearchJob = import('./database').Database['public']['Tables']['search_jobs']['Row'];
export type SearchStatus = import('./database').SearchStatus;
export type WebsiteAnalysis = import('./database').Database['public']['Tables']['website_analyses']['Row'];
export type AiInteraction = import('./database').Database['public']['Tables']['ai_interactions']['Row'];
export type LeadNote = import('./database').Database['public']['Tables']['lead_notes']['Row'];
export type Conversation = import('./database').Database['public']['Tables']['conversations']['Row'];
export type Message = import('./database').Database['public']['Tables']['messages']['Row'];
export type SuppressionEntry = import('./database').Database['public']['Tables']['suppression_list']['Row'];
export type Activity = import('./database').Database['public']['Tables']['activities']['Row'];
export type SalesProposal = import('./database').Database['public']['Tables']['sales_proposals']['Row'];
export type IntegrationSetting = import('./database').Database['public']['Tables']['integration_settings']['Row'];
export type AiKnowledge = import('./database').Database['public']['Tables']['ai_knowledge']['Row'];
