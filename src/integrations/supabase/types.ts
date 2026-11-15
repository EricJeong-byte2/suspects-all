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
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      ai_investigation_access_blocks: {
        Row: {
          blocked_at: string
          message: string
          model_id: string
          status: number
        }
        Insert: {
          blocked_at?: string
          message: string
          model_id: string
          status: number
        }
        Update: {
          blocked_at?: string
          message?: string
          model_id?: string
          status?: number
        }
        Relationships: []
      }
      case_answers: {
        Row: {
          case_id: string
          english_keywords: Json
          is_culprit: boolean
          line_a: string
          line_b: string
          line_c: string
          method_kw: Json
          motive_kw: Json
          suspect_id: string
          true_method: string
          true_motive: string
          true_weapon: string
          weapon_kw: Json
        }
        Insert: {
          case_id: string
          english_keywords?: Json
          is_culprit?: boolean
          line_a: string
          line_b: string
          line_c: string
          method_kw: Json
          motive_kw: Json
          suspect_id: string
          true_method: string
          true_motive: string
          true_weapon: string
          weapon_kw: Json
        }
        Update: {
          case_id?: string
          english_keywords?: Json
          is_culprit?: boolean
          line_a?: string
          line_b?: string
          line_c?: string
          method_kw?: Json
          motive_kw?: Json
          suspect_id?: string
          true_method?: string
          true_motive?: string
          true_weapon?: string
          weapon_kw?: Json
        }
        Relationships: []
      }
      case_completions: {
        Row: {
          best_grade: string
          best_score: number
          case_id: string
          first_cleared_at: string
          id: string
          suspect_id: string
          user_id: string
        }
        Insert: {
          best_grade: string
          best_score: number
          case_id: string
          first_cleared_at?: string
          id?: string
          suspect_id: string
          user_id: string
        }
        Update: {
          best_grade?: string
          best_score?: number
          case_id?: string
          first_cleared_at?: string
          id?: string
          suspect_id?: string
          user_id?: string
        }
        Relationships: []
      }
      case_lies: {
        Row: {
          case_id: string
          field: string
          level: number
          statement_id: string
          struck: string
          suspect_id: string
          truth: string
        }
        Insert: {
          case_id: string
          field: string
          level: number
          statement_id: string
          struck: string
          suspect_id: string
          truth: string
        }
        Update: {
          case_id?: string
          field?: string
          level?: number
          statement_id?: string
          struck?: string
          suspect_id?: string
          truth?: string
        }
        Relationships: []
      }
      case_questions: {
        Row: {
          case_id: string
          question_id: string
          suspect_id: string
          tier: number
        }
        Insert: {
          case_id: string
          question_id: string
          suspect_id: string
          tier: number
        }
        Update: {
          case_id?: string
          question_id?: string
          suspect_id?: string
          tier?: number
        }
        Relationships: []
      }
      leaderboard_entries: {
        Row: {
          case_id: string
          completed_at: string
          elapsed_seconds: number
          grade: string
          id: string
          score: number
          suspect_id: string
          user_id: string
        }
        Insert: {
          case_id: string
          completed_at?: string
          elapsed_seconds: number
          grade: string
          id?: string
          score: number
          suspect_id: string
          user_id: string
        }
        Update: {
          case_id?: string
          completed_at?: string
          elapsed_seconds?: number
          grade?: string
          id?: string
          score?: number
          suspect_id?: string
          user_id?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          created_at: string
          name: string
          tag: number
          user_id: string
        }
        Insert: {
          created_at?: string
          name: string
          tag: number
          user_id: string
        }
        Update: {
          created_at?: string
          name?: string
          tag?: number
          user_id?: string
        }
        Relationships: []
      }
      progress: {
        Row: {
          asked: Json
          best_grade: string | null
          best_rate: number | null
          best_score: number | null
          case_id: string
          clues: Json
          difficulty: string
          flagged: Json
          grade: string | null
          id: string
          last_saved_at: string
          notes: string
          questions_left: Json
          rate: number
          report_answers: Json | null
          result: Json | null
          selected_culprit: string | null
          started_at: string
          status: string
          time_left: number
          updated_at: string
          user_id: string
          version: number
        }
        Insert: {
          asked?: Json
          best_grade?: string | null
          best_rate?: number | null
          best_score?: number | null
          case_id: string
          clues?: Json
          difficulty?: string
          flagged?: Json
          grade?: string | null
          id?: string
          last_saved_at?: string
          notes?: string
          questions_left?: Json
          rate?: number
          report_answers?: Json | null
          result?: Json | null
          selected_culprit?: string | null
          started_at?: string
          status?: string
          time_left?: number
          updated_at?: string
          user_id: string
          version?: number
        }
        Update: {
          asked?: Json
          best_grade?: string | null
          best_rate?: number | null
          best_score?: number | null
          case_id?: string
          clues?: Json
          difficulty?: string
          flagged?: Json
          grade?: string | null
          id?: string
          last_saved_at?: string
          notes?: string
          questions_left?: Json
          rate?: number
          report_answers?: Json | null
          result?: Json | null
          selected_culprit?: string | null
          started_at?: string
          status?: string
          time_left?: number
          updated_at?: string
          user_id?: string
          version?: number
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      _kw_score: { Args: { answer: string; groups: Json }; Returns: number }
      _norm: { Args: { t: string }; Returns: string }
      _public_state: {
        Args: { p: Database["public"]["Tables"]["progress"]["Row"] }
        Returns: Json
      }
      _remaining: {
        Args: { p: Database["public"]["Tables"]["progress"]["Row"] }
        Returns: number
      }
      ask_question: {
        Args: { p_case: string; p_question: string }
        Returns: Json
      }
      claim_detective_name: { Args: { p_name: string }; Returns: Json }
      flag_answer: {
        Args: { p_case: string; p_question: string }
        Returns: Json
      }
      flag_statement: {
        Args: { p_case: string; p_statement: string }
        Returns: Json
      }
      get_case_state: { Args: { p_case: string }; Returns: Json }
      get_leaderboard: {
        Args: { p_case: string }
        Returns: {
          completed_at: string
          elapsed_seconds: number
          grade: string
          is_me: boolean
          name: string
          rank: number
          score: number
          tag: number
        }[]
      }
      save_progress: {
        Args: { p_case: string; p_notes: string; p_time_left: number }
        Returns: Json
      }
      start_case: {
        Args: { p_case: string; p_difficulty: string }
        Returns: Json
      }
      submit_report: {
        Args: {
          p_case: string
          p_method: string
          p_motive: string
          p_suspect: string
          p_weapon: string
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
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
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
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
