// Hand-authored types — replace with: npx supabase gen types typescript --project-id <ref> > src/types/database.ts

// ============================================================
// ENUM UNION TYPES
// ============================================================

export type CrmStage =
  | 'new'
  | 'analyzed'
  | 'qualified'
  | 'contact_authorized'
  | 'in_conversation'
  | 'in_negotiation'
  | 'proposal_sent'
  | 'closed_won'
  | 'closed_lost'
  | 'no_interest';

export type VerificationStatus = 'unverified' | 'verified' | 'failed';

export type OpportunityLevel = 'low' | 'medium' | 'high';

export type WebsiteStatus = 'found' | 'not_found' | 'unverified' | 'unavailable';

export type SearchStatus = 'pending' | 'running' | 'completed' | 'failed' | 'cancelled';

export type NoteType = 'general' | 'call' | 'meeting' | 'email' | 'whatsapp' | 'system';

export type PermissionType = 'opt_in' | 'opt_out';

export type ContactChannel = 'whatsapp' | 'email' | 'phone' | 'sms';

export type ConversationMode = 'manual' | 'assisted' | 'automatic';

export type ConversationStatus = 'open' | 'closed' | 'waiting' | 'bot_active';

export type MessageDirection = 'inbound' | 'outbound';

export type MessageContentType =
  | 'text'
  | 'image'
  | 'document'
  | 'audio'
  | 'video'
  | 'template'
  | 'reaction';

export type MessageStatus = 'pending' | 'sent' | 'delivered' | 'read' | 'failed';

export type AiInteractionType =
  | 'lead_qualification'
  | 'proposal_generation'
  | 'commercial_assistant'
  | 'website_analysis'
  | 'message_suggestion';

export type ProposalStatus =
  | 'draft'
  | 'pending_approval'
  | 'approved'
  | 'sent'
  | 'viewed'
  | 'accepted'
  | 'rejected'
  | 'expired';

export type ActivityType =
  | 'call'
  | 'email'
  | 'whatsapp'
  | 'meeting'
  | 'follow_up'
  | 'task'
  | 'note';

export type ActivityPriority = 'low' | 'medium' | 'high';

export type PriceType = 'fixed' | 'range' | 'custom';

export type KnowledgeCategory =
  | 'about_company'
  | 'services'
  | 'pricing'
  | 'objections'
  | 'scripts'
  | 'market';

export type IntegrationProvider =
  | 'google_places'
  | 'whatsapp'
  | 'openai'
  | 'anthropic'
  | 'google_ai'
  | 'pagespeed';

export type SuppressionIdentifierType = 'phone' | 'email' | 'whatsapp_id';

