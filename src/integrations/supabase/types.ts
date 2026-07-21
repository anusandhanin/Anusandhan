export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      achievements: {
        Row: {
          created_at: string
          description: string | null
          icon: string | null
          id: string
          name: string
          slug: string
          target_value: number
          xp_reward: number
        }
        Insert: {
          created_at?: string
          description?: string | null
          icon?: string | null
          id?: string
          name: string
          slug: string
          target_value?: number
          xp_reward?: number
        }
        Update: {
          created_at?: string
          description?: string | null
          icon?: string | null
          id?: string
          name?: string
          slug?: string
          target_value?: number
          xp_reward?: number
        }
        Relationships: []
      }
      admin_feature_flags: {
        Row: {
          created_at: string
          description: string | null
          enabled: boolean
          key: string
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          created_at?: string
          description?: string | null
          enabled?: boolean
          key: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          created_at?: string
          description?: string | null
          enabled?: boolean
          key?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      admin_impersonation_sessions: {
        Row: {
          actor_id: string
          ended_at: string | null
          id: string
          ip: string | null
          reason: string | null
          started_at: string
          target_id: string
          user_agent: string | null
        }
        Insert: {
          actor_id: string
          ended_at?: string | null
          id?: string
          ip?: string | null
          reason?: string | null
          started_at?: string
          target_id: string
          user_agent?: string | null
        }
        Update: {
          actor_id?: string
          ended_at?: string | null
          id?: string
          ip?: string | null
          reason?: string | null
          started_at?: string
          target_id?: string
          user_agent?: string | null
        }
        Relationships: []
      }
      admin_invitations: {
        Row: {
          accepted_at: string | null
          accepted_by: string | null
          created_at: string
          email: string
          expires_at: string
          id: string
          invited_by: string | null
          role: Database["public"]["Enums"]["app_role"]
          status: string
          token: string
        }
        Insert: {
          accepted_at?: string | null
          accepted_by?: string | null
          created_at?: string
          email: string
          expires_at?: string
          id?: string
          invited_by?: string | null
          role: Database["public"]["Enums"]["app_role"]
          status?: string
          token: string
        }
        Update: {
          accepted_at?: string | null
          accepted_by?: string | null
          created_at?: string
          email?: string
          expires_at?: string
          id?: string
          invited_by?: string | null
          role?: Database["public"]["Enums"]["app_role"]
          status?: string
          token?: string
        }
        Relationships: []
      }
      admin_known_devices: {
        Row: {
          fingerprint_hash: string
          first_seen_at: string
          id: string
          ip_hint: string | null
          last_seen_at: string
          user_agent_summary: string | null
          user_id: string
        }
        Insert: {
          fingerprint_hash: string
          first_seen_at?: string
          id?: string
          ip_hint?: string | null
          last_seen_at?: string
          user_agent_summary?: string | null
          user_id: string
        }
        Update: {
          fingerprint_hash?: string
          first_seen_at?: string
          id?: string
          ip_hint?: string | null
          last_seen_at?: string
          user_agent_summary?: string | null
          user_id?: string
        }
        Relationships: []
      }
      admin_mfa_status: {
        Row: {
          enrolled: boolean
          factor_count: number
          first_enrolled_at: string | null
          last_verified_at: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          enrolled?: boolean
          factor_count?: number
          first_enrolled_at?: string | null
          last_verified_at?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          enrolled?: boolean
          factor_count?: number
          first_enrolled_at?: string | null
          last_verified_at?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      admin_notifications: {
        Row: {
          body: string
          category: string
          channel: string
          created_at: string
          email_dispatched_at: string | null
          email_status: string | null
          id: string
          metadata: Json
          read_at: string | null
          subject: string
          user_id: string
        }
        Insert: {
          body: string
          category: string
          channel?: string
          created_at?: string
          email_dispatched_at?: string | null
          email_status?: string | null
          id?: string
          metadata?: Json
          read_at?: string | null
          subject: string
          user_id: string
        }
        Update: {
          body?: string
          category?: string
          channel?: string
          created_at?: string
          email_dispatched_at?: string | null
          email_status?: string | null
          id?: string
          metadata?: Json
          read_at?: string | null
          subject?: string
          user_id?: string
        }
        Relationships: []
      }
      admin_security_events: {
        Row: {
          actor_email: string | null
          actor_id: string | null
          capability: string | null
          created_at: string
          detail: Json
          event_type: string
          id: string
          ip: string | null
          user_agent: string | null
        }
        Insert: {
          actor_email?: string | null
          actor_id?: string | null
          capability?: string | null
          created_at?: string
          detail?: Json
          event_type: string
          id?: string
          ip?: string | null
          user_agent?: string | null
        }
        Update: {
          actor_email?: string | null
          actor_id?: string | null
          capability?: string | null
          created_at?: string
          detail?: Json
          event_type?: string
          id?: string
          ip?: string | null
          user_agent?: string | null
        }
        Relationships: []
      }
      admin_session_revocations: {
        Row: {
          actor_id: string
          created_at: string
          id: string
          ip: string | null
          reason: string | null
          scope: string
          session_id: string | null
          target_id: string
          user_agent: string | null
        }
        Insert: {
          actor_id: string
          created_at?: string
          id?: string
          ip?: string | null
          reason?: string | null
          scope: string
          session_id?: string | null
          target_id: string
          user_agent?: string | null
        }
        Update: {
          actor_id?: string
          created_at?: string
          id?: string
          ip?: string | null
          reason?: string | null
          scope?: string
          session_id?: string | null
          target_id?: string
          user_agent?: string | null
        }
        Relationships: []
      }
      admin_step_up_verifications: {
        Row: {
          consumed_at: string | null
          expires_at: string
          id: string
          ip: string | null
          method: string
          user_agent: string | null
          user_id: string
          verified_at: string
        }
        Insert: {
          consumed_at?: string | null
          expires_at?: string
          id?: string
          ip?: string | null
          method: string
          user_agent?: string | null
          user_id: string
          verified_at?: string
        }
        Update: {
          consumed_at?: string | null
          expires_at?: string
          id?: string
          ip?: string | null
          method?: string
          user_agent?: string | null
          user_id?: string
          verified_at?: string
        }
        Relationships: []
      }
      agent_job_events: {
        Row: {
          created_at: string
          id: string
          job_id: string
          kind: string
          message: string | null
          payload: Json | null
          step: string | null
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          job_id: string
          kind: string
          message?: string | null
          payload?: Json | null
          step?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          job_id?: string
          kind?: string
          message?: string | null
          payload?: Json | null
          step?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "agent_job_events_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "agent_jobs"
            referencedColumns: ["id"]
          },
        ]
      }
      agent_jobs: {
        Row: {
          completed_at: string | null
          created_at: string
          current_step: string | null
          current_step_index: number
          duration_ms: number | null
          error: Json | null
          eta: string | null
          id: string
          input: Json
          lease_expires_at: string | null
          lease_owner: string | null
          max_retries: number
          metrics: Json
          output: Json | null
          output_link: string | null
          priority: number
          progress: number
          retry_count: number
          scheduled_for: string
          started_at: string | null
          state: Json
          status: string
          title: string
          tokens_used: number
          total_steps: number
          updated_at: string
          user_id: string
          workflow: string
        }
        Insert: {
          completed_at?: string | null
          created_at?: string
          current_step?: string | null
          current_step_index?: number
          duration_ms?: number | null
          error?: Json | null
          eta?: string | null
          id?: string
          input?: Json
          lease_expires_at?: string | null
          lease_owner?: string | null
          max_retries?: number
          metrics?: Json
          output?: Json | null
          output_link?: string | null
          priority?: number
          progress?: number
          retry_count?: number
          scheduled_for?: string
          started_at?: string | null
          state?: Json
          status?: string
          title: string
          tokens_used?: number
          total_steps?: number
          updated_at?: string
          user_id: string
          workflow: string
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          current_step?: string | null
          current_step_index?: number
          duration_ms?: number | null
          error?: Json | null
          eta?: string | null
          id?: string
          input?: Json
          lease_expires_at?: string | null
          lease_owner?: string | null
          max_retries?: number
          metrics?: Json
          output?: Json | null
          output_link?: string | null
          priority?: number
          progress?: number
          retry_count?: number
          scheduled_for?: string
          started_at?: string | null
          state?: Json
          status?: string
          title?: string
          tokens_used?: number
          total_steps?: number
          updated_at?: string
          user_id?: string
          workflow?: string
        }
        Relationships: []
      }
      ai_flashcard_decks: {
        Row: {
          created_at: string
          description: string | null
          favorite: boolean
          folder_id: string | null
          id: string
          pinned: boolean
          review_count: number
          settings: Json
          source_meta: Json
          source_type: string
          subject: string | null
          title: string
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          description?: string | null
          favorite?: boolean
          folder_id?: string | null
          id?: string
          pinned?: boolean
          review_count?: number
          settings?: Json
          source_meta?: Json
          source_type?: string
          subject?: string | null
          title: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          description?: string | null
          favorite?: boolean
          folder_id?: string | null
          id?: string
          pinned?: boolean
          review_count?: number
          settings?: Json
          source_meta?: Json
          source_type?: string
          subject?: string | null
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_flashcard_decks_folder_id_fkey"
            columns: ["folder_id"]
            isOneToOne: false
            referencedRelation: "ai_flashcard_folders"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_flashcard_folders: {
        Row: {
          color: string | null
          created_at: string
          icon: string | null
          id: string
          name: string
          updated_at: string
          user_id: string
        }
        Insert: {
          color?: string | null
          created_at?: string
          icon?: string | null
          id?: string
          name: string
          updated_at?: string
          user_id: string
        }
        Update: {
          color?: string | null
          created_at?: string
          icon?: string | null
          id?: string
          name?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      ai_flashcard_reviews: {
        Row: {
          card_id: string
          correct_count: number
          created_at: string
          deck_id: string
          difficulty: number
          ease: number
          id: string
          incorrect_count: number
          interval_days: number
          last_rating: string | null
          last_reviewed_at: string | null
          level: string
          next_review_at: string | null
          repetitions: number
          retention: number
          stability: number
          status: string
          time_spent_seconds: number
          updated_at: string
          user_id: string
        }
        Insert: {
          card_id: string
          correct_count?: number
          created_at?: string
          deck_id: string
          difficulty?: number
          ease?: number
          id?: string
          incorrect_count?: number
          interval_days?: number
          last_rating?: string | null
          last_reviewed_at?: string | null
          level?: string
          next_review_at?: string | null
          repetitions?: number
          retention?: number
          stability?: number
          status?: string
          time_spent_seconds?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          card_id?: string
          correct_count?: number
          created_at?: string
          deck_id?: string
          difficulty?: number
          ease?: number
          id?: string
          incorrect_count?: number
          interval_days?: number
          last_rating?: string | null
          last_reviewed_at?: string | null
          level?: string
          next_review_at?: string | null
          repetitions?: number
          retention?: number
          stability?: number
          status?: string
          time_spent_seconds?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_flashcard_reviews_card_id_fkey"
            columns: ["card_id"]
            isOneToOne: false
            referencedRelation: "ai_flashcards"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_flashcard_reviews_deck_id_fkey"
            columns: ["deck_id"]
            isOneToOne: false
            referencedRelation: "ai_flashcard_decks"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_flashcards: {
        Row: {
          back: string
          card_type: string
          created_at: string
          deck_id: string
          difficulty: string
          formula: string | null
          front: string
          hint: string | null
          id: string
          image_url: string | null
          sort_order: number
          source_id: string | null
          source_ref: Json
          source_type: string
          updated_at: string
          user_id: string
        }
        Insert: {
          back: string
          card_type?: string
          created_at?: string
          deck_id: string
          difficulty?: string
          formula?: string | null
          front: string
          hint?: string | null
          id?: string
          image_url?: string | null
          sort_order?: number
          source_id?: string | null
          source_ref?: Json
          source_type?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          back?: string
          card_type?: string
          created_at?: string
          deck_id?: string
          difficulty?: string
          formula?: string | null
          front?: string
          hint?: string | null
          id?: string
          image_url?: string | null
          sort_order?: number
          source_id?: string | null
          source_ref?: Json
          source_type?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_flashcards_deck_id_fkey"
            columns: ["deck_id"]
            isOneToOne: false
            referencedRelation: "ai_flashcard_decks"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_generated_quizzes: {
        Row: {
          attachments: Json
          created_at: string
          folder_id: string | null
          id: string
          pinned: boolean
          questions: Json
          settings: Json
          source_content: string | null
          source_type: string
          status: string
          title: string
          updated_at: string
          user_id: string
        }
        Insert: {
          attachments?: Json
          created_at?: string
          folder_id?: string | null
          id?: string
          pinned?: boolean
          questions?: Json
          settings?: Json
          source_content?: string | null
          source_type?: string
          status?: string
          title: string
          updated_at?: string
          user_id: string
        }
        Update: {
          attachments?: Json
          created_at?: string
          folder_id?: string | null
          id?: string
          pinned?: boolean
          questions?: Json
          settings?: Json
          source_content?: string | null
          source_type?: string
          status?: string
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_generated_quizzes_folder_id_fkey"
            columns: ["folder_id"]
            isOneToOne: false
            referencedRelation: "ai_quiz_folders"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_note_folders: {
        Row: {
          color: string | null
          created_at: string
          id: string
          name: string
          updated_at: string
          user_id: string
        }
        Insert: {
          color?: string | null
          created_at?: string
          id?: string
          name: string
          updated_at?: string
          user_id: string
        }
        Update: {
          color?: string | null
          created_at?: string
          id?: string
          name?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      ai_notes: {
        Row: {
          ai_model: string | null
          content: string
          created_at: string
          favorited: boolean
          folder_id: string | null
          format: string
          id: string
          last_opened_at: string | null
          metadata: Json
          pinned: boolean
          reading_time_minutes: number | null
          source_files: Json
          subject: string | null
          tags: string[]
          title: string
          topic: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          ai_model?: string | null
          content?: string
          created_at?: string
          favorited?: boolean
          folder_id?: string | null
          format?: string
          id?: string
          last_opened_at?: string | null
          metadata?: Json
          pinned?: boolean
          reading_time_minutes?: number | null
          source_files?: Json
          subject?: string | null
          tags?: string[]
          title?: string
          topic?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          ai_model?: string | null
          content?: string
          created_at?: string
          favorited?: boolean
          folder_id?: string | null
          format?: string
          id?: string
          last_opened_at?: string | null
          metadata?: Json
          pinned?: boolean
          reading_time_minutes?: number | null
          source_files?: Json
          subject?: string | null
          tags?: string[]
          title?: string
          topic?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_notes_folder_id_fkey"
            columns: ["folder_id"]
            isOneToOne: false
            referencedRelation: "ai_note_folders"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_quiz_attempts: {
        Row: {
          accuracy: number | null
          answers: Json
          completed_at: string | null
          correct_count: number | null
          created_at: string
          current_index: number
          flagged: Json
          id: string
          quiz_id: string
          score: number | null
          status: string
          time_taken_seconds: number
          total_count: number | null
          updated_at: string
          user_id: string
        }
        Insert: {
          accuracy?: number | null
          answers?: Json
          completed_at?: string | null
          correct_count?: number | null
          created_at?: string
          current_index?: number
          flagged?: Json
          id?: string
          quiz_id: string
          score?: number | null
          status?: string
          time_taken_seconds?: number
          total_count?: number | null
          updated_at?: string
          user_id: string
        }
        Update: {
          accuracy?: number | null
          answers?: Json
          completed_at?: string | null
          correct_count?: number | null
          created_at?: string
          current_index?: number
          flagged?: Json
          id?: string
          quiz_id?: string
          score?: number | null
          status?: string
          time_taken_seconds?: number
          total_count?: number | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_quiz_attempts_quiz_id_fkey"
            columns: ["quiz_id"]
            isOneToOne: false
            referencedRelation: "ai_generated_quizzes"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_quiz_folders: {
        Row: {
          color: string | null
          created_at: string
          id: string
          name: string
          updated_at: string
          user_id: string
        }
        Insert: {
          color?: string | null
          created_at?: string
          id?: string
          name: string
          updated_at?: string
          user_id: string
        }
        Update: {
          color?: string | null
          created_at?: string
          id?: string
          name?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      ai_quiz_generations: {
        Row: {
          created_at: string
          difficulty: string
          generated_quiz_id: string | null
          id: string
          payload: Json | null
          question_count: number
          status: string
          topic: string
          user_id: string
        }
        Insert: {
          created_at?: string
          difficulty?: string
          generated_quiz_id?: string | null
          id?: string
          payload?: Json | null
          question_count?: number
          status?: string
          topic: string
          user_id: string
        }
        Update: {
          created_at?: string
          difficulty?: string
          generated_quiz_id?: string | null
          id?: string
          payload?: Json | null
          question_count?: number
          status?: string
          topic?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_quiz_generations_generated_quiz_id_fkey"
            columns: ["generated_quiz_id"]
            isOneToOne: false
            referencedRelation: "quizzes"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_response_ratings: {
        Row: {
          created_at: string
          id: string
          metadata: Json
          rating: number
          reason: string | null
          ref_id: string | null
          surface: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          metadata?: Json
          rating: number
          reason?: string | null
          ref_id?: string | null
          surface: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          metadata?: Json
          rating?: number
          reason?: string | null
          ref_id?: string | null
          surface?: string
          user_id?: string
        }
        Relationships: []
      }
      ai_tutor_messages: {
        Row: {
          attachments: Json
          content: string
          created_at: string
          id: string
          metadata: Json
          role: string
          session_id: string
          user_id: string
        }
        Insert: {
          attachments?: Json
          content: string
          created_at?: string
          id?: string
          metadata?: Json
          role: string
          session_id: string
          user_id: string
        }
        Update: {
          attachments?: Json
          content?: string
          created_at?: string
          id?: string
          metadata?: Json
          role?: string
          session_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_tutor_messages_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "ai_tutor_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_tutor_sessions: {
        Row: {
          created_at: string
          id: string
          subject_id: string | null
          title: string
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          subject_id?: string | null
          title?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          subject_id?: string | null
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_tutor_sessions_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["id"]
          },
        ]
      }
      answer_confidence: {
        Row: {
          attempt_id: string | null
          confidence: string
          created_at: string
          id: string
          question_id: string | null
          user_id: string
          was_correct: boolean
        }
        Insert: {
          attempt_id?: string | null
          confidence: string
          created_at?: string
          id?: string
          question_id?: string | null
          user_id: string
          was_correct: boolean
        }
        Update: {
          attempt_id?: string | null
          confidence?: string
          created_at?: string
          id?: string
          question_id?: string | null
          user_id?: string
          was_correct?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "answer_confidence_attempt_id_fkey"
            columns: ["attempt_id"]
            isOneToOne: false
            referencedRelation: "quiz_attempts"
            referencedColumns: ["id"]
          },
        ]
      }
      badges: {
        Row: {
          created_at: string
          description: string | null
          icon: string | null
          id: string
          name: string
          slug: string
          tier: string
          xp_reward: number
        }
        Insert: {
          created_at?: string
          description?: string | null
          icon?: string | null
          id?: string
          name: string
          slug: string
          tier?: string
          xp_reward?: number
        }
        Update: {
          created_at?: string
          description?: string | null
          icon?: string | null
          id?: string
          name?: string
          slug?: string
          tier?: string
          xp_reward?: number
        }
        Relationships: []
      }
      beta_experiment_assignments: {
        Row: {
          assigned_at: string
          experiment_id: string
          id: string
          user_id: string
          variant: string
        }
        Insert: {
          assigned_at?: string
          experiment_id: string
          id?: string
          user_id: string
          variant: string
        }
        Update: {
          assigned_at?: string
          experiment_id?: string
          id?: string
          user_id?: string
          variant?: string
        }
        Relationships: [
          {
            foreignKeyName: "beta_experiment_assignments_experiment_id_fkey"
            columns: ["experiment_id"]
            isOneToOne: false
            referencedRelation: "beta_experiments"
            referencedColumns: ["id"]
          },
        ]
      }
      beta_experiments: {
        Row: {
          allocation: Json
          created_at: string
          ended_at: string | null
          guardrails: Json
          hypothesis: string | null
          id: string
          key: string
          name: string
          primary_metric: string | null
          started_at: string | null
          status: Database["public"]["Enums"]["beta_experiment_status"]
          variants: Json
        }
        Insert: {
          allocation?: Json
          created_at?: string
          ended_at?: string | null
          guardrails?: Json
          hypothesis?: string | null
          id?: string
          key: string
          name: string
          primary_metric?: string | null
          started_at?: string | null
          status?: Database["public"]["Enums"]["beta_experiment_status"]
          variants?: Json
        }
        Update: {
          allocation?: Json
          created_at?: string
          ended_at?: string | null
          guardrails?: Json
          hypothesis?: string | null
          id?: string
          key?: string
          name?: string
          primary_metric?: string | null
          started_at?: string | null
          status?: Database["public"]["Enums"]["beta_experiment_status"]
          variants?: Json
        }
        Relationships: []
      }
      beta_feedback: {
        Row: {
          created_at: string
          id: string
          kind: string
          message: string
          metadata: Json
          rating: number | null
          route: string | null
          status: string
          subject: string | null
          updated_at: string
          user_agent: string | null
          user_id: string | null
        }
        Insert: {
          created_at?: string
          id?: string
          kind: string
          message: string
          metadata?: Json
          rating?: number | null
          route?: string | null
          status?: string
          subject?: string | null
          updated_at?: string
          user_agent?: string | null
          user_id?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          kind?: string
          message?: string
          metadata?: Json
          rating?: number | null
          route?: string | null
          status?: string
          subject?: string | null
          updated_at?: string
          user_agent?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      beta_invite_redemptions: {
        Row: {
          fraud_score: number
          id: string
          invite_id: string
          ip_hash: string | null
          redeemed_at: string
          user_id: string
        }
        Insert: {
          fraud_score?: number
          id?: string
          invite_id: string
          ip_hash?: string | null
          redeemed_at?: string
          user_id: string
        }
        Update: {
          fraud_score?: number
          id?: string
          invite_id?: string
          ip_hash?: string | null
          redeemed_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "beta_invite_redemptions_invite_id_fkey"
            columns: ["invite_id"]
            isOneToOne: false
            referencedRelation: "beta_invites"
            referencedColumns: ["id"]
          },
        ]
      }
      beta_invites: {
        Row: {
          campaign: string | null
          code: string
          created_at: string
          created_by: string | null
          email: string | null
          expires_at: string | null
          id: string
          max_uses: number
          permissions: Json
          tier: Database["public"]["Enums"]["beta_invite_tier"]
          uses: number
        }
        Insert: {
          campaign?: string | null
          code: string
          created_at?: string
          created_by?: string | null
          email?: string | null
          expires_at?: string | null
          id?: string
          max_uses?: number
          permissions?: Json
          tier?: Database["public"]["Enums"]["beta_invite_tier"]
          uses?: number
        }
        Update: {
          campaign?: string | null
          code?: string
          created_at?: string
          created_by?: string | null
          email?: string | null
          expires_at?: string | null
          id?: string
          max_uses?: number
          permissions?: Json
          tier?: Database["public"]["Enums"]["beta_invite_tier"]
          uses?: number
        }
        Relationships: []
      }
      beta_referrals: {
        Row: {
          code: string
          converted_at: string | null
          created_at: string
          fraud_score: number
          id: string
          referee_id: string | null
          referrer_id: string
          reward: Json
          source: string | null
          status: Database["public"]["Enums"]["beta_referral_status"]
        }
        Insert: {
          code: string
          converted_at?: string | null
          created_at?: string
          fraud_score?: number
          id?: string
          referee_id?: string | null
          referrer_id: string
          reward?: Json
          source?: string | null
          status?: Database["public"]["Enums"]["beta_referral_status"]
        }
        Update: {
          code?: string
          converted_at?: string | null
          created_at?: string
          fraud_score?: number
          id?: string
          referee_id?: string | null
          referrer_id?: string
          reward?: Json
          source?: string | null
          status?: Database["public"]["Enums"]["beta_referral_status"]
        }
        Relationships: []
      }
      beta_releases: {
        Row: {
          active: boolean
          build: string | null
          commit_sha: string | null
          deployed_at: string
          environment: string
          id: string
          metrics: Json
          notes: string | null
          version: string
        }
        Insert: {
          active?: boolean
          build?: string | null
          commit_sha?: string | null
          deployed_at?: string
          environment?: string
          id?: string
          metrics?: Json
          notes?: string | null
          version: string
        }
        Update: {
          active?: boolean
          build?: string | null
          commit_sha?: string | null
          deployed_at?: string
          environment?: string
          id?: string
          metrics?: Json
          notes?: string | null
          version?: string
        }
        Relationships: []
      }
      beta_remote_config: {
        Row: {
          description: string | null
          id: string
          key: string
          updated_at: string
          updated_by: string | null
          value: Json
        }
        Insert: {
          description?: string | null
          id?: string
          key: string
          updated_at?: string
          updated_by?: string | null
          value?: Json
        }
        Update: {
          description?: string | null
          id?: string
          key?: string
          updated_at?: string
          updated_by?: string | null
          value?: Json
        }
        Relationships: []
      }
      beta_waitlist: {
        Row: {
          city: string | null
          country: string | null
          created_at: string
          email: string
          exam_interests: string[]
          id: string
          institution: string | null
          metadata: Json
          name: string
          position: number | null
          preferred_language: string | null
          priority: number
          referral_source: string | null
          state: string | null
          status: Database["public"]["Enums"]["beta_waitlist_status"]
          updated_at: string
          user_id: string | null
        }
        Insert: {
          city?: string | null
          country?: string | null
          created_at?: string
          email: string
          exam_interests?: string[]
          id?: string
          institution?: string | null
          metadata?: Json
          name: string
          position?: number | null
          preferred_language?: string | null
          priority?: number
          referral_source?: string | null
          state?: string | null
          status?: Database["public"]["Enums"]["beta_waitlist_status"]
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          city?: string | null
          country?: string | null
          created_at?: string
          email?: string
          exam_interests?: string[]
          id?: string
          institution?: string | null
          metadata?: Json
          name?: string
          position?: number | null
          preferred_language?: string | null
          priority?: number
          referral_source?: string | null
          state?: string | null
          status?: Database["public"]["Enums"]["beta_waitlist_status"]
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      bookmarks: {
        Row: {
          created_at: string
          id: string
          question_id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          question_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          question_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "bookmarks_question_id_fkey"
            columns: ["question_id"]
            isOneToOne: false
            referencedRelation: "questions"
            referencedColumns: ["id"]
          },
        ]
      }
      categories: {
        Row: {
          created_at: string
          description: string | null
          icon: string | null
          id: string
          name: string
          slug: string
          sort_order: number
        }
        Insert: {
          created_at?: string
          description?: string | null
          icon?: string | null
          id?: string
          name: string
          slug: string
          sort_order?: number
        }
        Update: {
          created_at?: string
          description?: string | null
          icon?: string | null
          id?: string
          name?: string
          slug?: string
          sort_order?: number
        }
        Relationships: []
      }
      celebration_events: {
        Row: {
          created_at: string
          id: string
          kind: string
          payload: Json
          seen_at: string | null
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          kind: string
          payload?: Json
          seen_at?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          kind?: string
          payload?: Json
          seen_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      certificates: {
        Row: {
          category_id: string | null
          id: string
          issued_at: string
          serial: string
          subtitle: string | null
          title: string
          user_id: string
        }
        Insert: {
          category_id?: string | null
          id?: string
          issued_at?: string
          serial?: string
          subtitle?: string | null
          title: string
          user_id: string
        }
        Update: {
          category_id?: string | null
          id?: string
          issued_at?: string
          serial?: string
          subtitle?: string | null
          title?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "certificates_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
        ]
      }
      chapters: {
        Row: {
          created_at: string
          description: string | null
          id: string
          name: string
          slug: string
          sort_order: number
          subject_id: string
        }
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          name: string
          slug: string
          sort_order?: number
          subject_id: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          name?: string
          slug?: string
          sort_order?: number
          subject_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "chapters_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["id"]
          },
        ]
      }
      communities: {
        Row: {
          country: string | null
          created_at: string
          id: string
          kind: string
          metadata: Json
          name: string
          slug: string
        }
        Insert: {
          country?: string | null
          created_at?: string
          id?: string
          kind: string
          metadata?: Json
          name: string
          slug: string
        }
        Update: {
          country?: string | null
          created_at?: string
          id?: string
          kind?: string
          metadata?: Json
          name?: string
          slug?: string
        }
        Relationships: []
      }
      community_memberships: {
        Row: {
          community_id: string
          id: string
          joined_at: string
          role: string
          user_id: string
        }
        Insert: {
          community_id: string
          id?: string
          joined_at?: string
          role?: string
          user_id: string
        }
        Update: {
          community_id?: string
          id?: string
          joined_at?: string
          role?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "community_memberships_community_id_fkey"
            columns: ["community_id"]
            isOneToOne: false
            referencedRelation: "communities"
            referencedColumns: ["id"]
          },
        ]
      }
      concept_edges: {
        Row: {
          created_at: string
          from_concept: string
          id: string
          relation: string
          to_concept: string
          weight: number
        }
        Insert: {
          created_at?: string
          from_concept: string
          id?: string
          relation?: string
          to_concept: string
          weight?: number
        }
        Update: {
          created_at?: string
          from_concept?: string
          id?: string
          relation?: string
          to_concept?: string
          weight?: number
        }
        Relationships: [
          {
            foreignKeyName: "concept_edges_from_concept_fkey"
            columns: ["from_concept"]
            isOneToOne: false
            referencedRelation: "concepts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "concept_edges_to_concept_fkey"
            columns: ["to_concept"]
            isOneToOne: false
            referencedRelation: "concepts"
            referencedColumns: ["id"]
          },
        ]
      }
      concept_exam_weights: {
        Row: {
          concept_id: string
          exam_slug: string
          frequency: number
          notes: string | null
          weight: number
        }
        Insert: {
          concept_id: string
          exam_slug: string
          frequency?: number
          notes?: string | null
          weight?: number
        }
        Update: {
          concept_id?: string
          exam_slug?: string
          frequency?: number
          notes?: string | null
          weight?: number
        }
        Relationships: [
          {
            foreignKeyName: "concept_exam_weights_concept_id_fkey"
            columns: ["concept_id"]
            isOneToOne: false
            referencedRelation: "concepts"
            referencedColumns: ["id"]
          },
        ]
      }
      concept_memory: {
        Row: {
          concept_id: string
          created_at: string
          flashcard_confidence: number | null
          id: string
          last_studied_at: string | null
          mastery_score: number | null
          metadata: Json
          next_review_at: string | null
          quiz_accuracy: number | null
          raman_interactions: number
          revision_count: number
          time_spent_seconds: number
          updated_at: string
          user_id: string
        }
        Insert: {
          concept_id: string
          created_at?: string
          flashcard_confidence?: number | null
          id?: string
          last_studied_at?: string | null
          mastery_score?: number | null
          metadata?: Json
          next_review_at?: string | null
          quiz_accuracy?: number | null
          raman_interactions?: number
          revision_count?: number
          time_spent_seconds?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          concept_id?: string
          created_at?: string
          flashcard_confidence?: number | null
          id?: string
          last_studied_at?: string | null
          mastery_score?: number | null
          metadata?: Json
          next_review_at?: string | null
          quiz_accuracy?: number | null
          raman_interactions?: number
          revision_count?: number
          time_spent_seconds?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "concept_memory_concept_id_fkey"
            columns: ["concept_id"]
            isOneToOne: false
            referencedRelation: "learning_objects"
            referencedColumns: ["id"]
          },
        ]
      }
      concepts: {
        Row: {
          chapter: string | null
          created_at: string
          description: string | null
          difficulty: number
          est_minutes: number
          exam_weight: number
          id: string
          importance: number
          mastery_threshold: number
          slug: string
          source: string
          subject: string
          title: string
          updated_at: string
        }
        Insert: {
          chapter?: string | null
          created_at?: string
          description?: string | null
          difficulty?: number
          est_minutes?: number
          exam_weight?: number
          id?: string
          importance?: number
          mastery_threshold?: number
          slug: string
          source?: string
          subject: string
          title: string
          updated_at?: string
        }
        Update: {
          chapter?: string | null
          created_at?: string
          description?: string | null
          difficulty?: number
          est_minutes?: number
          exam_weight?: number
          id?: string
          importance?: number
          mastery_threshold?: number
          slug?: string
          source?: string
          subject?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      content_documents: {
        Row: {
          archived_at: string | null
          chapter: string | null
          checksum: string | null
          created_at: string
          description: string | null
          document_type: string
          exam: string | null
          extracted_text_length: number | null
          id: string
          language: string
          last_error: string | null
          metadata: Json
          mime_type: string | null
          ocr_used: boolean
          page_count: number | null
          parent_document_id: string | null
          processed_at: string | null
          processing_stage: string | null
          published_at: string | null
          quality_scores: Json
          review_notes: string | null
          review_status: string
          reviewed_at: string | null
          reviewed_by: string | null
          size_bytes: number | null
          source_id: string | null
          status: string
          storage_path: string
          subject: string | null
          tags: string[]
          title: string
          updated_at: string
          uploaded_by: string | null
          version: number
          year: number | null
        }
        Insert: {
          archived_at?: string | null
          chapter?: string | null
          checksum?: string | null
          created_at?: string
          description?: string | null
          document_type?: string
          exam?: string | null
          extracted_text_length?: number | null
          id?: string
          language?: string
          last_error?: string | null
          metadata?: Json
          mime_type?: string | null
          ocr_used?: boolean
          page_count?: number | null
          parent_document_id?: string | null
          processed_at?: string | null
          processing_stage?: string | null
          published_at?: string | null
          quality_scores?: Json
          review_notes?: string | null
          review_status?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          size_bytes?: number | null
          source_id?: string | null
          status?: string
          storage_path: string
          subject?: string | null
          tags?: string[]
          title: string
          updated_at?: string
          uploaded_by?: string | null
          version?: number
          year?: number | null
        }
        Update: {
          archived_at?: string | null
          chapter?: string | null
          checksum?: string | null
          created_at?: string
          description?: string | null
          document_type?: string
          exam?: string | null
          extracted_text_length?: number | null
          id?: string
          language?: string
          last_error?: string | null
          metadata?: Json
          mime_type?: string | null
          ocr_used?: boolean
          page_count?: number | null
          parent_document_id?: string | null
          processed_at?: string | null
          processing_stage?: string | null
          published_at?: string | null
          quality_scores?: Json
          review_notes?: string | null
          review_status?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          size_bytes?: number | null
          source_id?: string | null
          status?: string
          storage_path?: string
          subject?: string | null
          tags?: string[]
          title?: string
          updated_at?: string
          uploaded_by?: string | null
          version?: number
          year?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "content_documents_parent_document_id_fkey"
            columns: ["parent_document_id"]
            isOneToOne: false
            referencedRelation: "content_documents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "content_documents_source_id_fkey"
            columns: ["source_id"]
            isOneToOne: false
            referencedRelation: "content_sources"
            referencedColumns: ["id"]
          },
        ]
      }
      content_extracted_items: {
        Row: {
          approved: boolean
          approved_at: string | null
          approved_by: string | null
          bloom_level: string | null
          body: string | null
          confidence: number | null
          created_at: string
          data: Json
          difficulty: string | null
          document_id: string
          embedding: string | null
          id: string
          importance_score: number | null
          kind: string
          language: string
          ordinal: number
          page_end: number | null
          page_start: number | null
          parent_id: string | null
          promotion_status: string | null
          pyq_question_id: string | null
          tags: string[]
          title: string | null
          updated_at: string
        }
        Insert: {
          approved?: boolean
          approved_at?: string | null
          approved_by?: string | null
          bloom_level?: string | null
          body?: string | null
          confidence?: number | null
          created_at?: string
          data?: Json
          difficulty?: string | null
          document_id: string
          embedding?: string | null
          id?: string
          importance_score?: number | null
          kind: string
          language?: string
          ordinal?: number
          page_end?: number | null
          page_start?: number | null
          parent_id?: string | null
          promotion_status?: string | null
          pyq_question_id?: string | null
          tags?: string[]
          title?: string | null
          updated_at?: string
        }
        Update: {
          approved?: boolean
          approved_at?: string | null
          approved_by?: string | null
          bloom_level?: string | null
          body?: string | null
          confidence?: number | null
          created_at?: string
          data?: Json
          difficulty?: string | null
          document_id?: string
          embedding?: string | null
          id?: string
          importance_score?: number | null
          kind?: string
          language?: string
          ordinal?: number
          page_end?: number | null
          page_start?: number | null
          parent_id?: string | null
          promotion_status?: string | null
          pyq_question_id?: string | null
          tags?: string[]
          title?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "content_extracted_items_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "content_documents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "content_extracted_items_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "content_extracted_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "content_extracted_items_pyq_question_id_fkey"
            columns: ["pyq_question_id"]
            isOneToOne: false
            referencedRelation: "pyq_questions"
            referencedColumns: ["id"]
          },
        ]
      }
      content_ingestion_jobs: {
        Row: {
          attempts: number
          cancel_requested: boolean
          cancelled_at: string | null
          completed_at: string | null
          created_at: string
          current_stage_label: string | null
          document_id: string
          estimated_remaining_secs: number | null
          execution_ms: number | null
          failure_category: string | null
          failure_meta: Json | null
          heartbeat_latency_ms: number | null
          id: string
          last_error: string | null
          last_heartbeat: string | null
          lease_token: string | null
          leased_at: string | null
          max_attempts: number
          payload: Json
          priority: number
          progress_percentage: number
          queue_wait_ms: number | null
          result: Json | null
          scheduled_at: string
          stage: string
          started_at: string | null
          status: string
          updated_at: string
        }
        Insert: {
          attempts?: number
          cancel_requested?: boolean
          cancelled_at?: string | null
          completed_at?: string | null
          created_at?: string
          current_stage_label?: string | null
          document_id: string
          estimated_remaining_secs?: number | null
          execution_ms?: number | null
          failure_category?: string | null
          failure_meta?: Json | null
          heartbeat_latency_ms?: number | null
          id?: string
          last_error?: string | null
          last_heartbeat?: string | null
          lease_token?: string | null
          leased_at?: string | null
          max_attempts?: number
          payload?: Json
          priority?: number
          progress_percentage?: number
          queue_wait_ms?: number | null
          result?: Json | null
          scheduled_at?: string
          stage: string
          started_at?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          attempts?: number
          cancel_requested?: boolean
          cancelled_at?: string | null
          completed_at?: string | null
          created_at?: string
          current_stage_label?: string | null
          document_id?: string
          estimated_remaining_secs?: number | null
          execution_ms?: number | null
          failure_category?: string | null
          failure_meta?: Json | null
          heartbeat_latency_ms?: number | null
          id?: string
          last_error?: string | null
          last_heartbeat?: string | null
          lease_token?: string | null
          leased_at?: string | null
          max_attempts?: number
          payload?: Json
          priority?: number
          progress_percentage?: number
          queue_wait_ms?: number | null
          result?: Json | null
          scheduled_at?: string
          stage?: string
          started_at?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "content_ingestion_jobs_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "content_documents"
            referencedColumns: ["id"]
          },
        ]
      }
      content_review_events: {
        Row: {
          action: string
          actor_id: string | null
          created_at: string
          document_id: string
          from_status: string | null
          id: string
          notes: string | null
          to_status: string
        }
        Insert: {
          action: string
          actor_id?: string | null
          created_at?: string
          document_id: string
          from_status?: string | null
          id?: string
          notes?: string | null
          to_status: string
        }
        Update: {
          action?: string
          actor_id?: string | null
          created_at?: string
          document_id?: string
          from_status?: string | null
          id?: string
          notes?: string | null
          to_status?: string
        }
        Relationships: [
          {
            foreignKeyName: "content_review_events_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "content_documents"
            referencedColumns: ["id"]
          },
        ]
      }
      content_sources: {
        Row: {
          authority: string | null
          category: string | null
          created_at: string
          homepage_url: string | null
          id: string
          is_active: boolean
          metadata: Json
          name: string
          slug: string
          updated_at: string
        }
        Insert: {
          authority?: string | null
          category?: string | null
          created_at?: string
          homepage_url?: string | null
          id?: string
          is_active?: boolean
          metadata?: Json
          name: string
          slug: string
          updated_at?: string
        }
        Update: {
          authority?: string | null
          category?: string | null
          created_at?: string
          homepage_url?: string | null
          id?: string
          is_active?: boolean
          metadata?: Json
          name?: string
          slug?: string
          updated_at?: string
        }
        Relationships: []
      }
      daily_challenges: {
        Row: {
          challenge_date: string
          challenge_type: string
          created_at: string
          description: string | null
          id: string
          target_value: number
          title: string
          xp_reward: number
        }
        Insert: {
          challenge_date: string
          challenge_type?: string
          created_at?: string
          description?: string | null
          id?: string
          target_value?: number
          title: string
          xp_reward?: number
        }
        Update: {
          challenge_date?: string
          challenge_type?: string
          created_at?: string
          description?: string | null
          id?: string
          target_value?: number
          title?: string
          xp_reward?: number
        }
        Relationships: []
      }
      daily_missions: {
        Row: {
          completed_at: string | null
          created_at: string
          difficulty: string | null
          estimated_minutes: number | null
          generated_by: string
          id: string
          mission_date: string
          status: string
          summary: string | null
          tasks: Json
          title: string
          updated_at: string
          user_id: string
        }
        Insert: {
          completed_at?: string | null
          created_at?: string
          difficulty?: string | null
          estimated_minutes?: number | null
          generated_by?: string
          id?: string
          mission_date: string
          status?: string
          summary?: string | null
          tasks?: Json
          title: string
          updated_at?: string
          user_id: string
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          difficulty?: string | null
          estimated_minutes?: number | null
          generated_by?: string
          id?: string
          mission_date?: string
          status?: string
          summary?: string | null
          tasks?: Json
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      document_concepts: {
        Row: {
          chapter: string | null
          citations: Json
          concept_key: string
          confidence: number | null
          created_at: string
          difficulty: string | null
          document_id: string
          id: string
          importance: number | null
          knowledge_id: string
          name: string
          payload: Json
          subject: string | null
          topic: string | null
          user_id: string
        }
        Insert: {
          chapter?: string | null
          citations?: Json
          concept_key: string
          confidence?: number | null
          created_at?: string
          difficulty?: string | null
          document_id: string
          id?: string
          importance?: number | null
          knowledge_id: string
          name: string
          payload?: Json
          subject?: string | null
          topic?: string | null
          user_id: string
        }
        Update: {
          chapter?: string | null
          citations?: Json
          concept_key?: string
          confidence?: number | null
          created_at?: string
          difficulty?: string | null
          document_id?: string
          id?: string
          importance?: number | null
          knowledge_id?: string
          name?: string
          payload?: Json
          subject?: string | null
          topic?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "document_concepts_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "pdf_documents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "document_concepts_knowledge_id_fkey"
            columns: ["knowledge_id"]
            isOneToOne: false
            referencedRelation: "document_knowledge"
            referencedColumns: ["id"]
          },
        ]
      }
      document_knowledge: {
        Row: {
          agent_version: string
          canonical: Json
          chunk_plan: Json
          citations: Json
          confidence: Json
          created_at: string
          document_id: string
          error: string | null
          id: string
          knowledge_graph: Json
          metadata: Json
          model_id: string | null
          overall_confidence: number | null
          processed_at: string | null
          processing_metrics: Json
          processing_stage: string | null
          quality: Json
          search_index: Json
          stage_message: string | null
          stage_progress: number | null
          status: string
          structure: Json
          updated_at: string
          user_id: string
        }
        Insert: {
          agent_version?: string
          canonical?: Json
          chunk_plan?: Json
          citations?: Json
          confidence?: Json
          created_at?: string
          document_id: string
          error?: string | null
          id?: string
          knowledge_graph?: Json
          metadata?: Json
          model_id?: string | null
          overall_confidence?: number | null
          processed_at?: string | null
          processing_metrics?: Json
          processing_stage?: string | null
          quality?: Json
          search_index?: Json
          stage_message?: string | null
          stage_progress?: number | null
          status?: string
          structure?: Json
          updated_at?: string
          user_id: string
        }
        Update: {
          agent_version?: string
          canonical?: Json
          chunk_plan?: Json
          citations?: Json
          confidence?: Json
          created_at?: string
          document_id?: string
          error?: string | null
          id?: string
          knowledge_graph?: Json
          metadata?: Json
          model_id?: string | null
          overall_confidence?: number | null
          processed_at?: string | null
          processing_metrics?: Json
          processing_stage?: string | null
          quality?: Json
          search_index?: Json
          stage_message?: string | null
          stage_progress?: number | null
          status?: string
          structure?: Json
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "document_knowledge_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "pdf_documents"
            referencedColumns: ["id"]
          },
        ]
      }
      document_questions: {
        Row: {
          chapter: string | null
          citations: Json
          confidence: number | null
          correct_answer: Json | null
          created_at: string
          difficulty: string | null
          document_id: string
          exam: string | null
          explanation: string | null
          id: string
          is_pyq: boolean
          knowledge_id: string
          marks: number | null
          negative_marking: number | null
          options: Json | null
          question: string
          question_key: string
          question_type: string | null
          topic: string | null
          user_id: string
          year: number | null
        }
        Insert: {
          chapter?: string | null
          citations?: Json
          confidence?: number | null
          correct_answer?: Json | null
          created_at?: string
          difficulty?: string | null
          document_id: string
          exam?: string | null
          explanation?: string | null
          id?: string
          is_pyq?: boolean
          knowledge_id: string
          marks?: number | null
          negative_marking?: number | null
          options?: Json | null
          question: string
          question_key: string
          question_type?: string | null
          topic?: string | null
          user_id: string
          year?: number | null
        }
        Update: {
          chapter?: string | null
          citations?: Json
          confidence?: number | null
          correct_answer?: Json | null
          created_at?: string
          difficulty?: string | null
          document_id?: string
          exam?: string | null
          explanation?: string | null
          id?: string
          is_pyq?: boolean
          knowledge_id?: string
          marks?: number | null
          negative_marking?: number | null
          options?: Json | null
          question?: string
          question_key?: string
          question_type?: string | null
          topic?: string | null
          user_id?: string
          year?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "document_questions_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "pdf_documents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "document_questions_knowledge_id_fkey"
            columns: ["knowledge_id"]
            isOneToOne: false
            referencedRelation: "document_knowledge"
            referencedColumns: ["id"]
          },
        ]
      }
      exam_architect_runs: {
        Row: {
          cache_hits: number
          cache_misses: number
          completed_at: string | null
          created_at: string
          error: string | null
          estimated_cost_usd: number | null
          exam_id: string
          generated_version: number | null
          id: string
          intelligence_id: string | null
          model: string | null
          output_summary: Json
          prompt_version: string | null
          retry_count: number
          rollback_target_version: number | null
          stages: Json
          started_at: string
          status: string
          total_runtime_ms: number | null
          total_tokens: number | null
          trigger_reason: string | null
          triggered_by: string | null
          updated_at: string
          validation_errors: Json
        }
        Insert: {
          cache_hits?: number
          cache_misses?: number
          completed_at?: string | null
          created_at?: string
          error?: string | null
          estimated_cost_usd?: number | null
          exam_id: string
          generated_version?: number | null
          id?: string
          intelligence_id?: string | null
          model?: string | null
          output_summary?: Json
          prompt_version?: string | null
          retry_count?: number
          rollback_target_version?: number | null
          stages?: Json
          started_at?: string
          status?: string
          total_runtime_ms?: number | null
          total_tokens?: number | null
          trigger_reason?: string | null
          triggered_by?: string | null
          updated_at?: string
          validation_errors?: Json
        }
        Update: {
          cache_hits?: number
          cache_misses?: number
          completed_at?: string | null
          created_at?: string
          error?: string | null
          estimated_cost_usd?: number | null
          exam_id?: string
          generated_version?: number | null
          id?: string
          intelligence_id?: string | null
          model?: string | null
          output_summary?: Json
          prompt_version?: string | null
          retry_count?: number
          rollback_target_version?: number | null
          stages?: Json
          started_at?: string
          status?: string
          total_runtime_ms?: number | null
          total_tokens?: number | null
          trigger_reason?: string | null
          triggered_by?: string | null
          updated_at?: string
          validation_errors?: Json
        }
        Relationships: [
          {
            foreignKeyName: "exam_architect_runs_exam_id_fkey"
            columns: ["exam_id"]
            isOneToOne: false
            referencedRelation: "exams"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "exam_architect_runs_intelligence_id_fkey"
            columns: ["intelligence_id"]
            isOneToOne: false
            referencedRelation: "exam_intelligence"
            referencedColumns: ["id"]
          },
        ]
      }
      exam_bookmarks: {
        Row: {
          created_at: string
          exam_id: string
          id: string
          item_ref: string | null
          item_type: string
          label: string | null
          metadata: Json
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          exam_id: string
          id?: string
          item_ref?: string | null
          item_type: string
          label?: string | null
          metadata?: Json
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          exam_id?: string
          id?: string
          item_ref?: string | null
          item_type?: string
          label?: string | null
          metadata?: Json
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "exam_bookmarks_exam_id_fkey"
            columns: ["exam_id"]
            isOneToOne: false
            referencedRelation: "exams"
            referencedColumns: ["id"]
          },
        ]
      }
      exam_categories: {
        Row: {
          created_at: string
          description: string | null
          icon: string | null
          id: string
          name: string
          slug: string
          sort_order: number
        }
        Insert: {
          created_at?: string
          description?: string | null
          icon?: string | null
          id?: string
          name: string
          slug: string
          sort_order?: number
        }
        Update: {
          created_at?: string
          description?: string | null
          icon?: string | null
          id?: string
          name?: string
          slug?: string
          sort_order?: number
        }
        Relationships: []
      }
      exam_chapters: {
        Row: {
          id: string
          importance: number | null
          name: string
          sort_order: number
          subject_id: string
          weightage: number | null
        }
        Insert: {
          id?: string
          importance?: number | null
          name: string
          sort_order?: number
          subject_id: string
          weightage?: number | null
        }
        Update: {
          id?: string
          importance?: number | null
          name?: string
          sort_order?: number
          subject_id?: string
          weightage?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "exam_chapters_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "exam_subjects"
            referencedColumns: ["id"]
          },
        ]
      }
      exam_cutoffs: {
        Row: {
          category: string
          created_at: string
          cutoff_marks: number | null
          cutoff_percentile: number | null
          exam_id: string
          id: string
          notes: string | null
          source: string | null
          stage: string | null
          total_vacancies: number | null
          updated_at: string
          year: number
        }
        Insert: {
          category: string
          created_at?: string
          cutoff_marks?: number | null
          cutoff_percentile?: number | null
          exam_id: string
          id?: string
          notes?: string | null
          source?: string | null
          stage?: string | null
          total_vacancies?: number | null
          updated_at?: string
          year: number
        }
        Update: {
          category?: string
          created_at?: string
          cutoff_marks?: number | null
          cutoff_percentile?: number | null
          exam_id?: string
          id?: string
          notes?: string | null
          source?: string | null
          stage?: string | null
          total_vacancies?: number | null
          updated_at?: string
          year?: number
        }
        Relationships: [
          {
            foreignKeyName: "exam_cutoffs_exam_id_fkey"
            columns: ["exam_id"]
            isOneToOne: false
            referencedRelation: "exams"
            referencedColumns: ["id"]
          },
        ]
      }
      exam_eligibility_rules: {
        Row: {
          created_at: string
          criteria: Json
          description: string | null
          exam_id: string
          id: string
          is_active: boolean
          priority: number
          rule_type: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          criteria?: Json
          description?: string | null
          exam_id: string
          id?: string
          is_active?: boolean
          priority?: number
          rule_type: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          criteria?: Json
          description?: string | null
          exam_id?: string
          id?: string
          is_active?: boolean
          priority?: number
          rule_type?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "exam_eligibility_rules_exam_id_fkey"
            columns: ["exam_id"]
            isOneToOne: false
            referencedRelation: "exams"
            referencedColumns: ["id"]
          },
        ]
      }
      exam_embeddings: {
        Row: {
          content: string
          created_at: string
          embedding: string | null
          exam_id: string
          id: string
          intelligence_id: string | null
          metadata: Json
          node_key: string
          node_label: string | null
          node_type: string
        }
        Insert: {
          content: string
          created_at?: string
          embedding?: string | null
          exam_id: string
          id?: string
          intelligence_id?: string | null
          metadata?: Json
          node_key: string
          node_label?: string | null
          node_type: string
        }
        Update: {
          content?: string
          created_at?: string
          embedding?: string | null
          exam_id?: string
          id?: string
          intelligence_id?: string | null
          metadata?: Json
          node_key?: string
          node_label?: string | null
          node_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "exam_embeddings_exam_id_fkey"
            columns: ["exam_id"]
            isOneToOne: false
            referencedRelation: "exams"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "exam_embeddings_intelligence_id_fkey"
            columns: ["intelligence_id"]
            isOneToOne: false
            referencedRelation: "exam_intelligence"
            referencedColumns: ["id"]
          },
        ]
      }
      exam_intelligence: {
        Row: {
          ai_recommendations: Json
          analytics: Json
          basic_details: Json
          books: Json
          confidence_score: number | null
          created_at: string
          created_by: string | null
          current_affairs: Json
          eligibility: Json
          exam_id: string
          exam_pattern: Json
          generated_at: string
          id: string
          is_latest: boolean
          knowledge_graph: Json
          metadata: Json
          pattern_version: string | null
          prompt_version: string
          published_at: string | null
          pyq_intelligence: Json
          resources: Json
          roadmaps: Json
          selection_process: Json
          source_model: string | null
          status: string
          syllabus_graph: Json
          syllabus_version: string | null
          topic_metadata: Json
          updated_at: string
          validation_report: Json
          version: number
        }
        Insert: {
          ai_recommendations?: Json
          analytics?: Json
          basic_details?: Json
          books?: Json
          confidence_score?: number | null
          created_at?: string
          created_by?: string | null
          current_affairs?: Json
          eligibility?: Json
          exam_id: string
          exam_pattern?: Json
          generated_at?: string
          id?: string
          is_latest?: boolean
          knowledge_graph?: Json
          metadata?: Json
          pattern_version?: string | null
          prompt_version?: string
          published_at?: string | null
          pyq_intelligence?: Json
          resources?: Json
          roadmaps?: Json
          selection_process?: Json
          source_model?: string | null
          status?: string
          syllabus_graph?: Json
          syllabus_version?: string | null
          topic_metadata?: Json
          updated_at?: string
          validation_report?: Json
          version: number
        }
        Update: {
          ai_recommendations?: Json
          analytics?: Json
          basic_details?: Json
          books?: Json
          confidence_score?: number | null
          created_at?: string
          created_by?: string | null
          current_affairs?: Json
          eligibility?: Json
          exam_id?: string
          exam_pattern?: Json
          generated_at?: string
          id?: string
          is_latest?: boolean
          knowledge_graph?: Json
          metadata?: Json
          pattern_version?: string | null
          prompt_version?: string
          published_at?: string | null
          pyq_intelligence?: Json
          resources?: Json
          roadmaps?: Json
          selection_process?: Json
          source_model?: string | null
          status?: string
          syllabus_graph?: Json
          syllabus_version?: string | null
          topic_metadata?: Json
          updated_at?: string
          validation_report?: Json
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "exam_intelligence_exam_id_fkey"
            columns: ["exam_id"]
            isOneToOne: false
            referencedRelation: "exams"
            referencedColumns: ["id"]
          },
        ]
      }
      exam_knowledge_graph: {
        Row: {
          confidence: number | null
          created_at: string
          exam_id: string
          from_node_key: string
          from_node_type: string
          id: string
          intelligence_id: string
          metadata: Json
          relation_type: string
          source: string | null
          to_node_key: string
          to_node_type: string
          weight: number | null
        }
        Insert: {
          confidence?: number | null
          created_at?: string
          exam_id: string
          from_node_key: string
          from_node_type: string
          id?: string
          intelligence_id: string
          metadata?: Json
          relation_type: string
          source?: string | null
          to_node_key: string
          to_node_type: string
          weight?: number | null
        }
        Update: {
          confidence?: number | null
          created_at?: string
          exam_id?: string
          from_node_key?: string
          from_node_type?: string
          id?: string
          intelligence_id?: string
          metadata?: Json
          relation_type?: string
          source?: string | null
          to_node_key?: string
          to_node_type?: string
          weight?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "exam_knowledge_graph_exam_id_fkey"
            columns: ["exam_id"]
            isOneToOne: false
            referencedRelation: "exams"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "exam_knowledge_graph_intelligence_id_fkey"
            columns: ["intelligence_id"]
            isOneToOne: false
            referencedRelation: "exam_intelligence"
            referencedColumns: ["id"]
          },
        ]
      }
      exam_notifications: {
        Row: {
          ai_summary: string | null
          application_end: string | null
          application_start: string | null
          apply_url: string | null
          body: string | null
          category: string
          content_hash: string | null
          created_at: string
          created_by: string | null
          deadline: string | null
          eligibility: string | null
          event_date: string | null
          exam_id: string | null
          featured: boolean
          id: string
          impact: string | null
          important_dates: Json
          last_seen_at: string | null
          notification_type: string | null
          official_url: string | null
          priority: number
          published_at: string | null
          raw_payload: Json | null
          source: string
          source_provider: string | null
          source_ref: string | null
          source_url: string | null
          status: string
          summary: string | null
          title: string
          updated_at: string
          vacancies_total: number | null
          version: number
        }
        Insert: {
          ai_summary?: string | null
          application_end?: string | null
          application_start?: string | null
          apply_url?: string | null
          body?: string | null
          category: string
          content_hash?: string | null
          created_at?: string
          created_by?: string | null
          deadline?: string | null
          eligibility?: string | null
          event_date?: string | null
          exam_id?: string | null
          featured?: boolean
          id?: string
          impact?: string | null
          important_dates?: Json
          last_seen_at?: string | null
          notification_type?: string | null
          official_url?: string | null
          priority?: number
          published_at?: string | null
          raw_payload?: Json | null
          source?: string
          source_provider?: string | null
          source_ref?: string | null
          source_url?: string | null
          status?: string
          summary?: string | null
          title: string
          updated_at?: string
          vacancies_total?: number | null
          version?: number
        }
        Update: {
          ai_summary?: string | null
          application_end?: string | null
          application_start?: string | null
          apply_url?: string | null
          body?: string | null
          category?: string
          content_hash?: string | null
          created_at?: string
          created_by?: string | null
          deadline?: string | null
          eligibility?: string | null
          event_date?: string | null
          exam_id?: string | null
          featured?: boolean
          id?: string
          impact?: string | null
          important_dates?: Json
          last_seen_at?: string | null
          notification_type?: string | null
          official_url?: string | null
          priority?: number
          published_at?: string | null
          raw_payload?: Json | null
          source?: string
          source_provider?: string | null
          source_ref?: string | null
          source_url?: string | null
          status?: string
          summary?: string | null
          title?: string
          updated_at?: string
          vacancies_total?: number | null
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "exam_notifications_exam_id_fkey"
            columns: ["exam_id"]
            isOneToOne: false
            referencedRelation: "exams"
            referencedColumns: ["id"]
          },
        ]
      }
      exam_roadmap_milestones: {
        Row: {
          created_at: string
          description: string | null
          exam_id: string
          id: string
          resources: Json
          sort_order: number
          stage: string
          title: string
          typical_duration_days: number | null
          updated_at: string
        }
        Insert: {
          created_at?: string
          description?: string | null
          exam_id: string
          id?: string
          resources?: Json
          sort_order?: number
          stage: string
          title: string
          typical_duration_days?: number | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          exam_id?: string
          id?: string
          resources?: Json
          sort_order?: number
          stage?: string
          title?: string
          typical_duration_days?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "exam_roadmap_milestones_exam_id_fkey"
            columns: ["exam_id"]
            isOneToOne: false
            referencedRelation: "exams"
            referencedColumns: ["id"]
          },
        ]
      }
      exam_subjects: {
        Row: {
          exam_id: string
          id: string
          name: string
          sort_order: number
          weightage: number | null
        }
        Insert: {
          exam_id: string
          id?: string
          name: string
          sort_order?: number
          weightage?: number | null
        }
        Update: {
          exam_id?: string
          id?: string
          name?: string
          sort_order?: number
          weightage?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "exam_subjects_exam_id_fkey"
            columns: ["exam_id"]
            isOneToOne: false
            referencedRelation: "exams"
            referencedColumns: ["id"]
          },
        ]
      }
      exam_topics: {
        Row: {
          chapter_id: string
          id: string
          name: string
          sort_order: number
        }
        Insert: {
          chapter_id: string
          id?: string
          name: string
          sort_order?: number
        }
        Update: {
          chapter_id?: string
          id?: string
          name?: string
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "exam_topics_chapter_id_fkey"
            columns: ["chapter_id"]
            isOneToOne: false
            referencedRelation: "exam_chapters"
            referencedColumns: ["id"]
          },
        ]
      }
      exam_vacancies: {
        Row: {
          category: string
          created_at: string
          exam_id: string
          id: string
          notes: string | null
          post_name: string | null
          salary_max: number | null
          salary_min: number | null
          source: string | null
          updated_at: string
          vacancy_count: number
          year: number
        }
        Insert: {
          category: string
          created_at?: string
          exam_id: string
          id?: string
          notes?: string | null
          post_name?: string | null
          salary_max?: number | null
          salary_min?: number | null
          source?: string | null
          updated_at?: string
          vacancy_count?: number
          year: number
        }
        Update: {
          category?: string
          created_at?: string
          exam_id?: string
          id?: string
          notes?: string | null
          post_name?: string | null
          salary_max?: number | null
          salary_min?: number | null
          source?: string | null
          updated_at?: string
          vacancy_count?: number
          year?: number
        }
        Relationships: [
          {
            foreignKeyName: "exam_vacancies_exam_id_fkey"
            columns: ["exam_id"]
            isOneToOne: false
            referencedRelation: "exams"
            referencedColumns: ["id"]
          },
        ]
      }
      exams: {
        Row: {
          authority: string | null
          category_id: string
          created_at: string
          created_by: string | null
          eligibility: Json
          featured: boolean
          id: string
          name: string
          official_url: string | null
          overview: Json
          pattern: Json
          short_name: string | null
          slug: string
          sort_order: number
          source: string
          strategy: Json
          tags: string[]
          updated_at: string
        }
        Insert: {
          authority?: string | null
          category_id: string
          created_at?: string
          created_by?: string | null
          eligibility?: Json
          featured?: boolean
          id?: string
          name: string
          official_url?: string | null
          overview?: Json
          pattern?: Json
          short_name?: string | null
          slug: string
          sort_order?: number
          source?: string
          strategy?: Json
          tags?: string[]
          updated_at?: string
        }
        Update: {
          authority?: string | null
          category_id?: string
          created_at?: string
          created_by?: string | null
          eligibility?: Json
          featured?: boolean
          id?: string
          name?: string
          official_url?: string | null
          overview?: Json
          pattern?: Json
          short_name?: string | null
          slug?: string
          sort_order?: number
          source?: string
          strategy?: Json
          tags?: string[]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "exams_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "exam_categories"
            referencedColumns: ["id"]
          },
        ]
      }
      flashcards: {
        Row: {
          back: string
          chapter_id: string | null
          created_at: string
          front: string
          id: string
          subject_id: string | null
        }
        Insert: {
          back: string
          chapter_id?: string | null
          created_at?: string
          front: string
          id?: string
          subject_id?: string | null
        }
        Update: {
          back?: string
          chapter_id?: string | null
          created_at?: string
          front?: string
          id?: string
          subject_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "flashcards_chapter_id_fkey"
            columns: ["chapter_id"]
            isOneToOne: false
            referencedRelation: "chapters"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "flashcards_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["id"]
          },
        ]
      }
      leaderboard_snapshots: {
        Row: {
          id: string
          meta: Json
          period: string
          rows: Json
          scope: string
          scope_value: string | null
          season: string | null
          snapshot_at: string
        }
        Insert: {
          id?: string
          meta?: Json
          period: string
          rows?: Json
          scope: string
          scope_value?: string | null
          season?: string | null
          snapshot_at?: string
        }
        Update: {
          id?: string
          meta?: Json
          period?: string
          rows?: Json
          scope?: string
          scope_value?: string | null
          season?: string | null
          snapshot_at?: string
        }
        Relationships: []
      }
      learner_stats: {
        Row: {
          ai_confidence_score: number | null
          attention_span: number | null
          burnout_risk: number | null
          confidence_trend: Json
          created_at: string
          events_seen: number
          exam_readiness: number | null
          knowledge_retention: number | null
          last_computed_at: string
          last_event_at: string | null
          learning_momentum: number | null
          learning_velocity: number | null
          motivation_level: number | null
          preferred_learning_style: string | null
          preferred_time_of_day: string | null
          productivity_trend: Json
          quiz_performance_trend: Json
          recommendation_confidence: number | null
          recommendations: Json
          recommended_next_topic: string | null
          revision_health: number | null
          strong_topics: Json
          study_consistency: number | null
          subject_mastery: Json
          trends: Json
          updated_at: string
          user_id: string
          version: number
          weak_topics: Json
        }
        Insert: {
          ai_confidence_score?: number | null
          attention_span?: number | null
          burnout_risk?: number | null
          confidence_trend?: Json
          created_at?: string
          events_seen?: number
          exam_readiness?: number | null
          knowledge_retention?: number | null
          last_computed_at?: string
          last_event_at?: string | null
          learning_momentum?: number | null
          learning_velocity?: number | null
          motivation_level?: number | null
          preferred_learning_style?: string | null
          preferred_time_of_day?: string | null
          productivity_trend?: Json
          quiz_performance_trend?: Json
          recommendation_confidence?: number | null
          recommendations?: Json
          recommended_next_topic?: string | null
          revision_health?: number | null
          strong_topics?: Json
          study_consistency?: number | null
          subject_mastery?: Json
          trends?: Json
          updated_at?: string
          user_id: string
          version?: number
          weak_topics?: Json
        }
        Update: {
          ai_confidence_score?: number | null
          attention_span?: number | null
          burnout_risk?: number | null
          confidence_trend?: Json
          created_at?: string
          events_seen?: number
          exam_readiness?: number | null
          knowledge_retention?: number | null
          last_computed_at?: string
          last_event_at?: string | null
          learning_momentum?: number | null
          learning_velocity?: number | null
          motivation_level?: number | null
          preferred_learning_style?: string | null
          preferred_time_of_day?: string | null
          productivity_trend?: Json
          quiz_performance_trend?: Json
          recommendation_confidence?: number | null
          recommendations?: Json
          recommended_next_topic?: string | null
          revision_health?: number | null
          strong_topics?: Json
          study_consistency?: number | null
          subject_mastery?: Json
          trends?: Json
          updated_at?: string
          user_id?: string
          version?: number
          weak_topics?: Json
        }
        Relationships: []
      }
      learning_assets: {
        Row: {
          asset_type: string
          bookmark_count: number
          chapter: string | null
          created_at: string
          difficulty: string | null
          exam: string | null
          id: string
          language: string | null
          linked_asset_ids: string[]
          metadata: Json
          quality_score: number
          route_to: string | null
          source: string
          subject: string | null
          summary: string | null
          tags: string[]
          title: string
          topic: string | null
          updated_at: string
          usage_count: number
          user_id: string
          version: number
        }
        Insert: {
          asset_type: string
          bookmark_count?: number
          chapter?: string | null
          created_at?: string
          difficulty?: string | null
          exam?: string | null
          id?: string
          language?: string | null
          linked_asset_ids?: string[]
          metadata?: Json
          quality_score?: number
          route_to?: string | null
          source?: string
          subject?: string | null
          summary?: string | null
          tags?: string[]
          title: string
          topic?: string | null
          updated_at?: string
          usage_count?: number
          user_id: string
          version?: number
        }
        Update: {
          asset_type?: string
          bookmark_count?: number
          chapter?: string | null
          created_at?: string
          difficulty?: string | null
          exam?: string | null
          id?: string
          language?: string | null
          linked_asset_ids?: string[]
          metadata?: Json
          quality_score?: number
          route_to?: string | null
          source?: string
          subject?: string | null
          summary?: string | null
          tags?: string[]
          title?: string
          topic?: string | null
          updated_at?: string
          usage_count?: number
          user_id?: string
          version?: number
        }
        Relationships: []
      }
      learning_classification_queue: {
        Row: {
          attempt_id: string | null
          attempts: number
          event_id: string
          id: string
          last_error: string | null
          processed_at: string | null
          queued_at: string
          status: string
          user_id: string
        }
        Insert: {
          attempt_id?: string | null
          attempts?: number
          event_id: string
          id?: string
          last_error?: string | null
          processed_at?: string | null
          queued_at?: string
          status?: string
          user_id: string
        }
        Update: {
          attempt_id?: string | null
          attempts?: number
          event_id?: string
          id?: string
          last_error?: string | null
          processed_at?: string | null
          queued_at?: string
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "learning_classification_queue_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: true
            referencedRelation: "learning_events"
            referencedColumns: ["id"]
          },
        ]
      }
      learning_classifications: {
        Row: {
          ai_explanation: string | null
          classified_at: string
          confidence_score: number | null
          created_at: string
          event_id: string
          id: string
          model: string | null
          primary_reason: string
          secondary_reasons: string[] | null
          user_id: string
        }
        Insert: {
          ai_explanation?: string | null
          classified_at?: string
          confidence_score?: number | null
          created_at?: string
          event_id: string
          id?: string
          model?: string | null
          primary_reason: string
          secondary_reasons?: string[] | null
          user_id: string
        }
        Update: {
          ai_explanation?: string | null
          classified_at?: string
          confidence_score?: number | null
          created_at?: string
          event_id?: string
          id?: string
          model?: string | null
          primary_reason?: string
          secondary_reasons?: string[] | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "learning_classifications_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "learning_events"
            referencedColumns: ["id"]
          },
        ]
      }
      learning_edges: {
        Row: {
          created_at: string
          id: string
          metadata: Json
          relation_type: string
          source_id: string
          target_id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          metadata?: Json
          relation_type: string
          source_id: string
          target_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          metadata?: Json
          relation_type?: string
          source_id?: string
          target_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "learning_edges_source_id_fkey"
            columns: ["source_id"]
            isOneToOne: false
            referencedRelation: "learning_objects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "learning_edges_target_id_fkey"
            columns: ["target_id"]
            isOneToOne: false
            referencedRelation: "learning_objects"
            referencedColumns: ["id"]
          },
        ]
      }
      learning_events: {
        Row: {
          accuracy: number | null
          attempt_id: string | null
          chapter: string | null
          completion_percentage: number | null
          concept_id: string | null
          concept_name: string | null
          confidence: number | null
          created_at: string
          dedupe_key: string | null
          device_type: string | null
          difficulty: string | null
          duration_seconds: number | null
          event_type: string
          exam: string | null
          exam_year: number | null
          id: string
          metadata: Json
          mock_name: string | null
          occurred_at: string
          outcome: string | null
          question_id: string | null
          question_source: string | null
          question_type: string | null
          score: number | null
          session_id: string | null
          source: string | null
          subject: string | null
          subtopic: string | null
          topic: string | null
          user_id: string
        }
        Insert: {
          accuracy?: number | null
          attempt_id?: string | null
          chapter?: string | null
          completion_percentage?: number | null
          concept_id?: string | null
          concept_name?: string | null
          confidence?: number | null
          created_at?: string
          dedupe_key?: string | null
          device_type?: string | null
          difficulty?: string | null
          duration_seconds?: number | null
          event_type: string
          exam?: string | null
          exam_year?: number | null
          id?: string
          metadata?: Json
          mock_name?: string | null
          occurred_at?: string
          outcome?: string | null
          question_id?: string | null
          question_source?: string | null
          question_type?: string | null
          score?: number | null
          session_id?: string | null
          source?: string | null
          subject?: string | null
          subtopic?: string | null
          topic?: string | null
          user_id: string
        }
        Update: {
          accuracy?: number | null
          attempt_id?: string | null
          chapter?: string | null
          completion_percentage?: number | null
          concept_id?: string | null
          concept_name?: string | null
          confidence?: number | null
          created_at?: string
          dedupe_key?: string | null
          device_type?: string | null
          difficulty?: string | null
          duration_seconds?: number | null
          event_type?: string
          exam?: string | null
          exam_year?: number | null
          id?: string
          metadata?: Json
          mock_name?: string | null
          occurred_at?: string
          outcome?: string | null
          question_id?: string | null
          question_source?: string | null
          question_type?: string | null
          score?: number | null
          session_id?: string | null
          source?: string | null
          subject?: string | null
          subtopic?: string | null
          topic?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "learning_events_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "learning_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      learning_insights: {
        Row: {
          body: string | null
          created_at: string
          dismissed_at: string | null
          id: string
          kind: string
          metric: Json
          source_event_id: string | null
          title: string
          user_id: string
        }
        Insert: {
          body?: string | null
          created_at?: string
          dismissed_at?: string | null
          id?: string
          kind: string
          metric?: Json
          source_event_id?: string | null
          title: string
          user_id: string
        }
        Update: {
          body?: string | null
          created_at?: string
          dismissed_at?: string | null
          id?: string
          kind?: string
          metric?: Json
          source_event_id?: string | null
          title?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "learning_insights_source_event_id_fkey"
            columns: ["source_event_id"]
            isOneToOne: false
            referencedRelation: "learning_events"
            referencedColumns: ["id"]
          },
        ]
      }
      learning_objects: {
        Row: {
          chapter: string | null
          created_at: string
          external_id: string | null
          id: string
          kind: string
          metadata: Json
          subject: string | null
          title: string
          updated_at: string
          user_id: string
        }
        Insert: {
          chapter?: string | null
          created_at?: string
          external_id?: string | null
          id?: string
          kind: string
          metadata?: Json
          subject?: string | null
          title: string
          updated_at?: string
          user_id: string
        }
        Update: {
          chapter?: string | null
          created_at?: string
          external_id?: string | null
          id?: string
          kind?: string
          metadata?: Json
          subject?: string | null
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      learning_sessions: {
        Row: {
          completion_rate: number | null
          created_at: string
          device_type: string | null
          duration_seconds: number | null
          ended_at: string | null
          event_count: number
          focus_score: number | null
          id: string
          interruption_count: number
          metadata: Json
          productivity_score: number | null
          started_at: string
          subjects: Json
          updated_at: string
          user_id: string
        }
        Insert: {
          completion_rate?: number | null
          created_at?: string
          device_type?: string | null
          duration_seconds?: number | null
          ended_at?: string | null
          event_count?: number
          focus_score?: number | null
          id?: string
          interruption_count?: number
          metadata?: Json
          productivity_score?: number | null
          started_at?: string
          subjects?: Json
          updated_at?: string
          user_id: string
        }
        Update: {
          completion_rate?: number | null
          created_at?: string
          device_type?: string | null
          duration_seconds?: number | null
          ended_at?: string | null
          event_count?: number
          focus_score?: number | null
          id?: string
          interruption_count?: number
          metadata?: Json
          productivity_score?: number | null
          started_at?: string
          subjects?: Json
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      mistakes: {
        Row: {
          chapter: string | null
          concept_id: string | null
          correct_answer: string | null
          created_at: string
          difficulty: number
          explanation: string | null
          frequency: number
          id: string
          last_seen_at: string
          mastery: number
          mistake_type: string
          next_review_at: string
          question_id: string | null
          question_text: string
          quiz_id: string | null
          resolved_at: string | null
          subject: string | null
          updated_at: string
          user_answer: string | null
          user_id: string
        }
        Insert: {
          chapter?: string | null
          concept_id?: string | null
          correct_answer?: string | null
          created_at?: string
          difficulty?: number
          explanation?: string | null
          frequency?: number
          id?: string
          last_seen_at?: string
          mastery?: number
          mistake_type?: string
          next_review_at?: string
          question_id?: string | null
          question_text: string
          quiz_id?: string | null
          resolved_at?: string | null
          subject?: string | null
          updated_at?: string
          user_answer?: string | null
          user_id: string
        }
        Update: {
          chapter?: string | null
          concept_id?: string | null
          correct_answer?: string | null
          created_at?: string
          difficulty?: number
          explanation?: string | null
          frequency?: number
          id?: string
          last_seen_at?: string
          mastery?: number
          mistake_type?: string
          next_review_at?: string
          question_id?: string | null
          question_text?: string
          quiz_id?: string | null
          resolved_at?: string | null
          subject?: string | null
          updated_at?: string
          user_answer?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "mistakes_concept_id_fkey"
            columns: ["concept_id"]
            isOneToOne: false
            referencedRelation: "concepts"
            referencedColumns: ["id"]
          },
        ]
      }
      mock_blueprint_versions: {
        Row: {
          ai_confidence: number | null
          blueprint_id: string
          change_summary: string | null
          created_at: string
          id: string
          metadata: Json
          raman_insights: Json
          schema: Json
          status: Database["public"]["Enums"]["mock_blueprint_status"]
          user_id: string
          validation_score: number | null
          version: number
        }
        Insert: {
          ai_confidence?: number | null
          blueprint_id: string
          change_summary?: string | null
          created_at?: string
          id?: string
          metadata?: Json
          raman_insights?: Json
          schema: Json
          status: Database["public"]["Enums"]["mock_blueprint_status"]
          user_id: string
          validation_score?: number | null
          version: number
        }
        Update: {
          ai_confidence?: number | null
          blueprint_id?: string
          change_summary?: string | null
          created_at?: string
          id?: string
          metadata?: Json
          raman_insights?: Json
          schema?: Json
          status?: Database["public"]["Enums"]["mock_blueprint_status"]
          user_id?: string
          validation_score?: number | null
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "mock_blueprint_versions_blueprint_id_fkey"
            columns: ["blueprint_id"]
            isOneToOne: false
            referencedRelation: "mock_blueprints"
            referencedColumns: ["id"]
          },
        ]
      }
      mock_blueprints: {
        Row: {
          ai_confidence: number | null
          created_at: string
          exam_id: string
          generated_mock_id: string | null
          generation_seed: number | null
          goal: string | null
          id: string
          metadata: Json
          name: string
          parent_blueprint_id: string | null
          raman_insights: Json
          schema: Json
          status: Database["public"]["Enums"]["mock_blueprint_status"]
          updated_at: string
          user_id: string
          validation_score: number | null
          version: number
        }
        Insert: {
          ai_confidence?: number | null
          created_at?: string
          exam_id: string
          generated_mock_id?: string | null
          generation_seed?: number | null
          goal?: string | null
          id?: string
          metadata?: Json
          name?: string
          parent_blueprint_id?: string | null
          raman_insights?: Json
          schema?: Json
          status?: Database["public"]["Enums"]["mock_blueprint_status"]
          updated_at?: string
          user_id: string
          validation_score?: number | null
          version?: number
        }
        Update: {
          ai_confidence?: number | null
          created_at?: string
          exam_id?: string
          generated_mock_id?: string | null
          generation_seed?: number | null
          goal?: string | null
          id?: string
          metadata?: Json
          name?: string
          parent_blueprint_id?: string | null
          raman_insights?: Json
          schema?: Json
          status?: Database["public"]["Enums"]["mock_blueprint_status"]
          updated_at?: string
          user_id?: string
          validation_score?: number | null
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "mock_blueprints_parent_blueprint_id_fkey"
            columns: ["parent_blueprint_id"]
            isOneToOne: false
            referencedRelation: "mock_blueprints"
            referencedColumns: ["id"]
          },
        ]
      }
      notification_ingestion_runs: {
        Row: {
          created_at: string
          error: string | null
          finished_at: string | null
          id: string
          items_new: number
          items_seen: number
          items_updated: number
          source_id: string | null
          source_slug: string
          started_at: string
          status: string
        }
        Insert: {
          created_at?: string
          error?: string | null
          finished_at?: string | null
          id?: string
          items_new?: number
          items_seen?: number
          items_updated?: number
          source_id?: string | null
          source_slug: string
          started_at?: string
          status?: string
        }
        Update: {
          created_at?: string
          error?: string | null
          finished_at?: string | null
          id?: string
          items_new?: number
          items_seen?: number
          items_updated?: number
          source_id?: string | null
          source_slug?: string
          started_at?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "notification_ingestion_runs_source_id_fkey"
            columns: ["source_id"]
            isOneToOne: false
            referencedRelation: "notification_ingestion_sources"
            referencedColumns: ["id"]
          },
        ]
      }
      notification_ingestion_sources: {
        Row: {
          adapter: string
          base_url: string | null
          category: string | null
          config: Json
          created_at: string
          display_name: string
          enabled: boolean
          id: string
          last_error: string | null
          last_run_at: string | null
          last_success_at: string | null
          schedule_cron: string | null
          slug: string
          updated_at: string
        }
        Insert: {
          adapter: string
          base_url?: string | null
          category?: string | null
          config?: Json
          created_at?: string
          display_name: string
          enabled?: boolean
          id?: string
          last_error?: string | null
          last_run_at?: string | null
          last_success_at?: string | null
          schedule_cron?: string | null
          slug: string
          updated_at?: string
        }
        Update: {
          adapter?: string
          base_url?: string | null
          category?: string | null
          config?: Json
          created_at?: string
          display_name?: string
          enabled?: boolean
          id?: string
          last_error?: string | null
          last_run_at?: string | null
          last_success_at?: string | null
          schedule_cron?: string | null
          slug?: string
          updated_at?: string
        }
        Relationships: []
      }
      notification_preferences: {
        Row: {
          channel_email: boolean
          channel_push: boolean
          daily_mission: boolean
          exam_deadlines: boolean
          quiet_hours_end: number
          quiet_hours_start: number
          revision_reminders: boolean
          streak_reminders: boolean
          updated_at: string
          user_id: string
          weekly_review: boolean
        }
        Insert: {
          channel_email?: boolean
          channel_push?: boolean
          daily_mission?: boolean
          exam_deadlines?: boolean
          quiet_hours_end?: number
          quiet_hours_start?: number
          revision_reminders?: boolean
          streak_reminders?: boolean
          updated_at?: string
          user_id: string
          weekly_review?: boolean
        }
        Update: {
          channel_email?: boolean
          channel_push?: boolean
          daily_mission?: boolean
          exam_deadlines?: boolean
          quiet_hours_end?: number
          quiet_hours_start?: number
          revision_reminders?: boolean
          streak_reminders?: boolean
          updated_at?: string
          user_id?: string
          weekly_review?: boolean
        }
        Relationships: []
      }
      nova_goals: {
        Row: {
          completed: boolean
          created_at: string
          description: string | null
          goal_date: string
          id: string
          progress: number
          target: number
          title: string
          updated_at: string
          user_id: string
        }
        Insert: {
          completed?: boolean
          created_at?: string
          description?: string | null
          goal_date?: string
          id?: string
          progress?: number
          target?: number
          title: string
          updated_at?: string
          user_id: string
        }
        Update: {
          completed?: boolean
          created_at?: string
          description?: string | null
          goal_date?: string
          id?: string
          progress?: number
          target?: number
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      nova_messages: {
        Row: {
          content: string
          created_at: string
          id: string
          metadata: Json
          role: string
          session_id: string
          user_id: string
        }
        Insert: {
          content: string
          created_at?: string
          id?: string
          metadata?: Json
          role: string
          session_id: string
          user_id: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          metadata?: Json
          role?: string
          session_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "nova_messages_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "nova_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      nova_recommendations: {
        Row: {
          chapter_id: string | null
          created_at: string
          description: string | null
          dismissed: boolean
          id: string
          kind: string
          link: string | null
          priority: number
          quiz_id: string | null
          score: number | null
          subject_id: string | null
          title: string
          updated_at: string
          user_id: string
        }
        Insert: {
          chapter_id?: string | null
          created_at?: string
          description?: string | null
          dismissed?: boolean
          id?: string
          kind: string
          link?: string | null
          priority?: number
          quiz_id?: string | null
          score?: number | null
          subject_id?: string | null
          title: string
          updated_at?: string
          user_id: string
        }
        Update: {
          chapter_id?: string | null
          created_at?: string
          description?: string | null
          dismissed?: boolean
          id?: string
          kind?: string
          link?: string | null
          priority?: number
          quiz_id?: string | null
          score?: number | null
          subject_id?: string | null
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "nova_recommendations_chapter_id_fkey"
            columns: ["chapter_id"]
            isOneToOne: false
            referencedRelation: "chapters"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "nova_recommendations_quiz_id_fkey"
            columns: ["quiz_id"]
            isOneToOne: false
            referencedRelation: "quizzes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "nova_recommendations_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["id"]
          },
        ]
      }
      nova_sessions: {
        Row: {
          created_at: string
          id: string
          title: string
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          title?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      pdf_chunks: {
        Row: {
          chapter_title: string | null
          chunk_index: number
          created_at: string
          document_id: string
          embedding: string | null
          embedding_model: string | null
          heading: string | null
          id: string
          kind: string
          page: number
          page_end: number | null
          section_id: string | null
          text: string
          tokens: number | null
          user_id: string
        }
        Insert: {
          chapter_title?: string | null
          chunk_index: number
          created_at?: string
          document_id: string
          embedding?: string | null
          embedding_model?: string | null
          heading?: string | null
          id?: string
          kind?: string
          page: number
          page_end?: number | null
          section_id?: string | null
          text: string
          tokens?: number | null
          user_id: string
        }
        Update: {
          chapter_title?: string | null
          chunk_index?: number
          created_at?: string
          document_id?: string
          embedding?: string | null
          embedding_model?: string | null
          heading?: string | null
          id?: string
          kind?: string
          page?: number
          page_end?: number | null
          section_id?: string | null
          text?: string
          tokens?: number | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "pdf_chunks_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "pdf_documents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pdf_chunks_section_id_fkey"
            columns: ["section_id"]
            isOneToOne: false
            referencedRelation: "pdf_sections"
            referencedColumns: ["id"]
          },
        ]
      }
      pdf_documents: {
        Row: {
          author: string | null
          chunk_count: number
          created_at: string
          extracted_at: string | null
          extraction_source: string
          extraction_status: string
          file_name: string
          file_size: number | null
          id: string
          indexed_at: string | null
          metadata: Json
          page_count: number | null
          storage_path: string
          subject: string | null
          title: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          author?: string | null
          chunk_count?: number
          created_at?: string
          extracted_at?: string | null
          extraction_source?: string
          extraction_status?: string
          file_name: string
          file_size?: number | null
          id?: string
          indexed_at?: string | null
          metadata?: Json
          page_count?: number | null
          storage_path: string
          subject?: string | null
          title?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          author?: string | null
          chunk_count?: number
          created_at?: string
          extracted_at?: string | null
          extraction_source?: string
          extraction_status?: string
          file_name?: string
          file_size?: number | null
          id?: string
          indexed_at?: string | null
          metadata?: Json
          page_count?: number | null
          storage_path?: string
          subject?: string | null
          title?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      pdf_reading_progress: {
        Row: {
          created_at: string
          current_page: number
          current_section_id: string | null
          document_id: string
          id: string
          last_read_at: string
          recent_pages: number[]
          seconds_read: number
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          current_page?: number
          current_section_id?: string | null
          document_id: string
          id?: string
          last_read_at?: string
          recent_pages?: number[]
          seconds_read?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          current_page?: number
          current_section_id?: string | null
          document_id?: string
          id?: string
          last_read_at?: string
          recent_pages?: number[]
          seconds_read?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "pdf_reading_progress_current_section_id_fkey"
            columns: ["current_section_id"]
            isOneToOne: false
            referencedRelation: "pdf_sections"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pdf_reading_progress_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "pdf_documents"
            referencedColumns: ["id"]
          },
        ]
      }
      pdf_search_history: {
        Row: {
          created_at: string
          document_id: string | null
          filters: Json
          id: string
          query: string
          result_count: number | null
          user_id: string
        }
        Insert: {
          created_at?: string
          document_id?: string | null
          filters?: Json
          id?: string
          query: string
          result_count?: number | null
          user_id: string
        }
        Update: {
          created_at?: string
          document_id?: string | null
          filters?: Json
          id?: string
          query?: string
          result_count?: number | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "pdf_search_history_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "pdf_documents"
            referencedColumns: ["id"]
          },
        ]
      }
      pdf_sections: {
        Row: {
          created_at: string
          document_id: string
          id: string
          kind: string
          level: number
          page_end: number | null
          page_start: number | null
          parent_id: string | null
          snippet: string | null
          sort_order: number
          title: string
          user_id: string
        }
        Insert: {
          created_at?: string
          document_id: string
          id?: string
          kind?: string
          level?: number
          page_end?: number | null
          page_start?: number | null
          parent_id?: string | null
          snippet?: string | null
          sort_order?: number
          title: string
          user_id: string
        }
        Update: {
          created_at?: string
          document_id?: string
          id?: string
          kind?: string
          level?: number
          page_end?: number | null
          page_start?: number | null
          parent_id?: string | null
          snippet?: string | null
          sort_order?: number
          title?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "pdf_sections_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "pdf_documents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pdf_sections_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "pdf_sections"
            referencedColumns: ["id"]
          },
        ]
      }
      pdf_selection_marks: {
        Row: {
          chapter_title: string | null
          color: string | null
          created_at: string
          document_id: string
          id: string
          kind: string
          note: string | null
          page: number
          selected_text: string
          user_id: string
        }
        Insert: {
          chapter_title?: string | null
          color?: string | null
          created_at?: string
          document_id: string
          id?: string
          kind: string
          note?: string | null
          page: number
          selected_text: string
          user_id: string
        }
        Update: {
          chapter_title?: string | null
          color?: string | null
          created_at?: string
          document_id?: string
          id?: string
          kind?: string
          note?: string | null
          page?: number
          selected_text?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "pdf_selection_marks_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "pdf_documents"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          bio: string | null
          city: string | null
          created_at: string
          full_name: string | null
          id: string
          institution_kind: string | null
          institution_name: string | null
          learner_profile: Json
          onboarding_completed_at: string | null
          onboarding_skipped_at: string | null
          onboarding_step: number
          state: string | null
          updated_at: string
        }
        Insert: {
          avatar_url?: string | null
          bio?: string | null
          city?: string | null
          created_at?: string
          full_name?: string | null
          id: string
          institution_kind?: string | null
          institution_name?: string | null
          learner_profile?: Json
          onboarding_completed_at?: string | null
          onboarding_skipped_at?: string | null
          onboarding_step?: number
          state?: string | null
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          bio?: string | null
          city?: string | null
          created_at?: string
          full_name?: string | null
          id?: string
          institution_kind?: string | null
          institution_name?: string | null
          learner_profile?: Json
          onboarding_completed_at?: string | null
          onboarding_skipped_at?: string | null
          onboarding_step?: number
          state?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      pyq_bookmarks: {
        Row: {
          created_at: string
          id: string
          note: string | null
          question_id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          note?: string | null
          question_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          note?: string | null
          question_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "pyq_bookmarks_question_id_fkey"
            columns: ["question_id"]
            isOneToOne: false
            referencedRelation: "pyq_questions"
            referencedColumns: ["id"]
          },
        ]
      }
      pyq_clusters: {
        Row: {
          canonical_question_id: string | null
          centroid: string | null
          chapter_id: string | null
          concept_id: string | null
          created_at: string
          exam_id: string
          id: string
          label: string | null
          size: number
          subject_id: string | null
          topic_id: string | null
          updated_at: string
        }
        Insert: {
          canonical_question_id?: string | null
          centroid?: string | null
          chapter_id?: string | null
          concept_id?: string | null
          created_at?: string
          exam_id: string
          id?: string
          label?: string | null
          size?: number
          subject_id?: string | null
          topic_id?: string | null
          updated_at?: string
        }
        Update: {
          canonical_question_id?: string | null
          centroid?: string | null
          chapter_id?: string | null
          concept_id?: string | null
          created_at?: string
          exam_id?: string
          id?: string
          label?: string | null
          size?: number
          subject_id?: string | null
          topic_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "pyq_clusters_canonical_question_id_fkey"
            columns: ["canonical_question_id"]
            isOneToOne: false
            referencedRelation: "pyq_questions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pyq_clusters_chapter_id_fkey"
            columns: ["chapter_id"]
            isOneToOne: false
            referencedRelation: "exam_chapters"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pyq_clusters_concept_id_fkey"
            columns: ["concept_id"]
            isOneToOne: false
            referencedRelation: "concepts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pyq_clusters_exam_id_fkey"
            columns: ["exam_id"]
            isOneToOne: false
            referencedRelation: "exams"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pyq_clusters_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "exam_subjects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pyq_clusters_topic_id_fkey"
            columns: ["topic_id"]
            isOneToOne: false
            referencedRelation: "exam_topics"
            referencedColumns: ["id"]
          },
        ]
      }
      pyq_concept_weights: {
        Row: {
          chapter_id: string | null
          concept_id: string | null
          difficulty_mean: number | null
          exam_id: string
          frequency: number
          id: string
          last_seen_year: number | null
          predicted_importance: number
          subject_id: string | null
          topic_id: string | null
          trend_slope: number
          updated_at: string
          weighted_frequency: number
        }
        Insert: {
          chapter_id?: string | null
          concept_id?: string | null
          difficulty_mean?: number | null
          exam_id: string
          frequency?: number
          id?: string
          last_seen_year?: number | null
          predicted_importance?: number
          subject_id?: string | null
          topic_id?: string | null
          trend_slope?: number
          updated_at?: string
          weighted_frequency?: number
        }
        Update: {
          chapter_id?: string | null
          concept_id?: string | null
          difficulty_mean?: number | null
          exam_id?: string
          frequency?: number
          id?: string
          last_seen_year?: number | null
          predicted_importance?: number
          subject_id?: string | null
          topic_id?: string | null
          trend_slope?: number
          updated_at?: string
          weighted_frequency?: number
        }
        Relationships: [
          {
            foreignKeyName: "pyq_concept_weights_chapter_id_fkey"
            columns: ["chapter_id"]
            isOneToOne: false
            referencedRelation: "exam_chapters"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pyq_concept_weights_concept_id_fkey"
            columns: ["concept_id"]
            isOneToOne: false
            referencedRelation: "concepts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pyq_concept_weights_exam_id_fkey"
            columns: ["exam_id"]
            isOneToOne: false
            referencedRelation: "exams"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pyq_concept_weights_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "exam_subjects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pyq_concept_weights_topic_id_fkey"
            columns: ["topic_id"]
            isOneToOne: false
            referencedRelation: "exam_topics"
            referencedColumns: ["id"]
          },
        ]
      }
      pyq_embeddings: {
        Row: {
          embedding: string
          model_version: string
          question_id: string
          updated_at: string
        }
        Insert: {
          embedding: string
          model_version?: string
          question_id: string
          updated_at?: string
        }
        Update: {
          embedding?: string
          model_version?: string
          question_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "pyq_embeddings_question_id_fkey"
            columns: ["question_id"]
            isOneToOne: true
            referencedRelation: "pyq_questions"
            referencedColumns: ["id"]
          },
        ]
      }
      pyq_flags: {
        Row: {
          created_at: string
          flag_type: string
          id: string
          question_id: string
          reason: string | null
          resolved_at: string | null
          user_id: string
        }
        Insert: {
          created_at?: string
          flag_type?: string
          id?: string
          question_id: string
          reason?: string | null
          resolved_at?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          flag_type?: string
          id?: string
          question_id?: string
          reason?: string | null
          resolved_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "pyq_flags_question_id_fkey"
            columns: ["question_id"]
            isOneToOne: false
            referencedRelation: "pyq_questions"
            referencedColumns: ["id"]
          },
        ]
      }
      pyq_papers: {
        Row: {
          created_at: string
          duration_minutes: number | null
          exam_id: string
          id: string
          is_official: boolean
          language: string | null
          metadata: Json
          paper_date: string | null
          paper_name: string | null
          shift: string | null
          source: string | null
          source_url: string | null
          total_marks: number | null
          total_questions: number | null
          updated_at: string
          year: number
        }
        Insert: {
          created_at?: string
          duration_minutes?: number | null
          exam_id: string
          id?: string
          is_official?: boolean
          language?: string | null
          metadata?: Json
          paper_date?: string | null
          paper_name?: string | null
          shift?: string | null
          source?: string | null
          source_url?: string | null
          total_marks?: number | null
          total_questions?: number | null
          updated_at?: string
          year: number
        }
        Update: {
          created_at?: string
          duration_minutes?: number | null
          exam_id?: string
          id?: string
          is_official?: boolean
          language?: string | null
          metadata?: Json
          paper_date?: string | null
          paper_name?: string | null
          shift?: string | null
          source?: string | null
          source_url?: string | null
          total_marks?: number | null
          total_questions?: number | null
          updated_at?: string
          year?: number
        }
        Relationships: [
          {
            foreignKeyName: "pyq_papers_exam_id_fkey"
            columns: ["exam_id"]
            isOneToOne: false
            referencedRelation: "exams"
            referencedColumns: ["id"]
          },
        ]
      }
      pyq_practice_sessions: {
        Row: {
          accuracy: number | null
          answered_count: number
          avg_time_per_question: number | null
          confidence_score: number | null
          correct_count: number
          created_at: string
          duration_seconds: number | null
          exam_id: string | null
          filters: Json
          id: string
          is_timed: boolean
          max_score: number | null
          mode: Database["public"]["Enums"]["pyq_session_mode"]
          predicted_readiness: number | null
          question_ids: string[]
          report: Json
          score: number | null
          skipped_count: number
          source: Database["public"]["Enums"]["pyq_session_source"]
          started_at: string
          status: Database["public"]["Enums"]["pyq_session_status"]
          strong_topics: Json
          submitted_at: string | null
          time_limit_seconds: number | null
          topic_breakdown: Json
          total_questions: number
          updated_at: string
          user_id: string
          weak_topics: Json
          wrong_count: number
        }
        Insert: {
          accuracy?: number | null
          answered_count?: number
          avg_time_per_question?: number | null
          confidence_score?: number | null
          correct_count?: number
          created_at?: string
          duration_seconds?: number | null
          exam_id?: string | null
          filters?: Json
          id?: string
          is_timed?: boolean
          max_score?: number | null
          mode: Database["public"]["Enums"]["pyq_session_mode"]
          predicted_readiness?: number | null
          question_ids?: string[]
          report?: Json
          score?: number | null
          skipped_count?: number
          source?: Database["public"]["Enums"]["pyq_session_source"]
          started_at?: string
          status?: Database["public"]["Enums"]["pyq_session_status"]
          strong_topics?: Json
          submitted_at?: string | null
          time_limit_seconds?: number | null
          topic_breakdown?: Json
          total_questions?: number
          updated_at?: string
          user_id: string
          weak_topics?: Json
          wrong_count?: number
        }
        Update: {
          accuracy?: number | null
          answered_count?: number
          avg_time_per_question?: number | null
          confidence_score?: number | null
          correct_count?: number
          created_at?: string
          duration_seconds?: number | null
          exam_id?: string | null
          filters?: Json
          id?: string
          is_timed?: boolean
          max_score?: number | null
          mode?: Database["public"]["Enums"]["pyq_session_mode"]
          predicted_readiness?: number | null
          question_ids?: string[]
          report?: Json
          score?: number | null
          skipped_count?: number
          source?: Database["public"]["Enums"]["pyq_session_source"]
          started_at?: string
          status?: Database["public"]["Enums"]["pyq_session_status"]
          strong_topics?: Json
          submitted_at?: string | null
          time_limit_seconds?: number | null
          topic_breakdown?: Json
          total_questions?: number
          updated_at?: string
          user_id?: string
          weak_topics?: Json
          wrong_count?: number
        }
        Relationships: [
          {
            foreignKeyName: "pyq_practice_sessions_exam_id_fkey"
            columns: ["exam_id"]
            isOneToOne: false
            referencedRelation: "exams"
            referencedColumns: ["id"]
          },
        ]
      }
      pyq_question_clusters: {
        Row: {
          cluster_id: string
          question_id: string
          similarity: number
        }
        Insert: {
          cluster_id: string
          question_id: string
          similarity?: number
        }
        Update: {
          cluster_id?: string
          question_id?: string
          similarity?: number
        }
        Relationships: [
          {
            foreignKeyName: "pyq_question_clusters_cluster_id_fkey"
            columns: ["cluster_id"]
            isOneToOne: false
            referencedRelation: "pyq_clusters"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pyq_question_clusters_question_id_fkey"
            columns: ["question_id"]
            isOneToOne: false
            referencedRelation: "pyq_questions"
            referencedColumns: ["id"]
          },
        ]
      }
      pyq_questions: {
        Row: {
          ai_model: string | null
          chapter: string | null
          chapter_id: string | null
          concept_id: string | null
          correct_answer: Json
          created_at: string
          created_by: string | null
          difficulty: Database["public"]["Enums"]["pyq_difficulty"]
          exam_id: string
          expected_time_seconds: number | null
          explanation: string | null
          explanation_html: string | null
          hints: Json
          id: string
          is_ai_generated: boolean
          marks: number | null
          metadata: Json
          negative_marks: number | null
          options: Json
          paper_id: string | null
          passage: string | null
          quality_score: number | null
          question_number: number | null
          question_type: Database["public"]["Enums"]["pyq_question_type"]
          source: string | null
          stem: string
          stem_html: string | null
          subject: string | null
          subject_id: string | null
          tags: string[]
          times_asked: number
          topic: string | null
          topic_id: string | null
          updated_at: string
          year: number | null
        }
        Insert: {
          ai_model?: string | null
          chapter?: string | null
          chapter_id?: string | null
          concept_id?: string | null
          correct_answer?: Json
          created_at?: string
          created_by?: string | null
          difficulty?: Database["public"]["Enums"]["pyq_difficulty"]
          exam_id: string
          expected_time_seconds?: number | null
          explanation?: string | null
          explanation_html?: string | null
          hints?: Json
          id?: string
          is_ai_generated?: boolean
          marks?: number | null
          metadata?: Json
          negative_marks?: number | null
          options?: Json
          paper_id?: string | null
          passage?: string | null
          quality_score?: number | null
          question_number?: number | null
          question_type?: Database["public"]["Enums"]["pyq_question_type"]
          source?: string | null
          stem: string
          stem_html?: string | null
          subject?: string | null
          subject_id?: string | null
          tags?: string[]
          times_asked?: number
          topic?: string | null
          topic_id?: string | null
          updated_at?: string
          year?: number | null
        }
        Update: {
          ai_model?: string | null
          chapter?: string | null
          chapter_id?: string | null
          concept_id?: string | null
          correct_answer?: Json
          created_at?: string
          created_by?: string | null
          difficulty?: Database["public"]["Enums"]["pyq_difficulty"]
          exam_id?: string
          expected_time_seconds?: number | null
          explanation?: string | null
          explanation_html?: string | null
          hints?: Json
          id?: string
          is_ai_generated?: boolean
          marks?: number | null
          metadata?: Json
          negative_marks?: number | null
          options?: Json
          paper_id?: string | null
          passage?: string | null
          quality_score?: number | null
          question_number?: number | null
          question_type?: Database["public"]["Enums"]["pyq_question_type"]
          source?: string | null
          stem?: string
          stem_html?: string | null
          subject?: string | null
          subject_id?: string | null
          tags?: string[]
          times_asked?: number
          topic?: string | null
          topic_id?: string | null
          updated_at?: string
          year?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "pyq_questions_chapter_id_fkey"
            columns: ["chapter_id"]
            isOneToOne: false
            referencedRelation: "exam_chapters"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pyq_questions_concept_id_fkey"
            columns: ["concept_id"]
            isOneToOne: false
            referencedRelation: "concepts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pyq_questions_exam_id_fkey"
            columns: ["exam_id"]
            isOneToOne: false
            referencedRelation: "exams"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pyq_questions_paper_id_fkey"
            columns: ["paper_id"]
            isOneToOne: false
            referencedRelation: "pyq_papers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pyq_questions_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "exam_subjects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pyq_questions_topic_id_fkey"
            columns: ["topic_id"]
            isOneToOne: false
            referencedRelation: "exam_topics"
            referencedColumns: ["id"]
          },
        ]
      }
      pyq_session_attempts: {
        Row: {
          answered_at: string | null
          confidence: string | null
          created_at: string
          id: string
          is_correct: boolean | null
          is_flagged: boolean
          is_skipped: boolean
          marks_awarded: number | null
          question_id: string
          question_index: number
          session_id: string
          time_taken_seconds: number | null
          user_answer: Json | null
          user_id: string
        }
        Insert: {
          answered_at?: string | null
          confidence?: string | null
          created_at?: string
          id?: string
          is_correct?: boolean | null
          is_flagged?: boolean
          is_skipped?: boolean
          marks_awarded?: number | null
          question_id: string
          question_index: number
          session_id: string
          time_taken_seconds?: number | null
          user_answer?: Json | null
          user_id: string
        }
        Update: {
          answered_at?: string | null
          confidence?: string | null
          created_at?: string
          id?: string
          is_correct?: boolean | null
          is_flagged?: boolean
          is_skipped?: boolean
          marks_awarded?: number | null
          question_id?: string
          question_index?: number
          session_id?: string
          time_taken_seconds?: number | null
          user_answer?: Json | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "pyq_session_attempts_question_id_fkey"
            columns: ["question_id"]
            isOneToOne: false
            referencedRelation: "pyq_questions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pyq_session_attempts_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "pyq_practice_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      pyq_yearly_stats: {
        Row: {
          avg_difficulty: number | null
          avg_marks: number | null
          chapter_id: string | null
          count: number
          exam_id: string
          id: string
          subject_id: string | null
          topic_id: string | null
          updated_at: string
          year: number
        }
        Insert: {
          avg_difficulty?: number | null
          avg_marks?: number | null
          chapter_id?: string | null
          count?: number
          exam_id: string
          id?: string
          subject_id?: string | null
          topic_id?: string | null
          updated_at?: string
          year: number
        }
        Update: {
          avg_difficulty?: number | null
          avg_marks?: number | null
          chapter_id?: string | null
          count?: number
          exam_id?: string
          id?: string
          subject_id?: string | null
          topic_id?: string | null
          updated_at?: string
          year?: number
        }
        Relationships: [
          {
            foreignKeyName: "pyq_yearly_stats_chapter_id_fkey"
            columns: ["chapter_id"]
            isOneToOne: false
            referencedRelation: "exam_chapters"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pyq_yearly_stats_exam_id_fkey"
            columns: ["exam_id"]
            isOneToOne: false
            referencedRelation: "exams"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pyq_yearly_stats_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "exam_subjects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pyq_yearly_stats_topic_id_fkey"
            columns: ["topic_id"]
            isOneToOne: false
            referencedRelation: "exam_topics"
            referencedColumns: ["id"]
          },
        ]
      }
      quest_attempts: {
        Row: {
          accuracy_pct: number | null
          avg_time_ms: number | null
          completed_at: string | null
          current_room_index: number
          hints_used: number
          id: string
          medal: string | null
          quest_id: string
          retries: number
          started_at: string
          state: Json
          status: string
          updated_at: string
          user_id: string
          xp_earned: number
        }
        Insert: {
          accuracy_pct?: number | null
          avg_time_ms?: number | null
          completed_at?: string | null
          current_room_index?: number
          hints_used?: number
          id?: string
          medal?: string | null
          quest_id: string
          retries?: number
          started_at?: string
          state?: Json
          status?: string
          updated_at?: string
          user_id: string
          xp_earned?: number
        }
        Update: {
          accuracy_pct?: number | null
          avg_time_ms?: number | null
          completed_at?: string | null
          current_room_index?: number
          hints_used?: number
          id?: string
          medal?: string | null
          quest_id?: string
          retries?: number
          started_at?: string
          state?: Json
          status?: string
          updated_at?: string
          user_id?: string
          xp_earned?: number
        }
        Relationships: [
          {
            foreignKeyName: "quest_attempts_quest_id_fkey"
            columns: ["quest_id"]
            isOneToOne: false
            referencedRelation: "quest_definitions"
            referencedColumns: ["id"]
          },
        ]
      }
      quest_definitions: {
        Row: {
          blueprint: Json
          chapter: string | null
          concept_keys: Json
          created_at: string
          difficulty: string
          estimated_minutes: number
          exam: string | null
          id: string
          owner_id: string
          source_id: string | null
          source_kind: string
          subject: string | null
          subtitle: string | null
          title: string
          updated_at: string
        }
        Insert: {
          blueprint: Json
          chapter?: string | null
          concept_keys?: Json
          created_at?: string
          difficulty?: string
          estimated_minutes?: number
          exam?: string | null
          id?: string
          owner_id: string
          source_id?: string | null
          source_kind: string
          subject?: string | null
          subtitle?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          blueprint?: Json
          chapter?: string | null
          concept_keys?: Json
          created_at?: string
          difficulty?: string
          estimated_minutes?: number
          exam?: string | null
          id?: string
          owner_id?: string
          source_id?: string | null
          source_kind?: string
          subject?: string | null
          subtitle?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      quest_room_results: {
        Row: {
          accuracy_pct: number
          attempt_id: string
          challenge_kind: string
          concept_keys: Json
          created_at: string
          hints_used: number
          id: string
          quest_id: string
          raw_result: Json
          room_index: number
          time_ms: number
          user_id: string
        }
        Insert: {
          accuracy_pct: number
          attempt_id: string
          challenge_kind: string
          concept_keys?: Json
          created_at?: string
          hints_used?: number
          id?: string
          quest_id: string
          raw_result?: Json
          room_index: number
          time_ms: number
          user_id: string
        }
        Update: {
          accuracy_pct?: number
          attempt_id?: string
          challenge_kind?: string
          concept_keys?: Json
          created_at?: string
          hints_used?: number
          id?: string
          quest_id?: string
          raw_result?: Json
          room_index?: number
          time_ms?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "quest_room_results_attempt_id_fkey"
            columns: ["attempt_id"]
            isOneToOne: false
            referencedRelation: "quest_attempts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quest_room_results_quest_id_fkey"
            columns: ["quest_id"]
            isOneToOne: false
            referencedRelation: "quest_definitions"
            referencedColumns: ["id"]
          },
        ]
      }
      questions: {
        Row: {
          correct_index: number
          explanation: string | null
          id: string
          options: Json
          question: string
          quiz_id: string
          sort_order: number
        }
        Insert: {
          correct_index: number
          explanation?: string | null
          id?: string
          options: Json
          question: string
          quiz_id: string
          sort_order?: number
        }
        Update: {
          correct_index?: number
          explanation?: string | null
          id?: string
          options?: Json
          question?: string
          quiz_id?: string
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "questions_quiz_id_fkey"
            columns: ["quiz_id"]
            isOneToOne: false
            referencedRelation: "quizzes"
            referencedColumns: ["id"]
          },
        ]
      }
      quiz_attempts: {
        Row: {
          answers: Json | null
          correct_count: number
          created_at: string
          duration_seconds: number
          id: string
          quiz_id: string
          score: number
          total_count: number
          user_id: string
        }
        Insert: {
          answers?: Json | null
          correct_count?: number
          created_at?: string
          duration_seconds?: number
          id?: string
          quiz_id: string
          score?: number
          total_count?: number
          user_id: string
        }
        Update: {
          answers?: Json | null
          correct_count?: number
          created_at?: string
          duration_seconds?: number
          id?: string
          quiz_id?: string
          score?: number
          total_count?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "quiz_attempts_quiz_id_fkey"
            columns: ["quiz_id"]
            isOneToOne: false
            referencedRelation: "quizzes"
            referencedColumns: ["id"]
          },
        ]
      }
      quizzes: {
        Row: {
          chapter_id: string | null
          created_at: string
          description: string | null
          duration_seconds: number
          id: string
          is_daily: boolean
          marks_per_question: number
          negative_marking: number
          subject_id: string | null
          title: string
        }
        Insert: {
          chapter_id?: string | null
          created_at?: string
          description?: string | null
          duration_seconds?: number
          id?: string
          is_daily?: boolean
          marks_per_question?: number
          negative_marking?: number
          subject_id?: string | null
          title: string
        }
        Update: {
          chapter_id?: string | null
          created_at?: string
          description?: string | null
          duration_seconds?: number
          id?: string
          is_daily?: boolean
          marks_per_question?: number
          negative_marking?: number
          subject_id?: string | null
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "quizzes_chapter_id_fkey"
            columns: ["chapter_id"]
            isOneToOne: false
            referencedRelation: "chapters"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quizzes_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["id"]
          },
        ]
      }
      raman_analytics_events: {
        Row: {
          chapter: string | null
          concept: string | null
          conversation_id: string | null
          created_at: string
          event_type: string
          exam: string | null
          id: string
          quality_score: number | null
          related_event_id: string | null
          self_review: Json
          signals: Json
          subject: string | null
          surface: string | null
          user_id: string
        }
        Insert: {
          chapter?: string | null
          concept?: string | null
          conversation_id?: string | null
          created_at?: string
          event_type: string
          exam?: string | null
          id?: string
          quality_score?: number | null
          related_event_id?: string | null
          self_review?: Json
          signals?: Json
          subject?: string | null
          surface?: string | null
          user_id: string
        }
        Update: {
          chapter?: string | null
          concept?: string | null
          conversation_id?: string | null
          created_at?: string
          event_type?: string
          exam?: string | null
          id?: string
          quality_score?: number | null
          related_event_id?: string | null
          self_review?: Json
          signals?: Json
          subject?: string | null
          surface?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "raman_analytics_events_related_event_id_fkey"
            columns: ["related_event_id"]
            isOneToOne: false
            referencedRelation: "raman_analytics_events"
            referencedColumns: ["id"]
          },
        ]
      }
      raman_artifacts: {
        Row: {
          conversation_id: string | null
          created_at: string
          id: string
          kind: string
          message_id: string | null
          payload: Json
          title: string
          updated_at: string
          user_id: string
        }
        Insert: {
          conversation_id?: string | null
          created_at?: string
          id?: string
          kind: string
          message_id?: string | null
          payload?: Json
          title: string
          updated_at?: string
          user_id: string
        }
        Update: {
          conversation_id?: string | null
          created_at?: string
          id?: string
          kind?: string
          message_id?: string | null
          payload?: Json
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "raman_artifacts_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "raman_conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "raman_artifacts_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "raman_messages"
            referencedColumns: ["id"]
          },
        ]
      }
      raman_conversations: {
        Row: {
          context: Json
          created_at: string
          id: string
          last_message_at: string | null
          surface: string | null
          title: string
          updated_at: string
          user_id: string
        }
        Insert: {
          context?: Json
          created_at?: string
          id?: string
          last_message_at?: string | null
          surface?: string | null
          title?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          context?: Json
          created_at?: string
          id?: string
          last_message_at?: string | null
          surface?: string | null
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      raman_messages: {
        Row: {
          content: string
          context: Json
          conversation_id: string
          created_at: string
          id: string
          model: string | null
          provider: string | null
          role: string
          tokens_completion: number | null
          tokens_prompt: number | null
          user_id: string
        }
        Insert: {
          content: string
          context?: Json
          conversation_id: string
          created_at?: string
          id?: string
          model?: string | null
          provider?: string | null
          role: string
          tokens_completion?: number | null
          tokens_prompt?: number | null
          user_id: string
        }
        Update: {
          content?: string
          context?: Json
          conversation_id?: string
          created_at?: string
          id?: string
          model?: string | null
          provider?: string | null
          role?: string
          tokens_completion?: number | null
          tokens_prompt?: number | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "raman_messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "raman_conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      raman_priority_scores: {
        Row: {
          computed_at: string
          concept_id: string
          confidence: number
          factors: Json
          id: string
          score: number
          user_id: string
        }
        Insert: {
          computed_at?: string
          concept_id: string
          confidence?: number
          factors?: Json
          id?: string
          score?: number
          user_id: string
        }
        Update: {
          computed_at?: string
          concept_id?: string
          confidence?: number
          factors?: Json
          id?: string
          score?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "raman_priority_scores_concept_id_fkey"
            columns: ["concept_id"]
            isOneToOne: false
            referencedRelation: "concepts"
            referencedColumns: ["id"]
          },
        ]
      }
      raman_rate_buckets: {
        Row: {
          bucket: string
          count: number
          user_id: string
        }
        Insert: {
          bucket: string
          count?: number
          user_id: string
        }
        Update: {
          bucket?: string
          count?: number
          user_id?: string
        }
        Relationships: []
      }
      raman_user_memory: {
        Row: {
          category: string | null
          content: string
          created_at: string
          id: string
          pinned: boolean
          updated_at: string
          user_id: string
        }
        Insert: {
          category?: string | null
          content: string
          created_at?: string
          id?: string
          pinned?: boolean
          updated_at?: string
          user_id: string
        }
        Update: {
          category?: string | null
          content?: string
          created_at?: string
          id?: string
          pinned?: boolean
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      reader_annotations: {
        Row: {
          archived: boolean
          body: string
          created_at: string
          highlight_id: string | null
          id: string
          note_id: string
          paragraph_index: number | null
          pinned: boolean
          tags: string[]
          updated_at: string
          user_id: string
        }
        Insert: {
          archived?: boolean
          body?: string
          created_at?: string
          highlight_id?: string | null
          id?: string
          note_id: string
          paragraph_index?: number | null
          pinned?: boolean
          tags?: string[]
          updated_at?: string
          user_id: string
        }
        Update: {
          archived?: boolean
          body?: string
          created_at?: string
          highlight_id?: string | null
          id?: string
          note_id?: string
          paragraph_index?: number | null
          pinned?: boolean
          tags?: string[]
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "reader_annotations_highlight_id_fkey"
            columns: ["highlight_id"]
            isOneToOne: false
            referencedRelation: "reader_highlights"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reader_annotations_note_id_fkey"
            columns: ["note_id"]
            isOneToOne: false
            referencedRelation: "ai_notes"
            referencedColumns: ["id"]
          },
        ]
      }
      reader_bookmarks: {
        Row: {
          anchor: string | null
          created_at: string
          id: string
          kind: string
          name: string | null
          note_id: string
          paragraph_index: number | null
          pinned: boolean
          updated_at: string
          user_id: string
        }
        Insert: {
          anchor?: string | null
          created_at?: string
          id?: string
          kind?: string
          name?: string | null
          note_id: string
          paragraph_index?: number | null
          pinned?: boolean
          updated_at?: string
          user_id: string
        }
        Update: {
          anchor?: string | null
          created_at?: string
          id?: string
          kind?: string
          name?: string | null
          note_id?: string
          paragraph_index?: number | null
          pinned?: boolean
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "reader_bookmarks_note_id_fkey"
            columns: ["note_id"]
            isOneToOne: false
            referencedRelation: "ai_notes"
            referencedColumns: ["id"]
          },
        ]
      }
      reader_events: {
        Row: {
          created_at: string
          event_type: string
          id: string
          note_id: string | null
          payload: Json
          user_id: string
        }
        Insert: {
          created_at?: string
          event_type: string
          id?: string
          note_id?: string | null
          payload?: Json
          user_id: string
        }
        Update: {
          created_at?: string
          event_type?: string
          id?: string
          note_id?: string | null
          payload?: Json
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "reader_events_note_id_fkey"
            columns: ["note_id"]
            isOneToOne: false
            referencedRelation: "ai_notes"
            referencedColumns: ["id"]
          },
        ]
      }
      reader_highlights: {
        Row: {
          color: string
          concept: string | null
          created_at: string
          id: string
          label: string | null
          note_id: string
          paragraph_index: number | null
          prefix: string | null
          quote: string
          suffix: string | null
          tags: string[]
          updated_at: string
          user_id: string
        }
        Insert: {
          color?: string
          concept?: string | null
          created_at?: string
          id?: string
          label?: string | null
          note_id: string
          paragraph_index?: number | null
          prefix?: string | null
          quote: string
          suffix?: string | null
          tags?: string[]
          updated_at?: string
          user_id: string
        }
        Update: {
          color?: string
          concept?: string | null
          created_at?: string
          id?: string
          label?: string | null
          note_id?: string
          paragraph_index?: number | null
          prefix?: string | null
          quote?: string
          suffix?: string | null
          tags?: string[]
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "reader_highlights_note_id_fkey"
            columns: ["note_id"]
            isOneToOne: false
            referencedRelation: "ai_notes"
            referencedColumns: ["id"]
          },
        ]
      }
      recovery_tasks: {
        Row: {
          bucket: string
          completed_at: string | null
          created_at: string
          description: string | null
          due_at: string | null
          estimated_minutes: number | null
          id: string
          kind: string
          payload: Json
          source_profile_version: number | null
          status: string
          title: string
          updated_at: string
          user_id: string
        }
        Insert: {
          bucket: string
          completed_at?: string | null
          created_at?: string
          description?: string | null
          due_at?: string | null
          estimated_minutes?: number | null
          id?: string
          kind: string
          payload?: Json
          source_profile_version?: number | null
          status?: string
          title: string
          updated_at?: string
          user_id: string
        }
        Update: {
          bucket?: string
          completed_at?: string | null
          created_at?: string
          description?: string | null
          due_at?: string | null
          estimated_minutes?: number | null
          id?: string
          kind?: string
          payload?: Json
          source_profile_version?: number | null
          status?: string
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      referral_attributions: {
        Row: {
          converted_at: string | null
          converted_user_id: string | null
          created_at: string
          expires_at: string
          first_seen_at: string
          id: string
          ip_hash: string | null
          referral_code: string
          source: string | null
          user_agent_hash: string | null
          utm_campaign: string | null
          utm_medium: string | null
          utm_source: string | null
          visitor_hash: string
        }
        Insert: {
          converted_at?: string | null
          converted_user_id?: string | null
          created_at?: string
          expires_at?: string
          first_seen_at?: string
          id?: string
          ip_hash?: string | null
          referral_code: string
          source?: string | null
          user_agent_hash?: string | null
          utm_campaign?: string | null
          utm_medium?: string | null
          utm_source?: string | null
          visitor_hash: string
        }
        Update: {
          converted_at?: string | null
          converted_user_id?: string | null
          created_at?: string
          expires_at?: string
          first_seen_at?: string
          id?: string
          ip_hash?: string | null
          referral_code?: string
          source?: string | null
          user_agent_hash?: string | null
          utm_campaign?: string | null
          utm_medium?: string | null
          utm_source?: string | null
          visitor_hash?: string
        }
        Relationships: []
      }
      referral_campaigns: {
        Row: {
          active: boolean
          badge_slug: string | null
          created_at: string
          description: string | null
          ends_at: string | null
          id: string
          key: string
          name: string
          reward_multiplier: number
          rewards: Json
          rules: Json
          season_key: string | null
          starts_at: string | null
          theme_tokens: Json
          updated_at: string
        }
        Insert: {
          active?: boolean
          badge_slug?: string | null
          created_at?: string
          description?: string | null
          ends_at?: string | null
          id?: string
          key: string
          name: string
          reward_multiplier?: number
          rewards?: Json
          rules?: Json
          season_key?: string | null
          starts_at?: string | null
          theme_tokens?: Json
          updated_at?: string
        }
        Update: {
          active?: boolean
          badge_slug?: string | null
          created_at?: string
          description?: string | null
          ends_at?: string | null
          id?: string
          key?: string
          name?: string
          reward_multiplier?: number
          rewards?: Json
          rules?: Json
          season_key?: string | null
          starts_at?: string | null
          theme_tokens?: Json
          updated_at?: string
        }
        Relationships: []
      }
      referral_codes: {
        Row: {
          code: string
          created_at: string
          id: string
          status: string
          updated_at: string
          user_id: string
        }
        Insert: {
          code: string
          created_at?: string
          id?: string
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          code?: string
          created_at?: string
          id?: string
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      referral_events: {
        Row: {
          created_at: string
          id: string
          name: string
          properties: Json
          referral_id: string | null
          user_id: string | null
        }
        Insert: {
          created_at?: string
          id?: string
          name: string
          properties?: Json
          referral_id?: string | null
          user_id?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          properties?: Json
          referral_id?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "referral_events_referral_id_fkey"
            columns: ["referral_id"]
            isOneToOne: false
            referencedRelation: "referral_invites"
            referencedColumns: ["id"]
          },
        ]
      }
      referral_fraud_signals: {
        Row: {
          created_at: string
          id: string
          needs_review: boolean
          reasons: string[]
          referral_id: string
          resolution: string | null
          resolved_at: string | null
          resolved_by: string | null
          score: number
          signals: Json
        }
        Insert: {
          created_at?: string
          id?: string
          needs_review?: boolean
          reasons?: string[]
          referral_id: string
          resolution?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          score?: number
          signals?: Json
        }
        Update: {
          created_at?: string
          id?: string
          needs_review?: boolean
          reasons?: string[]
          referral_id?: string
          resolution?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          score?: number
          signals?: Json
        }
        Relationships: [
          {
            foreignKeyName: "referral_fraud_signals_referral_id_fkey"
            columns: ["referral_id"]
            isOneToOne: false
            referencedRelation: "referral_invites"
            referencedColumns: ["id"]
          },
        ]
      }
      referral_invites: {
        Row: {
          channel: string | null
          completed_at: string | null
          created_at: string
          id: string
          invite_status: string
          invited_email: string | null
          invited_phone: string | null
          inviter_id: string
          meta: Json
          referral_code: string
          signup_user_id: string | null
          updated_at: string
        }
        Insert: {
          channel?: string | null
          completed_at?: string | null
          created_at?: string
          id?: string
          invite_status?: string
          invited_email?: string | null
          invited_phone?: string | null
          inviter_id: string
          meta?: Json
          referral_code: string
          signup_user_id?: string | null
          updated_at?: string
        }
        Update: {
          channel?: string | null
          completed_at?: string | null
          created_at?: string
          id?: string
          invite_status?: string
          invited_email?: string | null
          invited_phone?: string | null
          inviter_id?: string
          meta?: Json
          referral_code?: string
          signup_user_id?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      referral_landing_events: {
        Row: {
          created_at: string
          event: string
          id: string
          ip_hash: string | null
          metadata: Json
          referral_code: string
          utm_campaign: string | null
          utm_medium: string | null
          utm_source: string | null
          visitor_hash: string | null
        }
        Insert: {
          created_at?: string
          event: string
          id?: string
          ip_hash?: string | null
          metadata?: Json
          referral_code: string
          utm_campaign?: string | null
          utm_medium?: string | null
          utm_source?: string | null
          visitor_hash?: string | null
        }
        Update: {
          created_at?: string
          event?: string
          id?: string
          ip_hash?: string | null
          metadata?: Json
          referral_code?: string
          utm_campaign?: string | null
          utm_medium?: string | null
          utm_source?: string | null
          visitor_hash?: string | null
        }
        Relationships: []
      }
      referral_progress: {
        Row: {
          ai_credits_earned: number
          current_level: string
          premium_days_earned: number
          qualified: number
          rewarded: number
          sent: number
          signed_up: number
          updated_at: string
          user_id: string
        }
        Insert: {
          ai_credits_earned?: number
          current_level?: string
          premium_days_earned?: number
          qualified?: number
          rewarded?: number
          sent?: number
          signed_up?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          ai_credits_earned?: number
          current_level?: string
          premium_days_earned?: number
          qualified?: number
          rewarded?: number
          sent?: number
          signed_up?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      referral_rewards: {
        Row: {
          expires_at: string | null
          granted_at: string
          id: string
          meta: Json
          referral_id: string | null
          reward_type: string
          reward_value: Json
          status: string
          user_id: string
        }
        Insert: {
          expires_at?: string | null
          granted_at?: string
          id?: string
          meta?: Json
          referral_id?: string | null
          reward_type: string
          reward_value?: Json
          status?: string
          user_id: string
        }
        Update: {
          expires_at?: string | null
          granted_at?: string
          id?: string
          meta?: Json
          referral_id?: string | null
          reward_type?: string
          reward_value?: Json
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "referral_rewards_referral_id_fkey"
            columns: ["referral_id"]
            isOneToOne: false
            referencedRelation: "referral_invites"
            referencedColumns: ["id"]
          },
        ]
      }
      referral_share_events: {
        Row: {
          channel: string
          id: string
          occurred_at: string
          referral_code: string
          user_id: string
        }
        Insert: {
          channel: string
          id?: string
          occurred_at?: string
          referral_code: string
          user_id: string
        }
        Update: {
          channel?: string
          id?: string
          occurred_at?: string
          referral_code?: string
          user_id?: string
        }
        Relationships: []
      }
      reward_catalog: {
        Row: {
          active: boolean
          created_at: string
          description: string | null
          id: string
          key: string
          name: string
          type: string
          updated_at: string
          value: Json
        }
        Insert: {
          active?: boolean
          created_at?: string
          description?: string | null
          id?: string
          key: string
          name: string
          type: string
          updated_at?: string
          value?: Json
        }
        Update: {
          active?: boolean
          created_at?: string
          description?: string | null
          id?: string
          key?: string
          name?: string
          type?: string
          updated_at?: string
          value?: Json
        }
        Relationships: []
      }
      role_audit_log: {
        Row: {
          action: string
          actor_id: string | null
          chain_seq: number
          created_at: string
          entry_hash: string | null
          id: string
          ip: string | null
          previous_hash: string | null
          previous_role: Database["public"]["Enums"]["app_role"] | null
          reason: string | null
          role: Database["public"]["Enums"]["app_role"]
          target_email: string | null
          target_id: string
          user_agent: string | null
        }
        Insert: {
          action: string
          actor_id?: string | null
          chain_seq?: number
          created_at?: string
          entry_hash?: string | null
          id?: string
          ip?: string | null
          previous_hash?: string | null
          previous_role?: Database["public"]["Enums"]["app_role"] | null
          reason?: string | null
          role: Database["public"]["Enums"]["app_role"]
          target_email?: string | null
          target_id: string
          user_agent?: string | null
        }
        Update: {
          action?: string
          actor_id?: string | null
          chain_seq?: number
          created_at?: string
          entry_hash?: string | null
          id?: string
          ip?: string | null
          previous_hash?: string | null
          previous_role?: Database["public"]["Enums"]["app_role"] | null
          reason?: string | null
          role?: Database["public"]["Enums"]["app_role"]
          target_email?: string | null
          target_id?: string
          user_agent?: string | null
        }
        Relationships: []
      }
      smart_flashcard_reviews: {
        Row: {
          due_at: string
          ease: number
          flashcard_id: string
          id: string
          interval_days: number
          last_rating: number | null
          repetitions: number
          updated_at: string
          user_id: string
        }
        Insert: {
          due_at?: string
          ease?: number
          flashcard_id: string
          id?: string
          interval_days?: number
          last_rating?: number | null
          repetitions?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          due_at?: string
          ease?: number
          flashcard_id?: string
          id?: string
          interval_days?: number
          last_rating?: number | null
          repetitions?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "smart_flashcard_reviews_flashcard_id_fkey"
            columns: ["flashcard_id"]
            isOneToOne: false
            referencedRelation: "flashcards"
            referencedColumns: ["id"]
          },
        ]
      }
      student_ambassador_levels: {
        Row: {
          certificate_eligible: boolean
          color: string | null
          created_at: string
          early_access: boolean
          icon: string | null
          id: string
          key: string
          min_referrals: number
          name: string
          perks: Json
          sort_order: number
          unlockables: Json
          updated_at: string
        }
        Insert: {
          certificate_eligible?: boolean
          color?: string | null
          created_at?: string
          early_access?: boolean
          icon?: string | null
          id?: string
          key: string
          min_referrals?: number
          name: string
          perks?: Json
          sort_order?: number
          unlockables?: Json
          updated_at?: string
        }
        Update: {
          certificate_eligible?: boolean
          color?: string | null
          created_at?: string
          early_access?: boolean
          icon?: string | null
          id?: string
          key?: string
          min_referrals?: number
          name?: string
          perks?: Json
          sort_order?: number
          unlockables?: Json
          updated_at?: string
        }
        Relationships: []
      }
      student_profile: {
        Row: {
          confidence_trends: Json
          created_at: string
          events_processed: number
          exam_readiness: number | null
          last_event_at: string | null
          last_updated: string
          learning_style: string | null
          learning_velocity: number | null
          mastered_concepts: Json
          pacing_profile: Json
          preferred_difficulty: string | null
          profile_version: number
          readiness: Json
          retention_score: number | null
          revision_health: number | null
          speed_trends: Json
          strong_concepts: Json
          strong_topics: Json
          study_streak_days: number
          user_id: string
          weak_chapters: Json
          weak_concepts: Json
          weak_subjects: Json
          weak_topics: Json
        }
        Insert: {
          confidence_trends?: Json
          created_at?: string
          events_processed?: number
          exam_readiness?: number | null
          last_event_at?: string | null
          last_updated?: string
          learning_style?: string | null
          learning_velocity?: number | null
          mastered_concepts?: Json
          pacing_profile?: Json
          preferred_difficulty?: string | null
          profile_version?: number
          readiness?: Json
          retention_score?: number | null
          revision_health?: number | null
          speed_trends?: Json
          strong_concepts?: Json
          strong_topics?: Json
          study_streak_days?: number
          user_id: string
          weak_chapters?: Json
          weak_concepts?: Json
          weak_subjects?: Json
          weak_topics?: Json
        }
        Update: {
          confidence_trends?: Json
          created_at?: string
          events_processed?: number
          exam_readiness?: number | null
          last_event_at?: string | null
          last_updated?: string
          learning_style?: string | null
          learning_velocity?: number | null
          mastered_concepts?: Json
          pacing_profile?: Json
          preferred_difficulty?: string | null
          profile_version?: number
          readiness?: Json
          retention_score?: number | null
          revision_health?: number | null
          speed_trends?: Json
          strong_concepts?: Json
          strong_topics?: Json
          study_streak_days?: number
          user_id?: string
          weak_chapters?: Json
          weak_concepts?: Json
          weak_subjects?: Json
          weak_topics?: Json
        }
        Relationships: []
      }
      study_notes: {
        Row: {
          chapter_id: string | null
          content: string
          created_at: string
          id: string
          subject_id: string | null
          title: string
          updated_at: string
        }
        Insert: {
          chapter_id?: string | null
          content: string
          created_at?: string
          id?: string
          subject_id?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          chapter_id?: string | null
          content?: string
          created_at?: string
          id?: string
          subject_id?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "study_notes_chapter_id_fkey"
            columns: ["chapter_id"]
            isOneToOne: false
            referencedRelation: "chapters"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "study_notes_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["id"]
          },
        ]
      }
      study_plan_items: {
        Row: {
          completed: boolean
          created_at: string
          description: string | null
          duration_minutes: number
          id: string
          item_type: string
          plan_id: string
          scheduled_date: string
          title: string
          user_id: string
        }
        Insert: {
          completed?: boolean
          created_at?: string
          description?: string | null
          duration_minutes?: number
          id?: string
          item_type?: string
          plan_id: string
          scheduled_date: string
          title: string
          user_id: string
        }
        Update: {
          completed?: boolean
          created_at?: string
          description?: string | null
          duration_minutes?: number
          id?: string
          item_type?: string
          plan_id?: string
          scheduled_date?: string
          title?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "study_plan_items_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "study_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      study_plans: {
        Row: {
          ai_generated: boolean
          created_at: string
          end_date: string | null
          goal: string | null
          id: string
          minutes_per_day: number
          start_date: string
          status: string
          title: string
          updated_at: string
          user_id: string
        }
        Insert: {
          ai_generated?: boolean
          created_at?: string
          end_date?: string | null
          goal?: string | null
          id?: string
          minutes_per_day?: number
          start_date?: string
          status?: string
          title: string
          updated_at?: string
          user_id: string
        }
        Update: {
          ai_generated?: boolean
          created_at?: string
          end_date?: string | null
          goal?: string | null
          id?: string
          minutes_per_day?: number
          start_date?: string
          status?: string
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      subjects: {
        Row: {
          category_id: string
          created_at: string
          description: string | null
          icon: string | null
          id: string
          name: string
          slug: string
          sort_order: number
        }
        Insert: {
          category_id: string
          created_at?: string
          description?: string | null
          icon?: string | null
          id?: string
          name: string
          slug: string
          sort_order?: number
        }
        Update: {
          category_id?: string
          created_at?: string
          description?: string | null
          icon?: string | null
          id?: string
          name?: string
          slug?: string
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "subjects_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
        ]
      }
      user_achievements: {
        Row: {
          achievement_id: string
          completed_at: string | null
          id: string
          progress: number
          updated_at: string
          user_id: string
        }
        Insert: {
          achievement_id: string
          completed_at?: string | null
          id?: string
          progress?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          achievement_id?: string
          completed_at?: string | null
          id?: string
          progress?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_achievements_achievement_id_fkey"
            columns: ["achievement_id"]
            isOneToOne: false
            referencedRelation: "achievements"
            referencedColumns: ["id"]
          },
        ]
      }
      user_badges: {
        Row: {
          badge_id: string
          earned_at: string
          id: string
          user_id: string
        }
        Insert: {
          badge_id: string
          earned_at?: string
          id?: string
          user_id: string
        }
        Update: {
          badge_id?: string
          earned_at?: string
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_badges_badge_id_fkey"
            columns: ["badge_id"]
            isOneToOne: false
            referencedRelation: "badges"
            referencedColumns: ["id"]
          },
        ]
      }
      user_concept_mastery: {
        Row: {
          attempts: number
          avg_time_seconds: number | null
          concept_id: string
          confidence: number
          correct: number
          last_practiced_at: string | null
          mastery: number
          recent_accuracy: number | null
          recent_attempts: number
          status: string
          updated_at: string
          user_id: string
        }
        Insert: {
          attempts?: number
          avg_time_seconds?: number | null
          concept_id: string
          confidence?: number
          correct?: number
          last_practiced_at?: string | null
          mastery?: number
          recent_accuracy?: number | null
          recent_attempts?: number
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          attempts?: number
          avg_time_seconds?: number | null
          concept_id?: string
          confidence?: number
          correct?: number
          last_practiced_at?: string | null
          mastery?: number
          recent_accuracy?: number | null
          recent_attempts?: number
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_concept_mastery_concept_id_fkey"
            columns: ["concept_id"]
            isOneToOne: false
            referencedRelation: "concepts"
            referencedColumns: ["id"]
          },
        ]
      }
      user_daily_ai_challenges: {
        Row: {
          challenge_date: string
          challenge_type: string
          completed_at: string | null
          created_at: string
          description: string | null
          id: string
          metadata: Json
          progress: number
          target_value: number
          title: string
          updated_at: string
          user_id: string
          xp_reward: number
        }
        Insert: {
          challenge_date: string
          challenge_type: string
          completed_at?: string | null
          created_at?: string
          description?: string | null
          id?: string
          metadata?: Json
          progress?: number
          target_value?: number
          title: string
          updated_at?: string
          user_id: string
          xp_reward?: number
        }
        Update: {
          challenge_date?: string
          challenge_type?: string
          completed_at?: string | null
          created_at?: string
          description?: string | null
          id?: string
          metadata?: Json
          progress?: number
          target_value?: number
          title?: string
          updated_at?: string
          user_id?: string
          xp_reward?: number
        }
        Relationships: []
      }
      user_daily_challenges: {
        Row: {
          challenge_id: string
          completed_at: string | null
          id: string
          progress: number
          updated_at: string
          user_id: string
        }
        Insert: {
          challenge_id: string
          completed_at?: string | null
          id?: string
          progress?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          challenge_id?: string
          completed_at?: string | null
          id?: string
          progress?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_daily_challenges_challenge_id_fkey"
            columns: ["challenge_id"]
            isOneToOne: false
            referencedRelation: "daily_challenges"
            referencedColumns: ["id"]
          },
        ]
      }
      user_exam_history: {
        Row: {
          changed_at: string
          exam_id: string
          id: string
          kind: string
          previous_id: string | null
          user_id: string
        }
        Insert: {
          changed_at?: string
          exam_id: string
          id?: string
          kind: string
          previous_id?: string | null
          user_id: string
        }
        Update: {
          changed_at?: string
          exam_id?: string
          id?: string
          kind?: string
          previous_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_exam_history_exam_id_fkey"
            columns: ["exam_id"]
            isOneToOne: false
            referencedRelation: "exams"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_exam_history_previous_id_fkey"
            columns: ["previous_id"]
            isOneToOne: false
            referencedRelation: "exams"
            referencedColumns: ["id"]
          },
        ]
      }
      user_exam_secondary: {
        Row: {
          added_at: string
          exam_id: string
          user_id: string
        }
        Insert: {
          added_at?: string
          exam_id: string
          user_id: string
        }
        Update: {
          added_at?: string
          exam_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_exam_secondary_exam_id_fkey"
            columns: ["exam_id"]
            isOneToOne: false
            referencedRelation: "exams"
            referencedColumns: ["id"]
          },
        ]
      }
      user_exam_selection: {
        Row: {
          current_chapter_id: string | null
          current_phase: string | null
          current_subject_id: string | null
          current_topic_id: string | null
          daily_hours: number | null
          exam_id: string
          learning_style: string | null
          preferred_language: string | null
          preparation_level: string | null
          selected_at: string
          strategy_key: string | null
          target_date: string | null
          target_year: number | null
          updated_at: string
          user_id: string
        }
        Insert: {
          current_chapter_id?: string | null
          current_phase?: string | null
          current_subject_id?: string | null
          current_topic_id?: string | null
          daily_hours?: number | null
          exam_id: string
          learning_style?: string | null
          preferred_language?: string | null
          preparation_level?: string | null
          selected_at?: string
          strategy_key?: string | null
          target_date?: string | null
          target_year?: number | null
          updated_at?: string
          user_id: string
        }
        Update: {
          current_chapter_id?: string | null
          current_phase?: string | null
          current_subject_id?: string | null
          current_topic_id?: string | null
          daily_hours?: number | null
          exam_id?: string
          learning_style?: string | null
          preferred_language?: string | null
          preparation_level?: string | null
          selected_at?: string
          strategy_key?: string | null
          target_date?: string | null
          target_year?: number | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_exam_selection_current_chapter_id_fkey"
            columns: ["current_chapter_id"]
            isOneToOne: false
            referencedRelation: "exam_chapters"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_exam_selection_current_subject_id_fkey"
            columns: ["current_subject_id"]
            isOneToOne: false
            referencedRelation: "exam_subjects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_exam_selection_current_topic_id_fkey"
            columns: ["current_topic_id"]
            isOneToOne: false
            referencedRelation: "exam_topics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_exam_selection_exam_id_fkey"
            columns: ["exam_id"]
            isOneToOne: false
            referencedRelation: "exams"
            referencedColumns: ["id"]
          },
        ]
      }
      user_kv_store: {
        Row: {
          key: string
          namespace: string
          updated_at: string
          user_id: string
          value: Json
        }
        Insert: {
          key: string
          namespace: string
          updated_at?: string
          user_id: string
          value: Json
        }
        Update: {
          key?: string
          namespace?: string
          updated_at?: string
          user_id?: string
          value?: Json
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      user_streaks: {
        Row: {
          current_streak: number
          last_active_date: string | null
          longest_streak: number
          updated_at: string
          user_id: string
        }
        Insert: {
          current_streak?: number
          last_active_date?: string | null
          longest_streak?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          current_streak?: number
          last_active_date?: string | null
          longest_streak?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_xp: {
        Row: {
          level: number
          total_xp: number
          updated_at: string
          user_id: string
        }
        Insert: {
          level?: number
          total_xp?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          level?: number
          total_xp?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      worker_metrics: {
        Row: {
          created_at: string
          execution_ms: number | null
          failure_category: string | null
          heartbeat_count: number | null
          id: string
          job_id: string | null
          meta: Json | null
          outcome: string
          queue_wait_ms: number | null
          retry_count: number | null
          worker_name: string
        }
        Insert: {
          created_at?: string
          execution_ms?: number | null
          failure_category?: string | null
          heartbeat_count?: number | null
          id?: string
          job_id?: string | null
          meta?: Json | null
          outcome: string
          queue_wait_ms?: number | null
          retry_count?: number | null
          worker_name: string
        }
        Update: {
          created_at?: string
          execution_ms?: number | null
          failure_category?: string | null
          heartbeat_count?: number | null
          id?: string
          job_id?: string | null
          meta?: Json | null
          outcome?: string
          queue_wait_ms?: number | null
          retry_count?: number | null
          worker_name?: string
        }
        Relationships: []
      }
      xp_events: {
        Row: {
          amount: number
          created_at: string
          id: string
          metadata: Json | null
          reason: string
          user_id: string
        }
        Insert: {
          amount: number
          created_at?: string
          id?: string
          metadata?: Json | null
          reason: string
          user_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          id?: string
          metadata?: Json | null
          reason?: string
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      learning_assets_unified: {
        Row: {
          asset_type: string | null
          id: string | null
          route_to: string | null
          subject: string | null
          title: string | null
          topic: string | null
          updated_at: string | null
          user_id: string | null
        }
        Relationships: []
      }
    }
    Functions: {
      admin_list_user_sessions: {
        Args: { _user_id: string }
        Returns: {
          aal: string
          created_at: string
          id: string
          ip: string
          not_after: string
          refreshed_at: string
          updated_at: string
          user_agent: string
        }[]
      }
      admin_overview_counts: { Args: never; Returns: Json }
      admin_revoke_session: { Args: { _session_id: string }; Returns: boolean }
      award_xp: {
        Args: {
          _amount: number
          _metadata?: Json
          _reason: string
          _user_id: string
        }
        Returns: undefined
      }
      bootstrap_super_admin: { Args: { _user_id: string }; Returns: Json }
      bulk_promote_extracted_pyqs: {
        Args: { _item_ids: string[] }
        Returns: Json
      }
      cancel_ingestion_job: { Args: { _job_id: string }; Returns: boolean }
      check_concept_prerequisites: {
        Args: { _concept_slug: string; _user_id?: string }
        Returns: {
          mastery: number
          prereq_id: string
          prereq_slug: string
          prereq_title: string
          status: string
        }[]
      }
      compute_raman_priority_scores: {
        Args: { _user_id?: string }
        Returns: number
      }
      count_super_admins: { Args: never; Returns: number }
      derive_mastery_status:
        | { Args: { _attempts: number; _mastery: number }; Returns: string }
        | {
            Args: {
              _attempts: number
              _days_since: number
              _mastery: number
              _recent_accuracy: number
            }
            Returns: string
          }
      enqueue_ingestion_job: {
        Args: {
          _document_id: string
          _payload?: Json
          _priority?: number
          _stage: string
        }
        Returns: string
      }
      find_root_blockers: {
        Args: { _limit?: number; _user_id?: string }
        Returns: {
          blocks: number
          concept_id: string
          mastery: number
          slug: string
          title: string
        }[]
      }
      generate_weekly_report: { Args: { _user_id?: string }; Returns: Json }
      get_community_stats: {
        Args: { _slug: string }
        Returns: {
          community_id: string
          kind: string
          member_count: number
          name: string
          qualified_referrals: number
        }[]
      }
      get_concept_explanation: {
        Args: { _slug: string; _user_id?: string }
        Returns: Json
      }
      get_inviter_public: {
        Args: { _code: string }
        Returns: {
          ambassador_level: string
          avatar_url: string
          display_name: string
          institution_name: string
          qualified_referrals: number
        }[]
      }
      get_learning_insights: { Args: { _user_id?: string }; Returns: Json }
      get_learning_timeline: {
        Args: { _limit?: number; _subject?: string; _user_id?: string }
        Returns: {
          at: string
          detail: string
          kind: string
          subject: string
          title: string
        }[]
      }
      get_performance_snapshot: { Args: { _user_id?: string }; Returns: Json }
      get_quiz_questions: {
        Args: { _quiz_id: string }
        Returns: {
          explanation: string
          id: string
          options: Json
          question: string
          quiz_id: string
          sort_order: number
        }[]
      }
      get_raman_next_best_action: { Args: { _user_id?: string }; Returns: Json }
      get_strong_topics: {
        Args: { _limit?: number; _user_id?: string }
        Returns: {
          attempts: number
          chapter: string
          concept_id: string
          mastery: number
          slug: string
          status: string
          subject: string
          title: string
        }[]
      }
      get_weak_topics: {
        Args: { _limit?: number; _user_id?: string }
        Returns: {
          attempts: number
          chapter: string
          concept_id: string
          last_practiced_at: string
          mastery: number
          slug: string
          status: string
          subject: string
          title: string
        }[]
      }
      has_fresh_step_up: {
        Args: { _max_age_seconds?: number; _user_id: string }
        Returns: boolean
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      heartbeat_ingestion_job: {
        Args: {
          _estimated_remaining_secs?: number
          _job_id: string
          _lease_token: string
          _percentage?: number
          _stage_label?: string
        }
        Returns: boolean
      }
      highest_role: {
        Args: { _user_id: string }
        Returns: Database["public"]["Enums"]["app_role"]
      }
      ingest_pyq_session_mastery: {
        Args: { _session_id: string }
        Returns: number
      }
      is_admin_or_higher: { Args: { _user_id: string }; Returns: boolean }
      lease_agent_jobs: {
        Args: { _lease_seconds?: number; _limit: number; _owner: string }
        Returns: {
          completed_at: string | null
          created_at: string
          current_step: string | null
          current_step_index: number
          duration_ms: number | null
          error: Json | null
          eta: string | null
          id: string
          input: Json
          lease_expires_at: string | null
          lease_owner: string | null
          max_retries: number
          metrics: Json
          output: Json | null
          output_link: string | null
          priority: number
          progress: number
          retry_count: number
          scheduled_for: string
          started_at: string | null
          state: Json
          status: string
          title: string
          tokens_used: number
          total_steps: number
          updated_at: string
          user_id: string
          workflow: string
        }[]
        SetofOptions: {
          from: "*"
          to: "agent_jobs"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      lease_ingestion_jobs: {
        Args: { _lease_seconds?: number; _limit?: number }
        Returns: {
          attempts: number
          cancel_requested: boolean
          cancelled_at: string | null
          completed_at: string | null
          created_at: string
          current_stage_label: string | null
          document_id: string
          estimated_remaining_secs: number | null
          execution_ms: number | null
          failure_category: string | null
          failure_meta: Json | null
          heartbeat_latency_ms: number | null
          id: string
          last_error: string | null
          last_heartbeat: string | null
          lease_token: string | null
          leased_at: string | null
          max_attempts: number
          payload: Json
          priority: number
          progress_percentage: number
          queue_wait_ms: number | null
          result: Json | null
          scheduled_at: string
          stage: string
          started_at: string | null
          status: string
          updated_at: string
        }[]
        SetofOptions: {
          from: "*"
          to: "content_ingestion_jobs"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      level_for_xp: { Args: { _xp: number }; Returns: number }
      match_content_items: {
        Args: {
          filter_exam?: string
          filter_kinds?: string[]
          filter_subject?: string
          match_count?: number
          query_embedding: string
        }
        Returns: {
          body: string
          data: Json
          document_chapter: string
          document_exam: string
          document_id: string
          document_subject: string
          document_title: string
          id: string
          kind: string
          language: string
          page_end: number
          page_start: number
          similarity: number
          title: string
        }[]
      }
      match_pdf_chunks: {
        Args: {
          _document_id: string
          _kinds?: string[]
          _match_count?: number
          _max_page?: number
          _min_page?: number
          _query_embedding: string
          _user_id: string
        }
        Returns: {
          chapter_title: string
          chunk_index: number
          heading: string
          id: string
          kind: string
          page: number
          page_end: number
          similarity: number
          text: string
        }[]
      }
      promote_exam_intelligence: {
        Args: { _intelligence_id: string }
        Returns: string
      }
      promote_extracted_pyq: {
        Args: {
          _exam_id_override?: string
          _item_id: string
          _paper_id_override?: string
        }
        Returns: string
      }
      pyq_search_similar: {
        Args: { _exam_id?: string; _limit?: number; _query_embedding: string }
        Returns: {
          question_id: string
          similarity: number
        }[]
      }
      pyq_unembedded_batch: {
        Args: { _limit?: number }
        Returns: {
          id: string
          options: Json
          stem: string
        }[]
      }
      recompute_user_mastery: { Args: { _user_id?: string }; Returns: number }
      record_step_up: {
        Args: { _method: string }
        Returns: {
          expires_at: string
          id: string
        }[]
      }
      refresh_pyq_concept_weights: {
        Args: { _exam_id?: string }
        Returns: number
      }
      refresh_pyq_yearly_stats: { Args: { _exam_id?: string }; Returns: number }
      role_audit_compute_hash: {
        Args: {
          _action: string
          _actor: string
          _prev: string
          _prev_role: string
          _reason: string
          _role: string
          _target: string
          _ts: string
        }
        Returns: string
      }
      role_audit_verify_chain: {
        Args: { _limit?: number }
        Returns: {
          actual: string
          chain_seq: number
          expected: string
          id: string
          ok: boolean
        }[]
      }
      role_rank: {
        Args: { _role: Database["public"]["Enums"]["app_role"] }
        Returns: number
      }
      rollback_exam_intelligence: {
        Args: { _exam_id: string; _target_version: number }
        Returns: string
      }
      slugify: { Args: { input: string }; Returns: string }
      submit_quiz_attempt: {
        Args: { _answers: Json; _duration_seconds?: number; _quiz_id: string }
        Returns: Json
      }
      update_streak: { Args: { _user_id: string }; Returns: undefined }
      upsert_community: {
        Args: { _country?: string; _kind: string; _name: string }
        Returns: string
      }
      weekly_leaderboard: {
        Args: never
        Returns: {
          avatar_url: string
          events: number
          full_name: string
          user_id: string
          weekly_xp: number
        }[]
      }
    }
    Enums: {
      app_role:
        | "admin"
        | "student"
        | "super_admin"
        | "moderator"
        | "editor"
        | "support"
      beta_experiment_status: "draft" | "running" | "paused" | "completed"
      beta_invite_tier:
        | "early_access"
        | "premium"
        | "creator"
        | "institution"
        | "internal"
        | "qa"
        | "admin"
        | "public"
      beta_referral_status: "pending" | "converted" | "rewarded" | "fraud"
      beta_waitlist_status: "waiting" | "invited" | "joined" | "dropped"
      mock_blueprint_status: "draft" | "validated" | "generated" | "archived"
      pyq_difficulty: "easy" | "medium" | "hard"
      pyq_question_type:
        | "mcq_single"
        | "mcq_multi"
        | "numerical"
        | "descriptive"
        | "true_false"
        | "assertion_reason"
      pyq_session_mode: "single" | "mini" | "practice" | "full" | "paper"
      pyq_session_source: "official" | "ai" | "mixed"
      pyq_session_status: "in_progress" | "submitted" | "abandoned"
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
  public: {
    Enums: {
      app_role: [
        "admin",
        "student",
        "super_admin",
        "moderator",
        "editor",
        "support",
      ],
      beta_experiment_status: ["draft", "running", "paused", "completed"],
      beta_invite_tier: [
        "early_access",
        "premium",
        "creator",
        "institution",
        "internal",
        "qa",
        "admin",
        "public",
      ],
      beta_referral_status: ["pending", "converted", "rewarded", "fraud"],
      beta_waitlist_status: ["waiting", "invited", "joined", "dropped"],
      mock_blueprint_status: ["draft", "validated", "generated", "archived"],
      pyq_difficulty: ["easy", "medium", "hard"],
      pyq_question_type: [
        "mcq_single",
        "mcq_multi",
        "numerical",
        "descriptive",
        "true_false",
        "assertion_reason",
      ],
      pyq_session_mode: ["single", "mini", "practice", "full", "paper"],
      pyq_session_source: ["official", "ai", "mixed"],
      pyq_session_status: ["in_progress", "submitted", "abandoned"],
    },
  },
} as const
