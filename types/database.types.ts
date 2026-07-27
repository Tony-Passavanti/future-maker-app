export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  graphql_public: {
    Tables: {
      [_ in never]: never
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      graphql: {
        Args: {
          extensions?: Json
          operationName?: string
          query?: string
          variables?: Json
        }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  public: {
    Tables: {
      accounts: {
        Row: {
          auth_user_id: string
          created_at: string
          email: string
          id: string
          timezone: string | null
          updated_at: string
        }
        Insert: {
          auth_user_id: string
          created_at?: string
          email: string
          id?: string
          timezone?: string | null
          updated_at?: string
        }
        Update: {
          auth_user_id?: string
          created_at?: string
          email?: string
          id?: string
          timezone?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      image_generation_requests: {
        Row: {
          id: string
          project_id: string | null
          pseudonym_id: string
          requested_at: string
        }
        Insert: {
          id?: string
          project_id?: string | null
          pseudonym_id: string
          requested_at?: string
        }
        Update: {
          id?: string
          project_id?: string | null
          pseudonym_id?: string
          requested_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "image_generation_requests_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "image_generation_requests_pseudonym_id_fkey"
            columns: ["pseudonym_id"]
            isOneToOne: false
            referencedRelation: "user_pseudonyms"
            referencedColumns: ["pseudonym_id"]
          },
        ]
      }
      ai_interactions: {
        Row: {
          created_at: string
          edit_delta: Json | null
          game_context: Json | null
          id: string
          input_tokens: number | null
          iteration_chain_id: string
          iteration_index: number
          latency_ms: number | null
          model: string
          output_tokens: number | null
          project_id: string | null
          prompt_complexity_score: number | null
          prompt_origin: Database["public"]["Enums"]["prompt_origin"]
          prompt_text: string | null
          pseudonym_id: string
          response_disposition:
            | Database["public"]["Enums"]["response_disposition"]
            | null
          response_text: string | null
          safety_flags: Json
          session_id: string | null
          time_to_prompt_ms: number | null
        }
        Insert: {
          created_at?: string
          edit_delta?: Json | null
          game_context?: Json | null
          id?: string
          input_tokens?: number | null
          iteration_chain_id: string
          iteration_index?: number
          latency_ms?: number | null
          model: string
          output_tokens?: number | null
          project_id?: string | null
          prompt_complexity_score?: number | null
          prompt_origin: Database["public"]["Enums"]["prompt_origin"]
          prompt_text?: string | null
          pseudonym_id: string
          response_disposition?:
            | Database["public"]["Enums"]["response_disposition"]
            | null
          response_text?: string | null
          safety_flags?: Json
          session_id?: string | null
          time_to_prompt_ms?: number | null
        }
        Update: {
          created_at?: string
          edit_delta?: Json | null
          game_context?: Json | null
          id?: string
          input_tokens?: number | null
          iteration_chain_id?: string
          iteration_index?: number
          latency_ms?: number | null
          model?: string
          output_tokens?: number | null
          project_id?: string | null
          prompt_complexity_score?: number | null
          prompt_origin?: Database["public"]["Enums"]["prompt_origin"]
          prompt_text?: string | null
          pseudonym_id?: string
          response_disposition?:
            | Database["public"]["Enums"]["response_disposition"]
            | null
          response_text?: string | null
          safety_flags?: Json
          session_id?: string | null
          time_to_prompt_ms?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "ai_interactions_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_interactions_pseudonym_id_fkey"
            columns: ["pseudonym_id"]
            isOneToOne: false
            referencedRelation: "user_pseudonyms"
            referencedColumns: ["pseudonym_id"]
          },
          {
            foreignKeyName: "ai_interactions_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      child_profiles: {
        Row: {
          account_id: string
          age_bracket: Database["public"]["Enums"]["age_bracket"]
          birth_year: number | null
          cohort_id: string | null
          created_at: string
          deleted_at: string | null
          display_name: string
          id: string
          learning_environment: Database["public"]["Enums"]["learning_environment"]
          platform_version_at_join: string | null
          prior_experience: Json
          skill_level_entry: Json | null
          updated_at: string
        }
        Insert: {
          account_id: string
          age_bracket: Database["public"]["Enums"]["age_bracket"]
          birth_year?: number | null
          cohort_id?: string | null
          created_at?: string
          deleted_at?: string | null
          display_name: string
          id?: string
          learning_environment?: Database["public"]["Enums"]["learning_environment"]
          platform_version_at_join?: string | null
          prior_experience?: Json
          skill_level_entry?: Json | null
          updated_at?: string
        }
        Update: {
          account_id?: string
          age_bracket?: Database["public"]["Enums"]["age_bracket"]
          birth_year?: number | null
          cohort_id?: string | null
          created_at?: string
          deleted_at?: string | null
          display_name?: string
          id?: string
          learning_environment?: Database["public"]["Enums"]["learning_environment"]
          platform_version_at_join?: string | null
          prior_experience?: Json
          skill_level_entry?: Json | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "child_profiles_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      consent_records: {
        Row: {
          account_id: string
          child_profile_id: string | null
          created_at: string
          granted_at: string
          id: string
          ip_address_hash: string | null
          mechanism: Database["public"]["Enums"]["consent_mechanism"]
          notes: Json | null
          policy_version: string
          revoked_at: string | null
          scopes: string[]
          user_agent: string | null
        }
        Insert: {
          account_id: string
          child_profile_id?: string | null
          created_at?: string
          granted_at?: string
          id?: string
          ip_address_hash?: string | null
          mechanism: Database["public"]["Enums"]["consent_mechanism"]
          notes?: Json | null
          policy_version: string
          revoked_at?: string | null
          scopes: string[]
          user_agent?: string | null
        }
        Update: {
          account_id?: string
          child_profile_id?: string | null
          created_at?: string
          granted_at?: string
          id?: string
          ip_address_hash?: string | null
          mechanism?: Database["public"]["Enums"]["consent_mechanism"]
          notes?: Json | null
          policy_version?: string
          revoked_at?: string | null
          scopes?: string[]
          user_agent?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "consent_records_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "consent_records_child_profile_id_fkey"
            columns: ["child_profile_id"]
            isOneToOne: false
            referencedRelation: "child_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      consent_scope_catalog: {
        Row: {
          created_at: string
          description: string
          display_name: string
          policy_version: string
          required_for: string | null
          scope_key: string
        }
        Insert: {
          created_at?: string
          description: string
          display_name: string
          policy_version: string
          required_for?: string | null
          scope_key: string
        }
        Update: {
          created_at?: string
          description?: string
          display_name?: string
          policy_version?: string
          required_for?: string | null
          scope_key?: string
        }
        Relationships: []
      }
      data_access_log: {
        Row: {
          action: string
          actor_id: string
          actor_type: string
          at: string
          id: number
          reason: string | null
          records_touched: number | null
          target_pseudonym_id: string | null
          target_table: string
        }
        Insert: {
          action: string
          actor_id: string
          actor_type: string
          at?: string
          id?: number
          reason?: string | null
          records_touched?: number | null
          target_pseudonym_id?: string | null
          target_table: string
        }
        Update: {
          action?: string
          actor_id?: string
          actor_type?: string
          at?: string
          id?: number
          reason?: string | null
          records_touched?: number | null
          target_pseudonym_id?: string | null
          target_table?: string
        }
        Relationships: []
      }
      data_requests: {
        Row: {
          account_id: string
          child_profile_id: string | null
          completed_at: string | null
          id: string
          notes: string | null
          request_type: Database["public"]["Enums"]["data_request_type"]
          requested_at: string
          status: Database["public"]["Enums"]["data_request_status"]
        }
        Insert: {
          account_id: string
          child_profile_id?: string | null
          completed_at?: string | null
          id?: string
          notes?: string | null
          request_type: Database["public"]["Enums"]["data_request_type"]
          requested_at?: string
          status?: Database["public"]["Enums"]["data_request_status"]
        }
        Update: {
          account_id?: string
          child_profile_id?: string | null
          completed_at?: string | null
          id?: string
          notes?: string | null
          request_type?: Database["public"]["Enums"]["data_request_type"]
          requested_at?: string
          status?: Database["public"]["Enums"]["data_request_status"]
        }
        Relationships: [
          {
            foreignKeyName: "data_requests_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "data_requests_child_profile_id_fkey"
            columns: ["child_profile_id"]
            isOneToOne: false
            referencedRelation: "child_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      events: {
        Row: {
          consent_scope: string[]
          device_context: Json
          event_id: string
          event_type: string
          ingested_at: string
          occurred_at: string
          payload: Json
          platform_version: string | null
          pseudonym_id: string
          ref_id: string | null
          ref_table: string | null
          schema_version: number
          session_id: string | null
          user_age_bracket: Database["public"]["Enums"]["age_bracket"]
        }
        Insert: {
          consent_scope: string[]
          device_context?: Json
          event_id?: string
          event_type: string
          ingested_at?: string
          occurred_at: string
          payload?: Json
          platform_version?: string | null
          pseudonym_id: string
          ref_id?: string | null
          ref_table?: string | null
          schema_version?: number
          session_id?: string | null
          user_age_bracket: Database["public"]["Enums"]["age_bracket"]
        }
        Update: {
          consent_scope?: string[]
          device_context?: Json
          event_id?: string
          event_type?: string
          ingested_at?: string
          occurred_at?: string
          payload?: Json
          platform_version?: string | null
          pseudonym_id?: string
          ref_id?: string | null
          ref_table?: string | null
          schema_version?: number
          session_id?: string | null
          user_age_bracket?: Database["public"]["Enums"]["age_bracket"]
        }
        Relationships: [
          {
            foreignKeyName: "events_pseudonym_id_fkey"
            columns: ["pseudonym_id"]
            isOneToOne: false
            referencedRelation: "user_pseudonyms"
            referencedColumns: ["pseudonym_id"]
          },
          {
            foreignKeyName: "events_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      game_document_versions: {
        Row: {
          created_at: string
          document: Json
          game_document_id: string
          id: string
          saved_by_pseudonym_id: string
          version: number
        }
        Insert: {
          created_at?: string
          document: Json
          game_document_id: string
          id?: string
          saved_by_pseudonym_id: string
          version: number
        }
        Update: {
          created_at?: string
          document?: Json
          game_document_id?: string
          id?: string
          saved_by_pseudonym_id?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "game_document_versions_game_document_id_fkey"
            columns: ["game_document_id"]
            isOneToOne: false
            referencedRelation: "game_documents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "game_document_versions_saved_by_pseudonym_id_fkey"
            columns: ["saved_by_pseudonym_id"]
            isOneToOne: false
            referencedRelation: "user_pseudonyms"
            referencedColumns: ["pseudonym_id"]
          },
        ]
      }
      game_documents: {
        Row: {
          created_at: string
          current_version_id: string | null
          id: string
          project_id: string
          schema_version: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          current_version_id?: string | null
          id?: string
          project_id: string
          schema_version: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          current_version_id?: string | null
          id?: string
          project_id?: string
          schema_version?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "game_documents_current_version_id_fkey"
            columns: ["current_version_id"]
            isOneToOne: false
            referencedRelation: "game_document_versions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "game_documents_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: true
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      project_components: {
        Row: {
          ai_attribution: Database["public"]["Enums"]["ai_attribution"]
          component_type: Database["public"]["Enums"]["component_type"]
          created_at: string
          id: string
          metadata: Json
          project_id: string
        }
        Insert: {
          ai_attribution: Database["public"]["Enums"]["ai_attribution"]
          component_type: Database["public"]["Enums"]["component_type"]
          created_at?: string
          id?: string
          metadata?: Json
          project_id: string
        }
        Update: {
          ai_attribution?: Database["public"]["Enums"]["ai_attribution"]
          component_type?: Database["public"]["Enums"]["component_type"]
          created_at?: string
          id?: string
          metadata?: Json
          project_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "project_components_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      project_snapshots: {
        Row: {
          created_at: string
          game_state: Json
          id: string
          project_id: string
          triggered_by: string | null
          version: number
        }
        Insert: {
          created_at?: string
          game_state: Json
          id?: string
          project_id: string
          triggered_by?: string | null
          version: number
        }
        Update: {
          created_at?: string
          game_state?: Json
          id?: string
          project_id?: string
          triggered_by?: string | null
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "project_snapshots_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      projects: {
        Row: {
          completed_at: string | null
          completion_status: Database["public"]["Enums"]["completion_status"]
          created_at: string
          genre: Database["public"]["Enums"]["project_genre"]
          game_state: Json
          id: string
          iteration_count: number
          last_edited_at: string
          name: string
          pseudonym_id: string
          status: Database["public"]["Enums"]["project_status"]
          template_id: string | null
          total_active_build_ms: number
        }
        Insert: {
          completed_at?: string | null
          completion_status?: Database["public"]["Enums"]["completion_status"]
          created_at?: string
          genre?: Database["public"]["Enums"]["project_genre"]
          game_state?: Json
          id?: string
          iteration_count?: number
          last_edited_at?: string
          name: string
          pseudonym_id: string
          status?: Database["public"]["Enums"]["project_status"]
          template_id?: string | null
          total_active_build_ms?: number
        }
        Update: {
          completed_at?: string | null
          completion_status?: Database["public"]["Enums"]["completion_status"]
          created_at?: string
          genre?: Database["public"]["Enums"]["project_genre"]
          game_state?: Json
          id?: string
          iteration_count?: number
          last_edited_at?: string
          name?: string
          pseudonym_id?: string
          status?: Database["public"]["Enums"]["project_status"]
          template_id?: string | null
          total_active_build_ms?: number
        }
        Relationships: [
          {
            foreignKeyName: "projects_pseudonym_id_fkey"
            columns: ["pseudonym_id"]
            isOneToOne: false
            referencedRelation: "user_pseudonyms"
            referencedColumns: ["pseudonym_id"]
          },
        ]
      }
      safety_events: {
        Row: {
          ai_interaction_id: string | null
          child_next_action: Database["public"]["Enums"]["child_next_action"]
          created_at: string
          false_positive_flag: boolean
          guardrail_type: Database["public"]["Enums"]["guardrail_type"]
          id: string
          layer: string
          pseudonym_id: string
          session_id: string | null
          severity: Database["public"]["Enums"]["safety_severity"]
          system_response: string | null
          trigger_content_encrypted: string | null
          trigger_content_hash: string | null
        }
        Insert: {
          ai_interaction_id?: string | null
          child_next_action?: Database["public"]["Enums"]["child_next_action"]
          created_at?: string
          false_positive_flag?: boolean
          guardrail_type: Database["public"]["Enums"]["guardrail_type"]
          id?: string
          layer: string
          pseudonym_id: string
          session_id?: string | null
          severity: Database["public"]["Enums"]["safety_severity"]
          system_response?: string | null
          trigger_content_encrypted?: string | null
          trigger_content_hash?: string | null
        }
        Update: {
          ai_interaction_id?: string | null
          child_next_action?: Database["public"]["Enums"]["child_next_action"]
          created_at?: string
          false_positive_flag?: boolean
          guardrail_type?: Database["public"]["Enums"]["guardrail_type"]
          id?: string
          layer?: string
          pseudonym_id?: string
          session_id?: string | null
          severity?: Database["public"]["Enums"]["safety_severity"]
          system_response?: string | null
          trigger_content_encrypted?: string | null
          trigger_content_hash?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "safety_events_ai_interaction_id_fkey"
            columns: ["ai_interaction_id"]
            isOneToOne: false
            referencedRelation: "ai_interactions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "safety_events_pseudonym_id_fkey"
            columns: ["pseudonym_id"]
            isOneToOne: false
            referencedRelation: "user_pseudonyms"
            referencedColumns: ["pseudonym_id"]
          },
          {
            foreignKeyName: "safety_events_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      sessions: {
        Row: {
          active_duration_ms: number | null
          device_context: Json
          drop_off_action: string | null
          ended_at: string | null
          id: string
          idle_duration_ms: number | null
          platform_version: string | null
          project_id: string | null
          pseudonym_id: string
          re_engagement_trigger: string | null
          started_at: string
        }
        Insert: {
          active_duration_ms?: number | null
          device_context?: Json
          drop_off_action?: string | null
          ended_at?: string | null
          id?: string
          idle_duration_ms?: number | null
          platform_version?: string | null
          project_id?: string | null
          pseudonym_id: string
          re_engagement_trigger?: string | null
          started_at?: string
        }
        Update: {
          active_duration_ms?: number | null
          device_context?: Json
          drop_off_action?: string | null
          ended_at?: string | null
          id?: string
          idle_duration_ms?: number | null
          platform_version?: string | null
          project_id?: string | null
          pseudonym_id?: string
          re_engagement_trigger?: string | null
          started_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "sessions_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sessions_pseudonym_id_fkey"
            columns: ["pseudonym_id"]
            isOneToOne: false
            referencedRelation: "user_pseudonyms"
            referencedColumns: ["pseudonym_id"]
          },
        ]
      }
      user_pseudonyms: {
        Row: {
          child_profile_id: string
          created_at: string
          pseudonym_id: string
        }
        Insert: {
          child_profile_id: string
          created_at?: string
          pseudonym_id?: string
        }
        Update: {
          child_profile_id?: string
          created_at?: string
          pseudonym_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_pseudonyms_child_profile_id_fkey"
            columns: ["child_profile_id"]
            isOneToOne: true
            referencedRelation: "child_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      create_starter_project_with_document: {
        Args: {
          p_document: Json
          p_genre: Database["public"]["Enums"]["project_genre"]
          p_name: string
          p_pseudonym_id: string
          p_schema_version: string
          p_template_id: string
        }
        Returns: {
          game_document_id: string
          project_id: string
          version: number
          version_id: string
        }[]
      }
      custom_access_token_hook: { Args: { event: Json }; Returns: Json }
      reserve_image_generation_request: {
        Args: {
          p_limit?: number
          p_project_id: string
          p_pseudonym_id: string
          p_window?: string
        }
        Returns: boolean
      }
      save_game_document_version: {
        Args: {
          p_document: Json
          p_expected_version_id: string | null
          p_project_id: string
          p_pseudonym_id: string
          p_schema_version: string
        }
        Returns: {
          game_document_id: string
          version: number
          version_id: string
        }[]
      }
      log_ai_interaction_event: {
        Args: {
          p_consent_scope: string[]
          p_detail_id: string
          p_edit_delta: Json | null
          p_event_type: string
          p_game_context: Json | null
          p_input_tokens: number | null
          p_iteration_chain_id: string
          p_iteration_index: number
          p_latency_ms: number | null
          p_model: string
          p_occurred_at: string
          p_output_tokens: number | null
          p_payload: Json
          p_project_id: string | null
          p_prompt_complexity_score: number | null
          p_prompt_origin: Database["public"]["Enums"]["prompt_origin"]
          p_prompt_text: string | null
          p_pseudonym_id: string
          p_response_disposition:
            | Database["public"]["Enums"]["response_disposition"]
            | null
          p_response_text: string | null
          p_safety_flags: Json
          p_session_id: string | null
          p_time_to_prompt_ms: number | null
          p_user_age_bracket: Database["public"]["Enums"]["age_bracket"]
        }
        Returns: string
      }
      log_safety_event: {
        Args: {
          p_child_next_action: Database["public"]["Enums"]["child_next_action"]
          p_consent_scope: string[]
          p_detail_id: string
          p_event_type: string
          p_false_positive_flag: boolean
          p_guardrail_type: Database["public"]["Enums"]["guardrail_type"]
          p_layer: string
          p_occurred_at: string
          p_payload: Json
          p_pseudonym_id: string
          p_session_id: string | null
          p_severity: Database["public"]["Enums"]["safety_severity"]
          p_system_response: string | null
          p_trigger_content_encrypted: string | null
          p_trigger_content_hash: string | null
          p_user_age_bracket: Database["public"]["Enums"]["age_bracket"]
        }
        Returns: string
      }
      list_admin_safety_session_ids: {
        Args: { p_session_ids: string[] }
        Returns: { session_id: string }[]
      }
      save_chatty_edit_event: {
        Args: {
          p_ai_interaction_project_id: string
          p_consent_scope: string[]
          p_detail_id: string
          p_edit_delta: Json | null
          p_event_type: string
          p_game_context: Json | null
          p_game_state: Json
          p_input_tokens: number | null
          p_iteration_chain_id: string
          p_iteration_index: number
          p_latency_ms: number | null
          p_model: string
          p_occurred_at: string
          p_output_tokens: number | null
          p_payload: Json
          p_project_id: string
          p_prompt_complexity_score: number | null
          p_prompt_origin: Database["public"]["Enums"]["prompt_origin"]
          p_prompt_text: string | null
          p_pseudonym_id: string
          p_response_disposition:
            | Database["public"]["Enums"]["response_disposition"]
            | null
          p_response_text: string | null
          p_safety_flags: Json
          p_session_id: string | null
          p_time_to_prompt_ms: number | null
          p_user_age_bracket: Database["public"]["Enums"]["age_bracket"]
        }
        Returns: string
      }
    }
    Enums: {
      age_bracket: "7-9" | "10-12" | "13+"
      ai_attribution: "manual" | "ai" | "hybrid"
      child_next_action:
        | "rephrased"
        | "abandoned"
        | "workaround_attempt"
        | "continued_normally"
        | "unknown"
      completion_status: "in_progress" | "completed" | "published" | "abandoned"
      component_type:
        | "sprite"
        | "scene"
        | "logic_block"
        | "sound"
        | "interaction"
        | "asset_image"
        | "other"
      consent_mechanism:
        | "email_verify"
        | "credit_card"
        | "signed_form"
        | "knowledge_based_auth"
      data_request_status: "pending" | "in_progress" | "completed" | "rejected"
      data_request_type: "export" | "delete" | "rectify"
      guardrail_type: "input_filter" | "output_validation" | "system_prompt"
      learning_environment:
        | "homeschool"
        | "public_school"
        | "private_school"
        | "after_school_program"
        | "other"
        | "not_specified"
      project_genre:
        | "platformer"
        | "top_down"
        | "puzzle"
        | "story"
        | "freeform"
        | "other"
      project_status: "draft" | "active" | "archived"
      prompt_origin: "free_form" | "template" | "suggestion_modified"
      response_disposition:
        | "accepted"
        | "edited"
        | "rejected"
        | "unsupported"
        | "rate_limited"
      safety_severity: "info" | "warning" | "block"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {
      age_bracket: ["7-9", "10-12", "13+"],
      ai_attribution: ["manual", "ai", "hybrid"],
      child_next_action: [
        "rephrased",
        "abandoned",
        "workaround_attempt",
        "continued_normally",
        "unknown",
      ],
      completion_status: ["in_progress", "completed", "published", "abandoned"],
      component_type: [
        "sprite",
        "scene",
        "logic_block",
        "sound",
        "interaction",
        "asset_image",
        "other",
      ],
      consent_mechanism: [
        "email_verify",
        "credit_card",
        "signed_form",
        "knowledge_based_auth",
      ],
      data_request_status: ["pending", "in_progress", "completed", "rejected"],
      data_request_type: ["export", "delete", "rectify"],
      guardrail_type: ["input_filter", "output_validation", "system_prompt"],
      learning_environment: [
        "homeschool",
        "public_school",
        "private_school",
        "after_school_program",
        "other",
        "not_specified",
      ],
      project_genre: [
        "platformer",
        "top_down",
        "puzzle",
        "story",
        "freeform",
        "other",
      ],
      project_status: ["draft", "active", "archived"],
      prompt_origin: ["free_form", "template", "suggestion_modified"],
      response_disposition: [
        "accepted",
        "edited",
        "rejected",
        "unsupported",
        "rate_limited",
      ],
      safety_severity: ["info", "warning", "block"],
    },
  },
} as const