// ============================================================
// DATABASE TYPE
// ============================================================

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          email: string;
          full_name: string | null;
          avatar_url: string | null;
          phone: string | null;
          company_name: string | null;
          city: string | null;
          state: string | null;
          plan: string;
          onboarding_complete: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          email: string;
          full_name?: string | null;
          avatar_url?: string | null;
          phone?: string | null;
          company_name?: string | null;
          city?: string | null;
          state?: string | null;
          plan?: string;
          onboarding_complete?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          email?: string;
          full_name?: string | null;
          avatar_url?: string | null;
          phone?: string | null;
          company_name?: string | null;
          city?: string | null;
          state?: string | null;
          plan?: string;
          onboarding_complete?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      businesses: {
        Row: {
          id: string;
          user_id: string;
          name: string;
          slug: string | null;
          category: string | null;
          description: string | null;
          city: string | null;
          state: string | null;
          country: string;
          full_address: string | null;
          latitude: number | null;
          longitude: number | null;
          phone: string | null;
          normalized_phone: string | null;
          email: string | null;
          website: string | null;
          website_domain: string | null;
          instagram_url: string | null;
          facebook_url: string | null;
          linkedin_url: string | null;
          google_place_id: string | null;
          google_maps_url: string | null;
          data_source: string | null;
          data_source_detail: string | null;
          verification_status: VerificationStatus;
          crm_stage: CrmStage;
          opportunity_score: number | null;
          opportunity_level: OpportunityLevel | null;
          is_duplicate_of: string | null;
          review_needed: boolean;
          notes: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          name: string;
          slug?: string | null;
          category?: string | null;
          description?: string | null;
          city?: string | null;
          state?: string | null;
          country?: string;
          full_address?: string | null;
          latitude?: number | null;
          longitude?: number | null;
          phone?: string | null;
          normalized_phone?: string | null;
          email?: string | null;
          website?: string | null;
          website_domain?: string | null;
          instagram_url?: string | null;
          facebook_url?: string | null;
          linkedin_url?: string | null;
          google_place_id?: string | null;
          google_maps_url?: string | null;
          data_source?: string | null;
          data_source_detail?: string | null;
          verification_status?: VerificationStatus;
          crm_stage?: CrmStage;
          opportunity_score?: number | null;
          opportunity_level?: OpportunityLevel | null;
          is_duplicate_of?: string | null;
          review_needed?: boolean;
          notes?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          name?: string;
          slug?: string | null;
          category?: string | null;
          description?: string | null;
          city?: string | null;
          state?: string | null;
          country?: string;
          full_address?: string | null;
          latitude?: number | null;
          longitude?: number | null;
          phone?: string | null;
          normalized_phone?: string | null;
          email?: string | null;
          website?: string | null;
          website_domain?: string | null;
          instagram_url?: string | null;
          facebook_url?: string | null;
          linkedin_url?: string | null;
          google_place_id?: string | null;
          google_maps_url?: string | null;
          data_source?: string | null;
          data_source_detail?: string | null;
          verification_status?: VerificationStatus;
          crm_stage?: CrmStage;
          opportunity_score?: number | null;
          opportunity_level?: OpportunityLevel | null;
          is_duplicate_of?: string | null;
          review_needed?: boolean;
          notes?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      search_jobs: {
        Row: {
          id: string;
          user_id: string;
          status: SearchStatus;
          source: string;
          country: string;
          state: string | null;
          city: string;
          segment: string;
          keyword: string | null;
          radius_km: number | null;
          max_results: number;
          qualification_criteria: Record<string, unknown> | null;
          results_count: number | null;
          error_message: string | null;
          attempt_count: number;
          started_at: string | null;
          completed_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          status?: SearchStatus;
          source?: string;
          country?: string;
          state?: string | null;
          city: string;
          segment: string;
          keyword?: string | null;
          radius_km?: number | null;
          max_results?: number;
          qualification_criteria?: Record<string, unknown> | null;
          results_count?: number | null;
          error_message?: string | null;
          attempt_count?: number;
          started_at?: string | null;
          completed_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          status?: SearchStatus;
          source?: string;
          country?: string;
          state?: string | null;
          city?: string;
          segment?: string;
          keyword?: string | null;
          radius_km?: number | null;
          max_results?: number;
          qualification_criteria?: Record<string, unknown> | null;
          results_count?: number | null;
          error_message?: string | null;
          attempt_count?: number;
          started_at?: string | null;
          completed_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      business_sources: {
        Row: {
          id: string;
          business_id: string;
          source_type: string;
          source_id: string | null;
          source_url: string | null;
          raw_data: Record<string, unknown> | null;
          collected_at: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          business_id: string;
          source_type: string;
          source_id?: string | null;
          source_url?: string | null;
          raw_data?: Record<string, unknown> | null;
          collected_at?: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          business_id?: string;
          source_type?: string;
          source_id?: string | null;
          source_url?: string | null;
          raw_data?: Record<string, unknown> | null;
          collected_at?: string;
          created_at?: string;
        };
        Relationships: [];
      };
      website_analyses: {
        Row: {
          id: string;
          business_id: string;
          user_id: string;
          url_analyzed: string;
          http_status: number | null;
          is_https: boolean | null;
          has_valid_ssl: boolean | null;
          final_url: string | null;
          redirect_chain: Record<string, unknown> | null;
          is_responsive: boolean | null;
          performance_score: number | null;
          seo_score: number | null;
          accessibility_score: number | null;
          best_practices_score: number | null;
          page_title: string | null;
          meta_description: string | null;
          has_meta_description: boolean | null;
          has_og_tags: boolean | null;
          has_structured_data: boolean | null;
          has_contact_form: boolean | null;
          has_whatsapp_link: boolean | null;
          has_phone_visible: boolean | null;
          has_address_visible: boolean | null;
          technologies: Record<string, unknown> | null;
          issues: Record<string, unknown> | null;
          opportunities: Record<string, unknown> | null;
          website_status: WebsiteStatus;
          raw_pagespeed_data: Record<string, unknown> | null;
          analyzed_at: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          business_id: string;
          user_id: string;
          url_analyzed: string;
          http_status?: number | null;
          is_https?: boolean | null;
          has_valid_ssl?: boolean | null;
          final_url?: string | null;
          redirect_chain?: Record<string, unknown> | null;
          is_responsive?: boolean | null;
          performance_score?: number | null;
          seo_score?: number | null;
          accessibility_score?: number | null;
          best_practices_score?: number | null;
          page_title?: string | null;
          meta_description?: string | null;
          has_meta_description?: boolean | null;
          has_og_tags?: boolean | null;
          has_structured_data?: boolean | null;
          has_contact_form?: boolean | null;
          has_whatsapp_link?: boolean | null;
          has_phone_visible?: boolean | null;
          has_address_visible?: boolean | null;
          technologies?: Record<string, unknown> | null;
          issues?: Record<string, unknown> | null;
          opportunities?: Record<string, unknown> | null;
          website_status?: WebsiteStatus;
          raw_pagespeed_data?: Record<string, unknown> | null;
          analyzed_at?: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          business_id?: string;
          user_id?: string;
          url_analyzed?: string;
          http_status?: number | null;
          is_https?: boolean | null;
          has_valid_ssl?: boolean | null;
          final_url?: string | null;
          redirect_chain?: Record<string, unknown> | null;
          is_responsive?: boolean | null;
          performance_score?: number | null;
          seo_score?: number | null;
          accessibility_score?: number | null;
          best_practices_score?: number | null;
          page_title?: string | null;
          meta_description?: string | null;
          has_meta_description?: boolean | null;
          has_og_tags?: boolean | null;
          has_structured_data?: boolean | null;
          has_contact_form?: boolean | null;
          has_whatsapp_link?: boolean | null;
          has_phone_visible?: boolean | null;
          has_address_visible?: boolean | null;
          technologies?: Record<string, unknown> | null;
          issues?: Record<string, unknown> | null;
          opportunities?: Record<string, unknown> | null;
          website_status?: WebsiteStatus;
          raw_pagespeed_data?: Record<string, unknown> | null;
          analyzed_at?: string;
          created_at?: string;
        };
        Relationships: [];
      };
      lead_scores: {
        Row: {
          id: string;
          business_id: string;
          user_id: string;
          total_score: number;
          opportunity_level: OpportunityLevel;
          website_score: number | null;
          seo_score: number | null;
          mobile_score: number | null;
          contact_score: number | null;
          social_score: number | null;
          market_score: number | null;
          factors: Record<string, unknown> | null;
          ai_reasoning: string | null;
          ai_model: string | null;
          ai_tokens_used: number | null;
          ai_cost_usd: number | null;
          scored_at: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          business_id: string;
          user_id: string;
          total_score: number;
          opportunity_level: OpportunityLevel;
          website_score?: number | null;
          seo_score?: number | null;
          mobile_score?: number | null;
          contact_score?: number | null;
          social_score?: number | null;
          market_score?: number | null;
          factors?: Record<string, unknown> | null;
          ai_reasoning?: string | null;
          ai_model?: string | null;
          ai_tokens_used?: number | null;
          ai_cost_usd?: number | null;
          scored_at?: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          business_id?: string;
          user_id?: string;
          total_score?: number;
          opportunity_level?: OpportunityLevel;
          website_score?: number | null;
          seo_score?: number | null;
          mobile_score?: number | null;
          contact_score?: number | null;
          social_score?: number | null;
          market_score?: number | null;
          factors?: Record<string, unknown> | null;
          ai_reasoning?: string | null;
          ai_model?: string | null;
          ai_tokens_used?: number | null;
          ai_cost_usd?: number | null;
          scored_at?: string;
          created_at?: string;
        };
        Relationships: [];
      };
      lead_notes: {
        Row: {
          id: string;
          business_id: string;
          user_id: string;
          content: string;
          note_type: NoteType;
          is_pinned: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          business_id: string;
          user_id: string;
          content: string;
          note_type?: NoteType;
          is_pinned?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          business_id?: string;
          user_id?: string;
          content?: string;
          note_type?: NoteType;
          is_pinned?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      contact_permissions: {
        Row: {
          id: string;
          business_id: string;
          user_id: string;
          permission_type: PermissionType;
          channel: ContactChannel;
          granted_at: string | null;
          revoked_at: string | null;
          source: string;
          source_detail: string | null;
          ip_address: string | null;
          user_agent: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          business_id: string;
          user_id: string;
          permission_type: PermissionType;
          channel: ContactChannel;
          granted_at?: string | null;
          revoked_at?: string | null;
          source: string;
          source_detail?: string | null;
          ip_address?: string | null;
          user_agent?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          business_id?: string;
          user_id?: string;
          permission_type?: PermissionType;
          channel?: ContactChannel;
          granted_at?: string | null;
          revoked_at?: string | null;
          source?: string;
          source_detail?: string | null;
          ip_address?: string | null;
          user_agent?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      conversations: {
        Row: {
          id: string;
          business_id: string;
          user_id: string;
          whatsapp_contact_id: string | null;
          whatsapp_phone: string;
          contact_name: string | null;
          wa_conversation_id: string | null;
          mode: ConversationMode;
          status: ConversationStatus;
          last_message_at: string | null;
          session_expires_at: string | null;
          unread_count: number;
          ai_context: Record<string, unknown> | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          business_id: string;
          user_id: string;
          whatsapp_contact_id?: string | null;
          whatsapp_phone: string;
          contact_name?: string | null;
          wa_conversation_id?: string | null;
          mode?: ConversationMode;
          status?: ConversationStatus;
          last_message_at?: string | null;
          session_expires_at?: string | null;
          unread_count?: number;
          ai_context?: Record<string, unknown> | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          business_id?: string;
          user_id?: string;
          whatsapp_contact_id?: string | null;
          whatsapp_phone?: string;
          contact_name?: string | null;
          wa_conversation_id?: string | null;
          mode?: ConversationMode;
          status?: ConversationStatus;
          last_message_at?: string | null;
          session_expires_at?: string | null;
          unread_count?: number;
          ai_context?: Record<string, unknown> | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      messages: {
        Row: {
          id: string;
          conversation_id: string;
          user_id: string;
          wa_message_id: string | null;
          direction: MessageDirection;
          content_type: MessageContentType;
          text_content: string | null;
          media_url: string | null;
          media_mime_type: string | null;
          media_filename: string | null;
          template_name: string | null;
          template_params: Record<string, unknown> | null;
          status: MessageStatus;
          error_message: string | null;
          sent_at: string | null;
          delivered_at: string | null;
          read_at: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          conversation_id: string;
          user_id: string;
          wa_message_id?: string | null;
          direction: MessageDirection;
          content_type?: MessageContentType;
          text_content?: string | null;
          media_url?: string | null;
          media_mime_type?: string | null;
          media_filename?: string | null;
          template_name?: string | null;
          template_params?: Record<string, unknown> | null;
          status?: MessageStatus;
          error_message?: string | null;
          sent_at?: string | null;
          delivered_at?: string | null;
          read_at?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          conversation_id?: string;
          user_id?: string;
          wa_message_id?: string | null;
          direction?: MessageDirection;
          content_type?: MessageContentType;
          text_content?: string | null;
          media_url?: string | null;
          media_mime_type?: string | null;
          media_filename?: string | null;
          template_name?: string | null;
          template_params?: Record<string, unknown> | null;
          status?: MessageStatus;
          error_message?: string | null;
          sent_at?: string | null;
          delivered_at?: string | null;
          read_at?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      ai_interactions: {
        Row: {
          id: string;
          user_id: string;
          business_id: string | null;
          interaction_type: AiInteractionType;
          provider: string;
          model: string;
          prompt_tokens: number;
          completion_tokens: number;
          total_tokens: number;
          cost_usd: number;
          input_data: Record<string, unknown> | null;
          output_data: Record<string, unknown> | null;
          duration_ms: number | null;
          success: boolean;
          error_message: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          business_id?: string | null;
          interaction_type: AiInteractionType;
          provider: string;
          model: string;
          prompt_tokens?: number;
          completion_tokens?: number;
          total_tokens?: number;
          cost_usd?: number;
          input_data?: Record<string, unknown> | null;
          output_data?: Record<string, unknown> | null;
          duration_ms?: number | null;
          success?: boolean;
          error_message?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          business_id?: string | null;
          interaction_type?: AiInteractionType;
          provider?: string;
          model?: string;
          prompt_tokens?: number;
          completion_tokens?: number;
          total_tokens?: number;
          cost_usd?: number;
          input_data?: Record<string, unknown> | null;
          output_data?: Record<string, unknown> | null;
          duration_ms?: number | null;
          success?: boolean;
          error_message?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      sales_proposals: {
        Row: {
          id: string;
          business_id: string;
          user_id: string;
          title: string;
          status: ProposalStatus;
          services: unknown[];
          total_value: number | null;
          currency: string;
          valid_until: string | null;
          notes: string | null;
          ai_generated: boolean;
          approved_by_user: boolean;
          approved_at: string | null;
          sent_at: string | null;
          viewed_at: string | null;
          accepted_at: string | null;
          rejected_at: string | null;
          rejection_reason: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          business_id: string;
          user_id: string;
          title: string;
          status?: ProposalStatus;
          services?: unknown[];
          total_value?: number | null;
          currency?: string;
          valid_until?: string | null;
          notes?: string | null;
          ai_generated?: boolean;
          approved_by_user?: boolean;
          approved_at?: string | null;
          sent_at?: string | null;
          viewed_at?: string | null;
          accepted_at?: string | null;
          rejected_at?: string | null;
          rejection_reason?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          business_id?: string;
          user_id?: string;
          title?: string;
          status?: ProposalStatus;
          services?: unknown[];
          total_value?: number | null;
          currency?: string;
          valid_until?: string | null;
          notes?: string | null;
          ai_generated?: boolean;
          approved_by_user?: boolean;
          approved_at?: string | null;
          sent_at?: string | null;
          viewed_at?: string | null;
          accepted_at?: string | null;
          rejected_at?: string | null;
          rejection_reason?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      activities: {
        Row: {
          id: string;
          business_id: string;
          user_id: string;
          type: ActivityType;
          title: string;
          description: string | null;
          due_at: string | null;
          completed_at: string | null;
          is_completed: boolean;
          priority: ActivityPriority;
          related_proposal_id: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          business_id: string;
          user_id: string;
          type: ActivityType;
          title: string;
          description?: string | null;
          due_at?: string | null;
          completed_at?: string | null;
          is_completed?: boolean;
          priority?: ActivityPriority;
          related_proposal_id?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          business_id?: string;
          user_id?: string;
          type?: ActivityType;
          title?: string;
          description?: string | null;
          due_at?: string | null;
          completed_at?: string | null;
          is_completed?: boolean;
          priority?: ActivityPriority;
          related_proposal_id?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      services: {
        Row: {
          id: string;
          user_id: string;
          name: string;
          description: string | null;
          category: string | null;
          base_price: number | null;
          price_type: PriceType;
          is_active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          name: string;
          description?: string | null;
          category?: string | null;
          base_price?: number | null;
          price_type?: PriceType;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          name?: string;
          description?: string | null;
          category?: string | null;
          base_price?: number | null;
          price_type?: PriceType;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      ai_knowledge: {
        Row: {
          id: string;
          user_id: string;
          category: KnowledgeCategory;
          title: string;
          content: string;
          is_active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          category: KnowledgeCategory;
          title: string;
          content: string;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          category?: KnowledgeCategory;
          title?: string;
          content?: string;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      integration_settings: {
        Row: {
          id: string;
          user_id: string;
          provider: IntegrationProvider;
          is_active: boolean;
          config: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          provider: IntegrationProvider;
          is_active?: boolean;
          config?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          provider?: IntegrationProvider;
          is_active?: boolean;
          config?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      suppression_list: {
        Row: {
          id: string;
          user_id: string;
          identifier_type: SuppressionIdentifierType;
          identifier_value: string;
          reason: string | null;
          added_at: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          identifier_type: SuppressionIdentifierType;
          identifier_value: string;
          reason?: string | null;
          added_at?: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          identifier_type?: SuppressionIdentifierType;
          identifier_value?: string;
          reason?: string | null;
          added_at?: string;
          created_at?: string;
        };
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Enums: {
      crm_stage: CrmStage;
      verification_status: VerificationStatus;
      opportunity_level: OpportunityLevel;
      website_status: WebsiteStatus;
      search_status: SearchStatus;
      note_type: NoteType;
      permission_type: PermissionType;
      contact_channel: ContactChannel;
      conversation_mode: ConversationMode;
      conversation_status: ConversationStatus;
      message_direction: MessageDirection;
      message_content_type: MessageContentType;
      message_status: MessageStatus;
      ai_interaction_type: AiInteractionType;
      proposal_status: ProposalStatus;
      activity_type: ActivityType;
      activity_priority: ActivityPriority;
      price_type: PriceType;
      knowledge_category: KnowledgeCategory;
      integration_provider: IntegrationProvider;
      suppression_identifier_type: SuppressionIdentifierType;
    };
    Functions: Record<string, never>;
  };
};
