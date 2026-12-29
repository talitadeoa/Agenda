export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export interface Database {
  public: {
    Tables: {
      backlog: {
        Row: {
          id: string;
          user_id: string;
          text: string;
          completed: boolean;
          completed_at: string | null;
          subtasks: Json;
          project_id: string | null;
          section: string | null;
          order: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          text: string;
          completed?: boolean;
          completed_at?: string | null;
          subtasks?: Json;
          project_id?: string | null;
          section?: string | null;
          order?: number;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          text?: string;
          completed?: boolean;
          completed_at?: string | null;
          subtasks?: Json;
          project_id?: string | null;
          section?: string | null;
          order?: number;
          created_at?: string;
        };
        Relationships: [];
      };
      notes: {
        Row: {
          id: string;
          user_id: string;
          date: string;
          text: string | null;
          is_checkbox: boolean | null;
          completed: boolean | null;
          completed_at: string | null;
          routine_id: string | null;
          parent_id: string | null;
          order: number | null;
          start_time: string | null;
          end_time: string | null;
          project_id: string | null;
          source_id: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          date: string;
          text?: string | null;
          is_checkbox?: boolean | null;
          completed?: boolean | null;
          completed_at?: string | null;
          routine_id?: string | null;
          parent_id?: string | null;
          order?: number | null;
          start_time?: string | null;
          end_time?: string | null;
          project_id?: string | null;
          source_id?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          date?: string;
          text?: string | null;
          is_checkbox?: boolean | null;
          completed?: boolean | null;
          completed_at?: string | null;
          routine_id?: string | null;
          parent_id?: string | null;
          order?: number | null;
          start_time?: string | null;
          end_time?: string | null;
          project_id?: string | null;
          source_id?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      pages: {
        Row: {
          id: string;
          user_id: string;
          title: string;
          content: string | null;
          pinned: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          title: string;
          content?: string | null;
          pinned?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          title?: string;
          content?: string | null;
          pinned?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      welcome_onboarding: {
        Row: {
          user_id: string;
          device_type: string;
          first_seen_date: string;
          first_seen_at: string;
          welcome_inserted_at: string | null;
          welcome_version: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          user_id: string;
          device_type: string;
          first_seen_date: string;
          first_seen_at?: string;
          welcome_inserted_at?: string | null;
          welcome_version?: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          user_id?: string;
          device_type?: string;
          first_seen_date?: string;
          first_seen_at?: string;
          welcome_inserted_at?: string | null;
          welcome_version?: string;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      profiles: {
        Row: {
          id: string;
          username: string | null;
          theme_prefs: Json | null;
          farol_prefs: Json | null;
          updated_at: string | null;
        };
        Insert: {
          id: string;
          username?: string | null;
          theme_prefs?: Json | null;
          farol_prefs?: Json | null;
          updated_at?: string | null;
        };
        Update: {
          id?: string;
          username?: string | null;
          theme_prefs?: Json | null;
          farol_prefs?: Json | null;
          updated_at?: string | null;
        };
        Relationships: [];
      };
      routines: {
        Row: {
          id: string;
          user_id: string;
          text: string;
          type: string;
          frequency_config: Json | null;
          subtasks: Json | null;
          start_date: string | null;
          order: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          text: string;
          type: string;
          frequency_config?: Json | null;
          subtasks?: Json | null;
          start_date?: string | null;
          order?: number;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          text?: string;
          type?: string;
          frequency_config?: Json | null;
          subtasks?: Json | null;
          start_date?: string | null;
          order?: number;
          created_at?: string;
        };
        Relationships: [];
      };
      metas: {
        Row: {
          id: string;
          user_id: string;
          text: string;
          period: string;
          start_date: string | null;
          end_date: string | null;
          months: Json | null;
          texture: string;
          active: boolean;
          order: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          text: string;
          period?: string;
          start_date?: string | null;
          end_date?: string | null;
          months?: Json | null;
          texture?: string;
          active?: boolean;
          order?: number;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          text?: string;
          period?: string;
          start_date?: string | null;
          end_date?: string | null;
          months?: Json | null;
          texture?: string;
          active?: boolean;
          order?: number;
          created_at?: string;
        };
        Relationships: [];
      };
      day_moods: {
        Row: {
          id: string;
          user_id: string;
          date: string;
          emoji: string;
          note: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          date: string;
          emoji: string;
          note?: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          date?: string;
          emoji?: string;
          note?: string;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      day_mood_history: {
        Row: {
          id: string;
          user_id: string;
          date: string;
          emoji: string;
          note: string;
          selected_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          date: string;
          emoji: string;
          note?: string;
          selected_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          date?: string;
          emoji?: string;
          note?: string;
          selected_at?: string;
        };
        Relationships: [];
      };
      projects: {
        Row: {
          id: string;
          user_id: string;
          name: string;
          description: string;
          area: string;
          color: number;
          image_url: string;
          archived: boolean;
          order: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          name?: string;
          description?: string;
          area?: string;
          color?: number;
          image_url?: string;
          archived?: boolean;
          order?: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          name?: string;
          description?: string;
          area?: string;
          color?: number;
          image_url?: string;
          archived?: boolean;
          order?: number;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}

export type DbTableName = keyof Database["public"]["Tables"];

export type DbRow<TTable extends DbTableName> = Database["public"]["Tables"][TTable]["Row"];
export type DbInsert<TTable extends DbTableName> = Database["public"]["Tables"][TTable]["Insert"];
export type DbUpdate<TTable extends DbTableName> = Database["public"]["Tables"][TTable]["Update"];
