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
    PostgrestVersion: "12.2.12 (cd3cf9e)"
  }
  public: {
    Tables: {
      assignments: {
        Row: {
          assignment_order: number
          created_at: string
          description: string
          id: string
          is_locked: boolean
          module_id: string
          title: string
          upload_field: string
        }
        Insert: {
          assignment_order: number
          created_at?: string
          description: string
          id?: string
          is_locked?: boolean
          module_id: string
          title: string
          upload_field: string
        }
        Update: {
          assignment_order?: number
          created_at?: string
          description?: string
          id?: string
          is_locked?: boolean
          module_id?: string
          title?: string
          upload_field?: string
        }
        Relationships: [
          {
            foreignKeyName: "assignments_module_id_fkey"
            columns: ["module_id"]
            isOneToOne: false
            referencedRelation: "modules"
            referencedColumns: ["id"]
          },
        ]
      }
      contact_messages: {
        Row: {
          created_at: string
          email: string
          id: string
          is_read: boolean
          message: string
          name: string
          subject: string | null
          updated_at: string
        }
        Insert: {
          created_at?: string
          email: string
          id?: string
          is_read?: boolean
          message: string
          name: string
          subject?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          is_read?: boolean
          message?: string
          name?: string
          subject?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      courses: {
        Row: {
          category: string
          certificate: boolean
          created_at: string
          demo_video_embed_code: string | null
          description: string
          duration: string
          id: string
          instructor_description: string
          instructor_image_url: string | null
          instructor_job_title: string
          instructor_name: string
          level: string
          module_unlock_system: boolean
          overview: string
          preview_video_embed_code: string | null
          preview_video_url: string | null
          price: string
          requirements: string[]
          status: string
          thumbnail_url: string | null
          title: string
          total_assignments: number
          total_duration: number
          updated_at: string
          what_you_learn: string[]
        }
        Insert: {
          category: string
          certificate?: boolean
          created_at?: string
          demo_video_embed_code?: string | null
          description: string
          duration: string
          id?: string
          instructor_description: string
          instructor_image_url?: string | null
          instructor_job_title: string
          instructor_name: string
          level: string
          module_unlock_system?: boolean
          overview: string
          preview_video_embed_code?: string | null
          preview_video_url?: string | null
          price: string
          requirements?: string[]
          status?: string
          thumbnail_url?: string | null
          title: string
          total_assignments?: number
          total_duration?: number
          updated_at?: string
          what_you_learn?: string[]
        }
        Update: {
          category?: string
          certificate?: boolean
          created_at?: string
          demo_video_embed_code?: string | null
          description?: string
          duration?: string
          id?: string
          instructor_description?: string
          instructor_image_url?: string | null
          instructor_job_title?: string
          instructor_name?: string
          level?: string
          module_unlock_system?: boolean
          overview?: string
          preview_video_embed_code?: string | null
          preview_video_url?: string | null
          price?: string
          requirements?: string[]
          status?: string
          thumbnail_url?: string | null
          title?: string
          total_assignments?: number
          total_duration?: number
          updated_at?: string
          what_you_learn?: string[]
        }
        Relationships: []
      }
      enrollment_requests: {
        Row: {
          course_id: string
          course_title: string
          created_at: string
          id: string
          request_date: string
          status: string
          user_email: string
          user_id: string
          user_name: string
        }
        Insert: {
          course_id: string
          course_title: string
          created_at?: string
          id?: string
          request_date?: string
          status?: string
          user_email: string
          user_id: string
          user_name: string
        }
        Update: {
          course_id?: string
          course_title?: string
          created_at?: string
          id?: string
          request_date?: string
          status?: string
          user_email?: string
          user_id?: string
          user_name?: string
        }
        Relationships: [
          {
            foreignKeyName: "enrollment_requests_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
        ]
      }
      enrollments: {
        Row: {
          course_id: string
          created_at: string
          enrolled_at: string
          id: string
          status: string
          updated_at: string
          user_id: string
        }
        Insert: {
          course_id: string
          created_at?: string
          enrolled_at?: string
          id?: string
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          course_id?: string
          created_at?: string
          enrolled_at?: string
          id?: string
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      files: {
        Row: {
          created_at: string
          description: string
          file_order: number
          file_url: string | null
          id: string
          is_locked: boolean
          module_id: string
          title: string
        }
        Insert: {
          created_at?: string
          description: string
          file_order: number
          file_url?: string | null
          id?: string
          is_locked?: boolean
          module_id: string
          title: string
        }
        Update: {
          created_at?: string
          description?: string
          file_order?: number
          file_url?: string | null
          id?: string
          is_locked?: boolean
          module_id?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "files_module_id_fkey"
            columns: ["module_id"]
            isOneToOne: false
            referencedRelation: "modules"
            referencedColumns: ["id"]
          },
        ]
      }
      modules: {
        Row: {
          course_id: string
          created_at: string
          id: string
          is_locked: boolean
          module_order: number
          name: string
          total_duration: number
          unlock_requires_approval: boolean
          updated_at: string
        }
        Insert: {
          course_id: string
          created_at?: string
          id?: string
          is_locked?: boolean
          module_order: number
          name: string
          total_duration?: number
          unlock_requires_approval?: boolean
          updated_at?: string
        }
        Update: {
          course_id?: string
          created_at?: string
          id?: string
          is_locked?: boolean
          module_order?: number
          name?: string
          total_duration?: number
          unlock_requires_approval?: boolean
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "modules_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_fields: {
        Row: {
          created_at: string
          field_label: string
          field_name: string
          field_options: Json | null
          field_order: number
          field_type: string
          id: string
          is_required: boolean
        }
        Insert: {
          created_at?: string
          field_label: string
          field_name: string
          field_options?: Json | null
          field_order?: number
          field_type: string
          id?: string
          is_required?: boolean
        }
        Update: {
          created_at?: string
          field_label?: string
          field_name?: string
          field_options?: Json | null
          field_order?: number
          field_type?: string
          id?: string
          is_required?: boolean
        }
        Relationships: []
      }
      payment_orders: {
        Row: {
          additional_data: Json | null
          course_id: string
          course_price: string
          course_title: string
          created_at: string
          id: string
          payment_proof_deleted_at: string | null
          payment_proof_path: string | null
          payment_proof_url: string | null
          reviewed_at: string | null
          status: string
          student_email: string
          student_name: string
          student_phone: string | null
          submitted_at: string
        }
        Insert: {
          additional_data?: Json | null
          course_id: string
          course_price: string
          course_title: string
          created_at?: string
          id?: string
          payment_proof_deleted_at?: string | null
          payment_proof_path?: string | null
          payment_proof_url?: string | null
          reviewed_at?: string | null
          status?: string
          student_email: string
          student_name: string
          student_phone?: string | null
          submitted_at?: string
        }
        Update: {
          additional_data?: Json | null
          course_id?: string
          course_price?: string
          course_title?: string
          created_at?: string
          id?: string
          payment_proof_deleted_at?: string | null
          payment_proof_path?: string | null
          payment_proof_url?: string | null
          reviewed_at?: string | null
          status?: string
          student_email?: string
          student_name?: string
          student_phone?: string | null
          submitted_at?: string
        }
        Relationships: []
      }
      payment_settings: {
        Row: {
          account_name: string | null
          bank_account: string | null
          bank_name: string | null
          created_at: string
          id: string
          instructions: string | null
          qr_code_image_url: string | null
          qr_codes: Json | null
          updated_at: string
        }
        Insert: {
          account_name?: string | null
          bank_account?: string | null
          bank_name?: string | null
          created_at?: string
          id?: string
          instructions?: string | null
          qr_code_image_url?: string | null
          qr_codes?: Json | null
          updated_at?: string
        }
        Update: {
          account_name?: string | null
          bank_account?: string | null
          bank_name?: string | null
          created_at?: string
          id?: string
          instructions?: string | null
          qr_code_image_url?: string | null
          qr_codes?: Json | null
          updated_at?: string
        }
        Relationships: []
      }
      quiz_questions: {
        Row: {
          correct_answer: number
          created_at: string
          id: string
          options: string[]
          question: string
          question_order: number
          quiz_id: string
        }
        Insert: {
          correct_answer: number
          created_at?: string
          id?: string
          options: string[]
          question: string
          question_order: number
          quiz_id: string
        }
        Update: {
          correct_answer?: number
          created_at?: string
          id?: string
          options?: string[]
          question?: string
          question_order?: number
          quiz_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "quiz_questions_quiz_id_fkey"
            columns: ["quiz_id"]
            isOneToOne: false
            referencedRelation: "quizzes"
            referencedColumns: ["id"]
          },
        ]
      }
      quizzes: {
        Row: {
          created_at: string
          description: string
          id: string
          is_locked: boolean
          module_id: string
          passing_score: number
          quiz_order: number
          title: string
        }
        Insert: {
          created_at?: string
          description: string
          id?: string
          is_locked?: boolean
          module_id: string
          passing_score?: number
          quiz_order: number
          title: string
        }
        Update: {
          created_at?: string
          description?: string
          id?: string
          is_locked?: boolean
          module_id?: string
          passing_score?: number
          quiz_order?: number
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "quizzes_module_id_fkey"
            columns: ["module_id"]
            isOneToOne: false
            referencedRelation: "modules"
            referencedColumns: ["id"]
          },
        ]
      }
      reviews: {
        Row: {
          created_at: string
          id: string
          image: string | null
          name: string
          quote: string
          rating: number
          title: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          image?: string | null
          name: string
          quote: string
          rating?: number
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          image?: string | null
          name?: string
          quote?: string
          rating?: number
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      submissions: {
        Row: {
          assignment_id: string | null
          course_id: string
          feedback: string | null
          id: string
          reviewed_at: string | null
          score: number | null
          status: string
          submission_data: Json
          submitted_at: string
          type: string
          user_id: string
        }
        Insert: {
          assignment_id?: string | null
          course_id: string
          feedback?: string | null
          id?: string
          reviewed_at?: string | null
          score?: number | null
          status?: string
          submission_data: Json
          submitted_at?: string
          type: string
          user_id: string
        }
        Update: {
          assignment_id?: string | null
          course_id?: string
          feedback?: string | null
          id?: string
          reviewed_at?: string | null
          score?: number | null
          status?: string
          submission_data?: Json
          submitted_at?: string
          type?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "submissions_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "submissions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      users: {
        Row: {
          created_at: string
          email: string
          id: string
          name: string
          password: string
          role: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          email: string
          id?: string
          name: string
          password: string
          role: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          name?: string
          password?: string
          role?: string
          updated_at?: string
        }
        Relationships: []
      }
      videos: {
        Row: {
          created_at: string
          description: string
          duration: number
          embed_code: string | null
          id: string
          is_locked: boolean
          module_id: string
          title: string
          video_order: number
        }
        Insert: {
          created_at?: string
          description: string
          duration?: number
          embed_code?: string | null
          id?: string
          is_locked?: boolean
          module_id: string
          title: string
          video_order: number
        }
        Update: {
          created_at?: string
          description?: string
          duration?: number
          embed_code?: string | null
          id?: string
          is_locked?: boolean
          module_id?: string
          title?: string
          video_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "videos_module_id_fkey"
            columns: ["module_id"]
            isOneToOne: false
            referencedRelation: "modules"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      [_ in never]: never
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
    Enums: {},
  },
} as const
