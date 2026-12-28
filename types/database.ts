// Tipos del esquema de Supabase, tipados a mano para que coincidan exactamente con las
// migraciones aplicadas en supabase/migrations/. Se puede reemplazar en cualquier momento
// por la salida real de `supabase gen types typescript` una vez que el CLI esté vinculado
// al proyecto (ver docs/backlog/00-fundamentos.md, tarea E0-3).
//
// Se amplía a medida que se aplican nuevas migraciones (professionals, appointments, etc.).
// Deliberadamente NO incluye la tabla legacy `profesionales`: esa tabla se sigue consultando
// sin tipar hasta que se retire (E0-9).

export type UserRole = "admin" | "professional";
export type AppointmentStatus = "reservado" | "realizado" | "cancelado" | "no_asistio";
// Modalidad de una franja de la agenda (20261129000000) y la que eligió el paciente al reservar.
export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

// Portal de novedades (20261201000000).
export type PortalPostKind = "aviso" | "novedad" | "proximo";
export type FeedbackKind = "mejora" | "problema" | "comentario";
export type FeedbackStatus = "nuevo" | "visto" | "hecho";

// Espacio del equipo (20261227010000).
export type TeamTopicStatus = "revisar" | "aprobado" | "desarrollo" | "publicado" | "descartado";

export type SlotModality = "virtual" | "presencial" | "ambas";
export type AppointmentModality = "virtual" | "presencial";
export type EmailRecipientType = "patient" | "professional";
export type EmailNotificationStatus = "pending" | "sent" | "failed";
// No es un enum de Postgres sino un text + check (ver 20260812010000 / 20260921000000): se
// espera que crezca (recordatorios, etc.) y extender un enum en Postgres es incómodo. Acá se
// tipa igual como unión para que un typo no llegue a la base.
export type EmailNotificationType =
  | "appointment_confirmation"
  | "appointment_created_by_professional"
  | "appointment_rescheduled"
  | "appointment_cancelled"
  | "appointment_survey"
  | "appointment_reminder";

export type ReviewCommentStatus = "pending" | "published" | "hidden";

