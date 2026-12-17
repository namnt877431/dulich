export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type ExpenseMode = "splitwise" | "common_fund";

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          email: string;
          display_name: string;
          avatar_url: string | null;
          created_at: string;
        };
        Insert: {
          id: string;
          email: string;
          display_name: string;
          avatar_url?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          email?: string;
          display_name?: string;
          avatar_url?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      trips: {
        Row: {
          id: string;
          name: string;
          description: string | null;
          cover_image: string | null;
          start_date: string;
          end_date: string;
          expense_mode: ExpenseMode;
          common_fund_initial: number;
          created_by: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          description?: string | null;
          cover_image?: string | null;
          start_date: string;
          end_date: string;
          expense_mode?: ExpenseMode;
          common_fund_initial?: number;
          created_by: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          description?: string | null;
          cover_image?: string | null;
          start_date?: string;
          end_date?: string;
          expense_mode?: ExpenseMode;
          common_fund_initial?: number;
          created_by?: string;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "trips_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      trip_members: {
        Row: {
          id: string;
          trip_id: string;
          user_id: string;
          role: "owner" | "editor" | "viewer";
          joined_at: string;
        };
        Insert: {
          id?: string;
          trip_id: string;
          user_id: string;
          role?: "owner" | "editor" | "viewer";
          joined_at?: string;
        };
        Update: {
          id?: string;
          trip_id?: string;
          user_id?: string;
          role?: "owner" | "editor" | "viewer";
          joined_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "trip_members_trip_id_fkey";
            columns: ["trip_id"];
            isOneToOne: false;
            referencedRelation: "trips";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "trip_members_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      itinerary_items: {
        Row: {
          id: string;
          trip_id: string;
          day_number: number;
          sort_order: number;
          title: string;
          description: string | null;
          location_name: string | null;
          latitude: number | null;
          longitude: number | null;
          google_maps_url: string | null;
          start_time: string | null;
          end_time: string | null;
          category: "transport" | "accommodation" | "activity" | "food" | "other";
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          trip_id: string;
          day_number: number;
          sort_order: number;
          title: string;
          description?: string | null;
          location_name?: string | null;
          latitude?: number | null;
          longitude?: number | null;
          google_maps_url?: string | null;
          start_time?: string | null;
          end_time?: string | null;
          category?: "transport" | "accommodation" | "activity" | "food" | "other";
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          trip_id?: string;
          day_number?: number;
          sort_order?: number;
          title?: string;
          description?: string | null;
          location_name?: string | null;
          latitude?: number | null;
          longitude?: number | null;
          google_maps_url?: string | null;
          start_time?: string | null;
          end_time?: string | null;
          category?: "transport" | "accommodation" | "activity" | "food" | "other";
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "itinerary_items_trip_id_fkey";
            columns: ["trip_id"];
            isOneToOne: false;
            referencedRelation: "trips";
            referencedColumns: ["id"];
          },
        ];
      };
      expenses: {
        Row: {
          id: string;
          trip_id: string;
          title: string;
          amount: number;
          currency: string;
          payer_id: string;
          category: "transport" | "accommodation" | "food" | "activity" | "shopping" | "other";
          notes: string | null;
          receipt_url: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          trip_id: string;
          title: string;
          amount: number;
          currency?: string;
          payer_id: string;
          category?: "transport" | "accommodation" | "food" | "activity" | "shopping" | "other";
          notes?: string | null;
          receipt_url?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          trip_id?: string;
          title?: string;
          amount?: number;
          currency?: string;
          payer_id?: string;
          category?: "transport" | "accommodation" | "food" | "activity" | "shopping" | "other";
          notes?: string | null;
          receipt_url?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "expenses_trip_id_fkey";
            columns: ["trip_id"];
            isOneToOne: false;
            referencedRelation: "trips";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "expenses_payer_id_fkey";
            columns: ["payer_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      expense_splits: {
        Row: {
          id: string;
          expense_id: string;
          user_id: string;
          amount: number;
          is_settled: boolean;
        };
        Insert: {
          id?: string;
          expense_id: string;
          user_id: string;
          amount: number;
          is_settled?: boolean;
        };
        Update: {
          id?: string;
          expense_id?: string;
          user_id?: string;
          amount?: number;
          is_settled?: boolean;
        };
        Relationships: [
          {
            foreignKeyName: "expense_splits_expense_id_fkey";
            columns: ["expense_id"];
            isOneToOne: false;
            referencedRelation: "expenses";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "expense_splits_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: {
      trip_role: "owner" | "editor" | "viewer";
      itinerary_category: "transport" | "accommodation" | "activity" | "food" | "other";
      expense_category: "transport" | "accommodation" | "food" | "activity" | "shopping" | "other";
    };
    CompositeTypes: Record<string, never>;
  };
};

export type Profile = Database["public"]["Tables"]["profiles"]["Row"];
export type Trip = Database["public"]["Tables"]["trips"]["Row"];
export type TripMember = Database["public"]["Tables"]["trip_members"]["Row"];
export type ItineraryItem = Database["public"]["Tables"]["itinerary_items"]["Row"];
export type Expense = Database["public"]["Tables"]["expenses"]["Row"];
export type ExpenseSplit = Database["public"]["Tables"]["expense_splits"]["Row"];

export type PackingKind = "each" | "shared";

export type PackingItem = {
  id: string;
  trip_id: string;
  title: string;
  /** each: mỗi người tự mang · shared: đồ chung, một người mang */
  kind: PackingKind;
  assignee_id: string | null;
  created_by: string | null;
  created_at: string;
  /** Những người đã đánh dấu xong */
  checked_by: string[];
};

/** before: tự ẩn từ ngày khởi hành. trip: hiện suốt chuyến. */
export type NoteScope = "before" | "trip";

export type TripNote = {
  id: string;
  trip_id: string;
  body: string;
  scope: NoteScope;
  created_by: string | null;
  created_at: string;
  updated_at: string;
};

export type TripWithMembers = Trip & {
  trip_members: (TripMember & { profiles: Profile })[];
};

export type ExpenseWithSplits = Expense & {
  expense_splits: (ExpenseSplit & { profiles: Profile })[];
  profiles: Profile;
};
