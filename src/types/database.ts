// Tipe database untuk klien Supabase.
// Ditulis tangan agar cocok dengan supabase/migrations/. Setelah Supabase lokal
// berjalan, bisa diganti hasil generate: `npm run db:types`.

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type AvailabilityStatus = "booked" | "blocked";
export type CalendarStatus = "available" | AvailabilityStatus;
export type BookingSource = "direct" | "ota" | "other";
export type ProfileRole = "owner" | "staff";
export type Lang = "id" | "en";

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          full_name: string;
          role: ProfileRole;
          is_active: boolean;
          created_at: string;
        };
        Insert: {
          id: string;
          full_name: string;
          role: ProfileRole;
          is_active?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          full_name?: string;
          role?: ProfileRole;
          is_active?: boolean;
          created_at?: string;
        };
        Relationships: [];
      };
      villas: {
        Row: {
          id: string;
          slug: string;
          name: string;
          description_id: string | null;
          description_en: string | null;
          rules_id: string | null;
          rules_en: string | null;
          capacity: number;
          bedrooms: number;
          bathrooms: number;
          amenities: string[];
          amenities_en: string[] | null;
          base_price: number;
          weekend_price: number | null;
          min_nights: number;
          maps_url: string | null;
          is_active: boolean;
          sort_order: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          slug: string;
          name: string;
          description_id?: string | null;
          description_en?: string | null;
          rules_id?: string | null;
          rules_en?: string | null;
          capacity: number;
          bedrooms?: number;
          bathrooms?: number;
          amenities?: string[];
          amenities_en?: string[] | null;
          base_price: number;
          weekend_price?: number | null;
          min_nights?: number;
          maps_url?: string | null;
          is_active?: boolean;
          sort_order?: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["villas"]["Insert"]>;
        Relationships: [];
      };
      villa_photos: {
        Row: {
          id: string;
          villa_id: string;
          storage_path: string;
          alt: string | null;
          sort_order: number;
        };
        Insert: {
          id?: string;
          villa_id: string;
          storage_path: string;
          alt?: string | null;
          sort_order?: number;
        };
        Update: Partial<Database["public"]["Tables"]["villa_photos"]["Insert"]>;
        Relationships: [
          {
            foreignKeyName: "villa_photos_villa_id_fkey";
            columns: ["villa_id"];
            isOneToOne: false;
            referencedRelation: "villas";
            referencedColumns: ["id"];
          },
        ];
      };
      seasonal_rates: {
        Row: {
          id: string;
          villa_id: string;
          label: string | null;
          start_date: string;
          end_date: string;
          price: number;
          min_nights: number | null;
        };
        Insert: {
          id?: string;
          villa_id: string;
          label?: string | null;
          start_date: string;
          end_date: string;
          price: number;
          min_nights?: number | null;
        };
        Update: Partial<Database["public"]["Tables"]["seasonal_rates"]["Insert"]>;
        Relationships: [
          {
            foreignKeyName: "seasonal_rates_villa_id_fkey";
            columns: ["villa_id"];
            isOneToOne: false;
            referencedRelation: "villas";
            referencedColumns: ["id"];
          },
        ];
      };
      availability: {
        Row: {
          villa_id: string;
          date: string;
          status: AvailabilityStatus;
          updated_at: string;
        };
        Insert: {
          villa_id: string;
          date: string;
          status: AvailabilityStatus;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["availability"]["Insert"]>;
        Relationships: [
          {
            foreignKeyName: "availability_villa_id_fkey";
            columns: ["villa_id"];
            isOneToOne: false;
            referencedRelation: "villas";
            referencedColumns: ["id"];
          },
        ];
      };
      availability_notes: {
        Row: {
          villa_id: string;
          date: string;
          note: string | null;
          source: BookingSource | null;
          updated_by: string | null;
          updated_at: string;
        };
        Insert: {
          villa_id: string;
          date: string;
          note?: string | null;
          source?: BookingSource | null;
          updated_by?: string | null;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["availability_notes"]["Insert"]>;
        Relationships: [];
      };
      availability_log: {
        Row: {
          id: number;
          villa_id: string;
          date: string;
          old_status: CalendarStatus;
          new_status: CalendarStatus;
          action: "set" | "undo";
          changed_by: string | null;
          changed_at: string;
        };
        Insert: {
          id?: never;
          villa_id: string;
          date: string;
          old_status: CalendarStatus;
          new_status: CalendarStatus;
          action?: "set" | "undo";
          changed_by?: string | null;
          changed_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["availability_log"]["Insert"]>;
        Relationships: [];
      };
      wa_clicks: {
        Row: {
          id: number;
          villa_id: string | null;
          lang: Lang;
          has_dates: boolean;
          created_at: string;
        };
        Insert: {
          id?: never;
          villa_id?: string | null;
          lang: Lang;
          has_dates: boolean;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["wa_clicks"]["Insert"]>;
        Relationships: [];
      };
      settings: {
        Row: {
          id: number;
          site_name: string;
          whatsapp_number: string;
          template_id: string;
          template_en: string;
        };
        Insert: {
          id?: number;
          site_name: string;
          whatsapp_number: string;
          template_id: string;
          template_en: string;
        };
        Update: Partial<Database["public"]["Tables"]["settings"]["Insert"]>;
        Relationships: [];
      };
    };
    Views: { [_ in never]: never };
    Functions: {
      is_staff: { Args: Record<PropertyKey, never>; Returns: boolean };
      is_owner: { Args: Record<PropertyKey, never>; Returns: boolean };
      set_availability: {
        Args: {
          p_villa_id: string;
          p_dates: string[];
          p_status: CalendarStatus;
          p_note?: string | null;
          p_source?: BookingSource | null;
          p_force?: boolean;
        };
        // Keadaan lama per tanggal: [{date, status, note, source}]
        Returns: Json;
      };
      restore_availability: {
        Args: { p_villa_id: string; p_changes: Json };
        Returns: undefined;
      };
      get_availability_notes: {
        Args: { p_villa_id: string; p_from: string; p_to: string };
        Returns: {
          date: string;
          note: string | null;
          source: BookingSource | null;
          updated_at: string;
          updated_by_name: string | null;
        }[];
      };
      log_wa_click: {
        Args: { p_villa_id: string | null; p_lang: Lang; p_has_dates: boolean };
        Returns: undefined;
      };
      get_villa_last_updated: {
        Args: { p_villa_id: string };
        Returns: string | null;
      };
      get_monthly_summary: {
        Args: { p_month: string; p_tz?: string };
        // Satu baris per villa + satu baris villa_id = null (tombol mengambang).
        Returns: {
          villa_id: string | null;
          villa_name: string | null;
          is_active: boolean | null;
          booked_nights: number;
          nights_direct: number;
          nights_ota: number;
          nights_other: number;
          nights_no_source: number;
          wa_clicks: number;
          wa_clicks_with_dates: number;
        }[];
      };
    };
    Enums: { [_ in never]: never };
    CompositeTypes: { [_ in never]: never };
  };
};