export interface Database {
  public: {
    Tables: {
      professional_deactivations: {
        Row: {
          id: string;
          professional_id: string | null;
          professional_name: string;
          deactivated_on: string | null;
          reactivated_on: string | null;
          created_at: string;
        };
        // Las filas las escribe un trigger al cambiar professionals.is_active.
        Insert: never;
        Update: { deactivated_on?: string | null };
        Relationships: [];
      };
      team_topics: {
        Row: {
          id: string;
          title: string;
          body: string;
          options: string[];
          status: TeamTopicStatus;
          created_by: string | null;
          created_at: string;
          updated_at: string;
          status_changed_at: string;
        };
        Insert: { title: string; body?: string; options?: string[] };
        Update: { title?: string; body?: string; status?: TeamTopicStatus };
        Relationships: [];
      };
      team_responses: {
        Row: { topic_id: string; user_id: string; answer: string; updated_at: string };
        Insert: { topic_id: string; user_id: string; answer: string };
        Update: { answer?: string };
        Relationships: [];
      };
      team_comments: {
        Row: {
          id: string;
          topic_id: string;
          author_id: string | null;
          body: string;
          created_at: string;
        };
        Insert: { topic_id: string; body: string };
        Update: never;
        Relationships: [];
      };
      team_attachments: {
        Row: {
          id: string;
          topic_id: string;
          comment_id: string | null;
          label: string;
          url: string | null;
          file_path: string | null;
          mime_type: string | null;
          created_by: string | null;
          created_at: string;
        };
        Insert: {
          topic_id: string;
          comment_id?: string | null;
          label: string;
          url?: string | null;
          file_path?: string | null;
          mime_type?: string | null;
        };
        Update: never;
        Relationships: [];
      };
      portal_posts: {
        Row: {
          id: string;
          kind: PortalPostKind;
          title: string;
          body: string;
          pinned: boolean;
          published_at: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          kind: PortalPostKind;
          title: string;
          body: string;
          pinned?: boolean;
          published_at?: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          kind?: PortalPostKind;
          title?: string;
          body?: string;
          pinned?: boolean;
          published_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      professional_feedback: {
        Row: {
          id: string;
          professional_id: string;
          kind: FeedbackKind;
          message: string;
          status: FeedbackStatus;
          admin_reply: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          professional_id: string;
          kind: FeedbackKind;
          message: string;
          status?: FeedbackStatus;
          admin_reply?: string | null;
        };
        Update: {
          status?: FeedbackStatus;
          admin_reply?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      search_settings: {
        Row: {
          id: number;
          featured_level: number;
          newcomer_level: number;
          pro_patients_enabled: boolean;
          pro_income_enabled: boolean;
          updated_at: string;
        };
        Insert: {
          id?: number;
          featured_level?: number;
          newcomer_level?: number;
          pro_patients_enabled?: boolean;
          pro_income_enabled?: boolean;
          updated_at?: string;
        };
        Update: {
          id?: number;
          featured_level?: number;
          newcomer_level?: number;
          pro_patients_enabled?: boolean;
          pro_income_enabled?: boolean;
          updated_at?: string;
        };
        Relationships: [];
      };
      // Notas privadas de cada profesional sobre sus pacientes (20261202000000).
      patient_notes: {
        Row: {
          id: string;
          professional_id: string;
          patient_key: string;
          body: string;
          /** Quien la escribió (la pone la base). */
          author_id: string;
          created_at: string;
          updated_at: string;
        };
        Insert: { id?: string; professional_id: string; patient_key: string; body: string };
        Update: { body?: string };
        Relationships: [];
      };
      profiles: {
        Row: {
          id: string;
          role: UserRole;
          full_name: string | null;
          created_at: string;
        };
        Insert: {
          id: string;
          role?: UserRole;
          full_name?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          role?: UserRole;
          full_name?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      professionals: {
        Row: {
          id: string;
          profile_id: string | null;
          full_name: string;
          profession: string;
          license_number: string | null;
          license_type: string;
          license_province: string | null;
          gender: string | null;
          description: string | null;
          photo_url: string | null;
          whatsapp: string | null;
          whatsapp_country: string;
          instagram_url: string | null;
          linkedin_url: string | null;
          coverage: string[];
          modality: string[];
          consultation_reasons: string[];
          health_insurances: string[];
          orientations: string[];
          province: string | null;
          city: string | null;
          is_active: boolean;
          is_premium: boolean;
          is_featured_of_month: boolean;
          boost_until: string | null;
          average_rating: number | null;
          review_count: number;
          gender_trained: boolean | null;
          consultation_fee: number | null;
          created_at: string;
          /** Columna generada (`lower(unaccent(full_name))`); solo lectura. */
          full_name_normalized: string;
          slot_duration_minutes: number;
        };
        Insert: {
          id?: string;
          profile_id?: string | null;
          full_name: string;
          profession: string;
          license_number?: string | null;
          license_type?: string;
          license_province?: string | null;
          gender?: string | null;
          description?: string | null;
          photo_url?: string | null;
          whatsapp?: string | null;
          whatsapp_country?: string;
          instagram_url?: string | null;
          linkedin_url?: string | null;
          coverage?: string[];
          modality?: string[];
          consultation_reasons?: string[];
          health_insurances?: string[];
          orientations?: string[];
          province?: string | null;
          city?: string | null;
          is_active?: boolean;
          is_premium?: boolean;
          is_featured_of_month?: boolean;
          boost_until?: string | null;
          average_rating?: number | null;
          gender_trained?: boolean | null;
          consultation_fee?: number | null;
          created_at?: string;
          slot_duration_minutes?: number;
        };
        Update: {
          id?: string;
          profile_id?: string | null;
          full_name?: string;
          profession?: string;
          license_number?: string | null;
          license_type?: string;
          license_province?: string | null;
          gender?: string | null;
          description?: string | null;
          photo_url?: string | null;
          whatsapp?: string | null;
          whatsapp_country?: string;
          instagram_url?: string | null;
          linkedin_url?: string | null;
          coverage?: string[];
          modality?: string[];
          consultation_reasons?: string[];
          health_insurances?: string[];
          orientations?: string[];
          province?: string | null;
          city?: string | null;
          is_active?: boolean;
          is_premium?: boolean;
          is_featured_of_month?: boolean;
          boost_until?: string | null;
          average_rating?: number | null;
          gender_trained?: boolean | null;
          consultation_fee?: number | null;
          created_at?: string;
          slot_duration_minutes?: number;
        };
        Relationships: [];
      };
      availability_rules: {
        Row: {
          id: string;
          professional_id: string;
          day_of_week: number;
          start_time: string;
          end_time: string;
          modality: SlotModality;
          created_at: string;
        };
        Insert: {
          id?: string;
          professional_id: string;
          day_of_week: number;
          start_time: string;
          end_time: string;
          modality?: SlotModality;
          created_at?: string;
        };
        Update: {
          id?: string;
          professional_id?: string;
          day_of_week?: number;
          start_time?: string;
          end_time?: string;
          modality?: SlotModality;
          created_at?: string;
        };
        Relationships: [];
      };
      availability_blocks: {
        Row: {
          id: string;
          professional_id: string;
          start_date: string;
          end_date: string;
          reason: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          professional_id: string;
          start_date: string;
          end_date: string;
          reason?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          professional_id?: string;
          start_date?: string;
          end_date?: string;
          reason?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      availability_date_blocks: {
        Row: {
          id: string;
          professional_id: string;
          date: string;
          start_time: string;
          reason: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          professional_id: string;
          date: string;
          start_time: string;
          reason?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          professional_id?: string;
          date?: string;
          start_time?: string;
          reason?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      appointments: {
        Row: {
          id: string;
          professional_id: string;
          appointment_date: string;
          start_time: string;
          end_time: string;
          status: AppointmentStatus;
          patient_first_name: string;
          patient_last_name: string;
          patient_whatsapp: string;
          patient_whatsapp_country: string;
          patient_email: string | null;
          rating_token: string | null;
          reviewed: boolean;
          created_at: string;
          created_by_professional: boolean;
          modality: AppointmentModality | null;
        };
        Insert: {
          id?: string;
          professional_id: string;
          appointment_date: string;
          start_time: string;
          end_time: string;
          status?: AppointmentStatus;
          patient_first_name: string;
          patient_last_name: string;
          patient_whatsapp: string;
          patient_whatsapp_country?: string;
          patient_email?: string | null;
          rating_token?: string | null;
          reviewed?: boolean;
          created_at?: string;
          created_by_professional?: boolean;
          modality?: AppointmentModality | null;
        };
        Update: {
          id?: string;
          professional_id?: string;
          appointment_date?: string;
          start_time?: string;
          end_time?: string;
          status?: AppointmentStatus;
          patient_first_name?: string;
          patient_last_name?: string;
          patient_whatsapp?: string;
          patient_whatsapp_country?: string;
          patient_email?: string | null;
          rating_token?: string | null;
          reviewed?: boolean;
          created_at?: string;
          created_by_professional?: boolean;
          modality?: AppointmentModality | null;
        };
        Relationships: [];
      };
      reviews: {
        Row: {
          id: string;
          appointment_id: string;
          professional_id: string;
          rating: number;
          comment: string | null;
          created_at: string;
          comment_status: ReviewCommentStatus;
          /** Columna generada (`comment` no vacío); solo lectura. */
          has_comment: boolean;
          comment_publication_authorized: boolean;
        };
        Insert: {
          id?: string;
          appointment_id: string;
          professional_id: string;
          rating: number;
          comment?: string | null;
          created_at?: string;
          comment_status?: ReviewCommentStatus;
          comment_publication_authorized?: boolean;
        };
        Update: {
          id?: string;
          appointment_id?: string;
          professional_id?: string;
          rating?: number;
          comment?: string | null;
          created_at?: string;
          comment_status?: ReviewCommentStatus;
          comment_publication_authorized?: boolean;
        };
        Relationships: [];
      };
      provinces: {
        Row: {
          id: string;
          created_at: string;
        };
        Insert: {
          id: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          created_at?: string;
        };
        Relationships: [];
      };
      cities: {
        Row: {
          id: string;
          province_id: string;
          name: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          province_id: string;
          name: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          province_id?: string;
          name?: string;
          created_at?: string;
        };
        Relationships: [];
      };
      email_notifications: {
        Row: {
          id: string;
          appointment_id: string;
          recipient_type: EmailRecipientType;
          recipient_email: string;
          notification_type: EmailNotificationType;
          event_key: string | null;
          status: EmailNotificationStatus;
          provider_message_id: string | null;
          error_message: string | null;
          sent_at: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          appointment_id: string;
          recipient_type: EmailRecipientType;
          recipient_email: string;
          notification_type: EmailNotificationType;
          event_key?: string | null;
          status?: EmailNotificationStatus;
          provider_message_id?: string | null;
          error_message?: string | null;
          sent_at?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          appointment_id?: string;
          recipient_type?: EmailRecipientType;
          recipient_email?: string;
          notification_type?: EmailNotificationType;
          event_key?: string | null;
          status?: EmailNotificationStatus;
          provider_message_id?: string | null;
          error_message?: string | null;
          sent_at?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
    };
    Views: Record<never, never>;
    Functions: {
      get_team_members: {
        Args: Record<string, never>;
        Returns: { id: string; name: string }[];
      };
      get_available_slots: {
        Args: { p_professional_id: string; p_date: string };
        Returns: { start_time: string }[];
      };
      get_available_slots_detail: {
        Args: { p_professional_id: string; p_date: string };
        Returns: { start_time: string; modality: SlotModality }[];
      };
      log_site_event: {
        Args: { p_kind: string; p_professional_id?: string | null; p_filters?: Json | null };
        Returns: undefined;
      };
      get_admin_monthly_stats: {
        Args: { p_months?: number };
        Returns: {
          month: string;
          bookings: number;
          active_professionals: number;
          home_views: number;
          profile_views: number;
          searches: number;
        }[];
      };
      get_admin_professional_stats: {
        Args: Record<string, never>;
        Returns: {
          professional_id: string;
          full_name: string;
          photo_url: string | null;
          gender: string | null;
          profession: string;
          province: string | null;
          modality: string[];
          whatsapp: string | null;
          whatsapp_country: string;
          is_premium: boolean;
          is_featured_of_month: boolean;
          boost_until: string | null;
          created_at: string;
          review_count: number;
          has_photo: boolean;
          has_description: boolean;
          has_fee: boolean;
          orientation_count: number;
          reason_count: number;
          weekly_hours: number;
          bookings_total: number;
          bookings_30d: number;
          free_slots_7d: number;
          profile_views_30d: number;
        }[];
      };
      get_admin_search_breakdown: {
        Args: { p_days?: number };
        Returns: { filter_key: string; filter_value: string; uses: number }[];
      };
      get_professional_features: {
        Args: Record<string, never>;
        Returns: { patients: boolean; income: boolean }[];
      };
      get_my_patients: {
        Args: Record<string, never>;
        Returns: {
          patient_key: string;
          first_name: string;
          last_name: string;
          whatsapp: string;
          whatsapp_country: string;
          email: string | null;
          sessions: number;
          no_shows: number;
          cancelled: number;
          first_date: string | null;
          last_date: string | null;
          next_date: string | null;
          next_time: string | null;
          last_modality: AppointmentModality | null;
          note_count: number;
        }[];
      };
      get_my_income: {
        Args: { p_months_back?: number; p_months_ahead?: number };
        Returns: {
          month: string;
          done: number;
          unmarked: number;
          upcoming: number;
          no_shows: number;
          cancelled: number;
          new_patients: number;
          profile_views: number;
        }[];
      };
      get_upcoming_slots: {
        Args: { p_professional_ids: string[]; p_from: string; p_days?: number };
        Returns: {
          professional_id: string;
          slot_date: string;
          start_time: string;
          modality: SlotModality;
        }[];
      };
      get_next_available_date: {
        Args: { p_professional_id: string; p_from_date: string; p_horizon_days?: number };
        Returns: string | null;
      };
      book_appointment: {
        Args: {
          p_professional_id: string;
          p_date: string;
          p_start_time: string;
          p_first_name: string;
          p_last_name: string;
          p_whatsapp: string;
          p_whatsapp_country?: string;
          p_patient_email?: string;
          p_modality?: AppointmentModality | null;
        };
        Returns: string;
      };
      reschedule_appointment: {
        Args: { p_appointment_id: string; p_new_date: string; p_new_start_time: string };
        Returns: void;
      };
      create_appointment_as_professional: {
        Args: {
          p_professional_id: string;
          p_date: string;
          p_start_time: string;
          p_first_name: string;
          p_last_name: string;
          p_whatsapp: string;
          p_whatsapp_country?: string;
          p_patient_email?: string;
          p_repeat_frequency?: string;
          p_repeat_count?: number;
        };
        Returns: {
          appointment_id: string;
          appointment_date: string;
          start_time: string;
          conflict_count: number;
        }[];
      };
      get_schedule_conflicts: {
        Args: { p_professional_id: string };
        Returns: { appointment_id: string }[];
      };
      get_day_schedule: {
        Args: { p_professional_id: string; p_date: string };
        Returns: {
          start_time: string;
          status: string;
          appointment_id: string | null;
          patient_first_name: string | null;
          patient_last_name: string | null;
        }[];
      };
      get_month_availability: {
        Args: { p_professional_id: string; p_year: number; p_month: number };
        Returns: {
          day: string;
          has_available: boolean;
        }[];
      };
      update_slot_duration: {
        Args: { p_professional_id: string; p_minutes: number };
        Returns: void;
      };
      get_published_review_comments: {
        Args: { p_professional_id: string };
        Returns: { id: string; rating: number; comment: string; created_at: string }[];
      };
      get_admin_review_comments: {
        Args: { p_professional_id: string };
        Returns: Database["public"]["Tables"]["reviews"]["Row"][];
      };
      set_review_comment_status: {
        Args: { p_review_id: string; p_status: ReviewCommentStatus };
        Returns: void;
      };
      submit_review: {
        Args: {
          p_token: string;
          p_rating: number;
          p_comment: string | null;
          p_publication_authorized?: boolean;
        };
        Returns: void;
      };
      get_premium_professionals: {
        Args: Record<string, never>;
        Returns: Database["public"]["Tables"]["professionals"]["Row"][];
      };
      search_professionals: {
        Args: {
          p_full_name?: string | null;
          p_profession?: string | null;
          p_consultation_reason?: string | null;
          p_orientation?: string | null;
          p_gender?: string | null;
          p_coverage?: string | null;
          p_modality?: string | null;
          p_province?: string | null;
          p_city?: string | null;
        };
        Returns: Database["public"]["Tables"]["professionals"]["Row"][];
      };
      get_weekly_bookings_report: {
        Args: { p_start: string; p_weeks?: number };
        Returns: {
          professional_id: string;
          full_name: string;
          is_active: boolean;
          week_start: string;
          session_count: number;
          web_count: number;
          agenda_count: number;
          cancelled_count: number;
        }[];
      };
      get_professional_report: {
        Args: Record<string, never>;
        Returns: {
          professional_id: string;
          full_name: string;
          is_active: boolean;
          average_rating: number | null;
          review_count: number;
          comment_count: number;
          pending_comment_count: number;
          reservado_count: number;
          realizado_count: number;
          cancelado_count: number;
          no_asistio_count: number;
        }[];
      };
      get_review_context: {
        Args: { p_token: string };
        Returns: {
          patient_first_name: string;
          appointment_date: string;
          start_time: string;
          professional_full_name: string;
          professional_photo_url: string | null;
          professional_profession: string;
          professional_license_number: string | null;
          professional_license_type: string | null;
          professional_license_province: string | null;
          professional_gender: string | null;
        }[];
      };
    };
    Enums: {
      user_role: UserRole;
      appointment_status: AppointmentStatus;
      email_recipient_type: EmailRecipientType;
      email_notification_status: EmailNotificationStatus;
    };
    CompositeTypes: Record<never, never>;
  };
}
