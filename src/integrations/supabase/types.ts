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
    PostgrestVersion: "14.17"
  }
  public: {
    Tables: {
      activities: {
        Row: {
          cover_image_url: string | null
          description: string | null
          icon: string | null
          id: string
          image_url: string | null
          is_active: boolean
          media_urls: NonNullable<Json>
          position: number
          short_description: string
          slug: string
          title: string
        }
        ComputedFields: never
        Insert: {
          cover_image_url?: string | null
          description?: string | null
          icon?: string | null
          id?: string
          image_url?: string | null
          is_active?: boolean
          media_urls?: NonNullable<Json>
          position?: number
          short_description: string
          slug: string
          title: string
        }
        Update: {
          cover_image_url?: string | null
          description?: string | null
          icon?: string | null
          id?: string
          image_url?: string | null
          is_active?: boolean
          media_urls?: NonNullable<Json>
          position?: number
          short_description?: string
          slug?: string
          title?: string
        }
        Relationships: []
      }
      ai_conversation_messages: {
        Row: {
          content: string
          conversation_id: string
          created_at: string
          id: string
          metadata: NonNullable<Json>
          role: string
        }
        ComputedFields: never
        Insert: {
          content: string
          conversation_id: string
          created_at?: string
          id?: string
          metadata?: NonNullable<Json>
          role: string
        }
        Update: {
          content?: string
          conversation_id?: string
          created_at?: string
          id?: string
          metadata?: NonNullable<Json>
          role?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_conversation_messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "ai_conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_conversations: {
        Row: {
          assigned_to: string | null
          id: string
          intent: string | null
          last_message_at: string
          metadata: NonNullable<Json>
          session_key: string
          started_at: string
          status: string
          summary: string | null
          visitor_id: string
        }
        ComputedFields: never
        Insert: {
          assigned_to?: string | null
          id?: string
          intent?: string | null
          last_message_at?: string
          metadata?: NonNullable<Json>
          session_key: string
          started_at?: string
          status?: string
          summary?: string | null
          visitor_id: string
        }
        Update: {
          assigned_to?: string | null
          id?: string
          intent?: string | null
          last_message_at?: string
          metadata?: NonNullable<Json>
          session_key?: string
          started_at?: string
          status?: string
          summary?: string | null
          visitor_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_conversations_visitor_id_fkey"
            columns: ["visitor_id"]
            isOneToOne: false
            referencedRelation: "ai_visitors"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_knowledge: {
        Row: {
          answer: string
          created_at: string
          id: string
          is_active: boolean
          position: number
          question: string
        }
        ComputedFields: never
        Insert: {
          answer: string
          created_at?: string
          id?: string
          is_active?: boolean
          position?: number
          question: string
        }
        Update: {
          answer?: string
          created_at?: string
          id?: string
          is_active?: boolean
          position?: number
          question?: string
        }
        Relationships: []
      }
      ai_visitors: {
        Row: {
          budget_range: string | null
          city: string | null
          company: string | null
          consent_contact: boolean
          country: string | null
          desired_date: string | null
          email: string | null
          first_seen_at: string
          full_name: string | null
          id: string
          last_seen_at: string
          metadata: NonNullable<Json>
          notes: string | null
          phone: string | null
          project_type: string | null
          request_type: string | null
          source: string | null
          status: string
          visitor_key: string
        }
        ComputedFields: never
        Insert: {
          budget_range?: string | null
          city?: string | null
          company?: string | null
          consent_contact?: boolean
          country?: string | null
          desired_date?: string | null
          email?: string | null
          first_seen_at?: string
          full_name?: string | null
          id?: string
          last_seen_at?: string
          metadata?: NonNullable<Json>
          notes?: string | null
          phone?: string | null
          project_type?: string | null
          request_type?: string | null
          source?: string | null
          status?: string
          visitor_key: string
        }
        Update: {
          budget_range?: string | null
          city?: string | null
          company?: string | null
          consent_contact?: boolean
          country?: string | null
          desired_date?: string | null
          email?: string | null
          first_seen_at?: string
          full_name?: string | null
          id?: string
          last_seen_at?: string
          metadata?: NonNullable<Json>
          notes?: string | null
          phone?: string | null
          project_type?: string | null
          request_type?: string | null
          source?: string | null
          status?: string
          visitor_key?: string
        }
        Relationships: []
      }
      appointment_settings: {
        Row: {
          id: boolean
          max_days_ahead: number
          min_notice_hours: number
          public_meeting_url: string | null
          slot_duration_minutes: number
          timezone: string
          updated_at: string
          weekly_hours: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          id?: boolean
          max_days_ahead?: number
          min_notice_hours?: number
          public_meeting_url?: string | null
          slot_duration_minutes?: number
          timezone?: string
          updated_at?: string
          weekly_hours?: NonNullable<Json>
        }
        Update: {
          id?: boolean
          max_days_ahead?: number
          min_notice_hours?: number
          public_meeting_url?: string | null
          slot_duration_minutes?: number
          timezone?: string
          updated_at?: string
          weekly_hours?: NonNullable<Json>
        }
        Relationships: []
      }
      appointments: {
        Row: {
          admin_note: string | null
          company: string | null
          confirmation_sent_at: string | null
          created_at: string
          email: string
          ends_at: string
          full_name: string
          id: string
          meeting_url: string | null
          message: string | null
          phone: string
          reminder_sent_at: string | null
          starts_at: string
          status: string
          subject: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          admin_note?: string | null
          company?: string | null
          confirmation_sent_at?: string | null
          created_at?: string
          email: string
          ends_at: string
          full_name: string
          id?: string
          meeting_url?: string | null
          message?: string | null
          phone: string
          reminder_sent_at?: string | null
          starts_at: string
          status?: string
          subject?: string
          updated_at?: string
        }
        Update: {
          admin_note?: string | null
          company?: string | null
          confirmation_sent_at?: string | null
          created_at?: string
          email?: string
          ends_at?: string
          full_name?: string
          id?: string
          meeting_url?: string | null
          message?: string | null
          phone?: string
          reminder_sent_at?: string | null
          starts_at?: string
          status?: string
          subject?: string
          updated_at?: string
        }
        Relationships: []
      }
      company_info: {
        Row: {
          address: string | null
          city: string | null
          country: string | null
          description: string | null
          email: string | null
          facebook_url: string | null
          id: string
          instagram_url: string | null
          latitude: number | null
          linkedin_url: string | null
          logo_jpg_url: string | null
          logo_png_url: string | null
          logo_url: string | null
          longitude: number | null
          name: string
          opening_hours: string | null
          phone_primary: string | null
          phone_secondary: string | null
          postal_box: string | null
          slogan: string
          updated_at: string
          website: string | null
          whatsapp: string | null
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          city?: string | null
          country?: string | null
          description?: string | null
          email?: string | null
          facebook_url?: string | null
          id?: string
          instagram_url?: string | null
          latitude?: number | null
          linkedin_url?: string | null
          logo_jpg_url?: string | null
          logo_png_url?: string | null
          logo_url?: string | null
          longitude?: number | null
          name: string
          opening_hours?: string | null
          phone_primary?: string | null
          phone_secondary?: string | null
          postal_box?: string | null
          slogan?: string
          updated_at?: string
          website?: string | null
          whatsapp?: string | null
        }
        Update: {
          address?: string | null
          city?: string | null
          country?: string | null
          description?: string | null
          email?: string | null
          facebook_url?: string | null
          id?: string
          instagram_url?: string | null
          latitude?: number | null
          linkedin_url?: string | null
          logo_jpg_url?: string | null
          logo_png_url?: string | null
          logo_url?: string | null
          longitude?: number | null
          name?: string
          opening_hours?: string | null
          phone_primary?: string | null
          phone_secondary?: string | null
          postal_box?: string | null
          slogan?: string
          updated_at?: string
          website?: string | null
          whatsapp?: string | null
        }
        Relationships: []
      }
      faq_items: {
        Row: {
          answer: string
          category: string
          created_at: string
          id: string
          is_active: boolean
          position: number
          question: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          answer: string
          category?: string
          created_at?: string
          id?: string
          is_active?: boolean
          position?: number
          question: string
          updated_at?: string
        }
        Update: {
          answer?: string
          category?: string
          created_at?: string
          id?: string
          is_active?: boolean
          position?: number
          question?: string
          updated_at?: string
        }
        Relationships: []
      }
      hero_slides: {
        Row: {
          cta_label: string | null
          cta_url: string | null
          duration_ms: number
          id: string
          image_url: string
          is_active: boolean
          position: number
          subtitle: string | null
          title: string | null
        }
        ComputedFields: never
        Insert: {
          cta_label?: string | null
          cta_url?: string | null
          duration_ms?: number
          id?: string
          image_url: string
          is_active?: boolean
          position?: number
          subtitle?: string | null
          title?: string | null
        }
        Update: {
          cta_label?: string | null
          cta_url?: string | null
          duration_ms?: number
          id?: string
          image_url?: string
          is_active?: boolean
          position?: number
          subtitle?: string | null
          title?: string | null
        }
        Relationships: []
      }
      intro_videos: {
        Row: {
          created_at: string
          cta_label: string | null
          cta_url: string | null
          description: string | null
          id: string
          is_active: boolean
          label: string
          placement: string
          position: number
          title: string | null
          video_url: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          cta_label?: string | null
          cta_url?: string | null
          description?: string | null
          id?: string
          is_active?: boolean
          label: string
          placement?: string
          position?: number
          title?: string | null
          video_url: string
        }
        Update: {
          created_at?: string
          cta_label?: string | null
          cta_url?: string | null
          description?: string | null
          id?: string
          is_active?: boolean
          label?: string
          placement?: string
          position?: number
          title?: string | null
          video_url?: string
        }
        Relationships: []
      }
      mail_rate_limits: {
        Row: {
          key_hash: string
          request_count: number
          window_started_at: string
        }
        ComputedFields: never
        Insert: {
          key_hash: string
          request_count?: number
          window_started_at?: string
        }
        Update: {
          key_hash?: string
          request_count?: number
          window_started_at?: string
        }
        Relationships: []
      }
      media_items: {
        Row: {
          created_at: string
          description: string | null
          id: string
          is_active: boolean
          kind: string
          position: number
          poster_url: string | null
          title: string | null
          url: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          kind?: string
          position?: number
          poster_url?: string | null
          title?: string | null
          url: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          kind?: string
          position?: number
          poster_url?: string | null
          title?: string | null
          url?: string
        }
        Relationships: []
      }
      meeting_participants: {
        Row: {
          created_at: string
          display_name: string | null
          email: string
          id: string
          invitation_status: string
          invited_at: string | null
          joined_at: string | null
          room_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          display_name?: string | null
          email: string
          id?: string
          invitation_status?: string
          invited_at?: string | null
          joined_at?: string | null
          room_id: string
        }
        Update: {
          created_at?: string
          display_name?: string | null
          email?: string
          id?: string
          invitation_status?: string
          invited_at?: string | null
          joined_at?: string | null
          room_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "meeting_participants_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "meeting_rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      meeting_rooms: {
        Row: {
          created_at: string
          created_by_email: string
          description: string | null
          ends_at: string | null
          id: string
          meeting_url: string
          room_code: string
          starts_at: string | null
          status: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by_email: string
          description?: string | null
          ends_at?: string | null
          id?: string
          meeting_url: string
          room_code: string
          starts_at?: string | null
          status?: string
          title?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by_email?: string
          description?: string | null
          ends_at?: string | null
          id?: string
          meeting_url?: string
          room_code?: string
          starts_at?: string | null
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      messages: {
        Row: {
          admin_reply: string | null
          budget_range: string | null
          company: string | null
          created_at: string
          desired_date: string | null
          email: string
          full_name: string
          id: string
          message: string
          phone: string | null
          project_type: string | null
          replied_at: string | null
          request_type: string
          status: string
          subject: string | null
        }
        ComputedFields: never
        Insert: {
          admin_reply?: string | null
          budget_range?: string | null
          company?: string | null
          created_at?: string
          desired_date?: string | null
          email: string
          full_name: string
          id?: string
          message: string
          phone?: string | null
          project_type?: string | null
          replied_at?: string | null
          request_type: string
          status?: string
          subject?: string | null
        }
        Update: {
          admin_reply?: string | null
          budget_range?: string | null
          company?: string | null
          created_at?: string
          desired_date?: string | null
          email?: string
          full_name?: string
          id?: string
          message?: string
          phone?: string | null
          project_type?: string | null
          replied_at?: string | null
          request_type?: string
          status?: string
          subject?: string | null
        }
        Relationships: []
      }
      news: {
        Row: {
          author: string | null
          content: string | null
          cover_image_url: string | null
          created_at: string
          excerpt: string | null
          id: string
          image_url: string | null
          is_published: boolean
          media_urls: NonNullable<Json>
          published_at: string | null
          slug: string
          title: string
          video_poster_url: string | null
          video_url: string | null
          view_count: number
        }
        ComputedFields: never
        Insert: {
          author?: string | null
          content?: string | null
          cover_image_url?: string | null
          created_at?: string
          excerpt?: string | null
          id?: string
          image_url?: string | null
          is_published?: boolean
          media_urls?: NonNullable<Json>
          published_at?: string | null
          slug: string
          title: string
          video_poster_url?: string | null
          video_url?: string | null
          view_count?: number
        }
        Update: {
          author?: string | null
          content?: string | null
          cover_image_url?: string | null
          created_at?: string
          excerpt?: string | null
          id?: string
          image_url?: string | null
          is_published?: boolean
          media_urls?: NonNullable<Json>
          published_at?: string | null
          slug?: string
          title?: string
          video_poster_url?: string | null
          video_url?: string | null
          view_count?: number
        }
        Relationships: []
      }
      newsletter_deliveries: {
        Row: {
          created_at: string
          error_message: string | null
          id: string
          news_id: string
          sent_at: string | null
          status: string
          subscriber_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          error_message?: string | null
          id?: string
          news_id: string
          sent_at?: string | null
          status?: string
          subscriber_id: string
        }
        Update: {
          created_at?: string
          error_message?: string | null
          id?: string
          news_id?: string
          sent_at?: string | null
          status?: string
          subscriber_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "newsletter_deliveries_news_id_fkey"
            columns: ["news_id"]
            isOneToOne: false
            referencedRelation: "news"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "newsletter_deliveries_subscriber_id_fkey"
            columns: ["subscriber_id"]
            isOneToOne: false
            referencedRelation: "newsletter_subscribers"
            referencedColumns: ["id"]
          },
        ]
      }
      newsletter_subscribers: {
        Row: {
          created_at: string
          email: string
          full_name: string
          id: string
          phone: string
          source: string
          status: string
          updated_at: string
          welcome_sent_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          full_name: string
          id?: string
          phone: string
          source?: string
          status?: string
          updated_at?: string
          welcome_sent_at?: string | null
        }
        Update: {
          created_at?: string
          email?: string
          full_name?: string
          id?: string
          phone?: string
          source?: string
          status?: string
          updated_at?: string
          welcome_sent_at?: string | null
        }
        Relationships: []
      }
      partners: {
        Row: {
          id: string
          is_active: boolean
          logo_url: string | null
          name: string
          position: number
          website_url: string | null
        }
        ComputedFields: never
        Insert: {
          id?: string
          is_active?: boolean
          logo_url?: string | null
          name: string
          position?: number
          website_url?: string | null
        }
        Update: {
          id?: string
          is_active?: boolean
          logo_url?: string | null
          name?: string
          position?: number
          website_url?: string | null
        }
        Relationships: []
      }
      projects: {
        Row: {
          category: string | null
          content: string | null
          cover_image_url: string | null
          created_at: string
          id: string
          image_url: string | null
          is_featured: boolean
          is_published: boolean
          location: string | null
          media_urls: NonNullable<Json>
          position: number
          slug: string
          status: string
          summary: string | null
          title: string
        }
        ComputedFields: never
        Insert: {
          category?: string | null
          content?: string | null
          cover_image_url?: string | null
          created_at?: string
          id?: string
          image_url?: string | null
          is_featured?: boolean
          is_published?: boolean
          location?: string | null
          media_urls?: NonNullable<Json>
          position?: number
          slug: string
          status?: string
          summary?: string | null
          title: string
        }
        Update: {
          category?: string | null
          content?: string | null
          cover_image_url?: string | null
          created_at?: string
          id?: string
          image_url?: string | null
          is_featured?: boolean
          is_published?: boolean
          location?: string | null
          media_urls?: NonNullable<Json>
          position?: number
          slug?: string
          status?: string
          summary?: string | null
          title?: string
        }
        Relationships: []
      }
      team_agenda_items: {
        Row: {
          all_day: boolean
          assigned_to: string | null
          attendees: string[]
          created_at: string
          created_by: string
          description: string | null
          ends_at: string | null
          id: string
          item_type: string
          location: string | null
          meeting_url: string | null
          priority: string
          recurrence_rule: string | null
          reminder_minutes: number | null
          starts_at: string
          status: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          all_day?: boolean
          assigned_to?: string | null
          attendees?: string[]
          created_at?: string
          created_by?: string
          description?: string | null
          ends_at?: string | null
          id?: string
          item_type: string
          location?: string | null
          meeting_url?: string | null
          priority?: string
          recurrence_rule?: string | null
          reminder_minutes?: number | null
          starts_at: string
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          all_day?: boolean
          assigned_to?: string | null
          attendees?: string[]
          created_at?: string
          created_by?: string
          description?: string | null
          ends_at?: string | null
          id?: string
          item_type?: string
          location?: string | null
          meeting_url?: string | null
          priority?: string
          recurrence_rule?: string | null
          reminder_minutes?: number | null
          starts_at?: string
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      testimonials: {
        Row: {
          author_name: string
          author_role: string | null
          company: string | null
          created_at: string
          id: string
          is_published: boolean
          message: string
          rating: number | null
          status: string
        }
        ComputedFields: never
        Insert: {
          author_name: string
          author_role?: string | null
          company?: string | null
          created_at?: string
          id?: string
          is_published?: boolean
          message: string
          rating?: number | null
          status?: string
        }
        Update: {
          author_name?: string
          author_role?: string | null
          company?: string | null
          created_at?: string
          id?: string
          is_published?: boolean
          message?: string
          rating?: number | null
          status?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      workspace_comments: {
        Row: {
          author_email: string
          body: string
          created_at: string
          id: string
          item_id: string
          owner_email: string
          resolved_at: string | null
        }
        ComputedFields: never
        Insert: {
          author_email: string
          body: string
          created_at?: string
          id?: string
          item_id: string
          owner_email: string
          resolved_at?: string | null
        }
        Update: {
          author_email?: string
          body?: string
          created_at?: string
          id?: string
          item_id?: string
          owner_email?: string
          resolved_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "workspace_comments_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "workspace_items"
            referencedColumns: ["id"]
          },
        ]
      }
      workspace_items: {
        Row: {
          content: NonNullable<Json>
          created_at: string
          id: string
          item_type: string
          mime_type: string | null
          name: string
          owner_email: string
          parent_id: string | null
          size_bytes: number
          storage_path: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          content?: NonNullable<Json>
          created_at?: string
          id?: string
          item_type: string
          mime_type?: string | null
          name: string
          owner_email: string
          parent_id?: string | null
          size_bytes?: number
          storage_path?: string | null
          updated_at?: string
        }
        Update: {
          content?: NonNullable<Json>
          created_at?: string
          id?: string
          item_type?: string
          mime_type?: string | null
          name?: string
          owner_email?: string
          parent_id?: string | null
          size_bytes?: number
          storage_path?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "workspace_items_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "workspace_items"
            referencedColumns: ["id"]
          },
        ]
      }
      workspace_members: {
        Row: {
          created_at: string
          id: string
          invited_by: string
          item_id: string
          member_email: string
          owner_email: string
          permission: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          invited_by: string
          item_id: string
          member_email: string
          owner_email: string
          permission?: string
        }
        Update: {
          created_at?: string
          id?: string
          invited_by?: string
          item_id?: string
          member_email?: string
          owner_email?: string
          permission?: string
        }
        Relationships: [
          {
            foreignKeyName: "workspace_members_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "workspace_items"
            referencedColumns: ["id"]
          },
        ]
      }
      workspace_presence: {
        Row: {
          id: string
          is_editing: boolean
          item_id: string
          last_seen: string
          owner_email: string
          user_email: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          is_editing?: boolean
          item_id: string
          last_seen?: string
          owner_email: string
          user_email: string
        }
        Update: {
          id?: string
          is_editing?: boolean
          item_id?: string
          last_seen?: string
          owner_email?: string
          user_email?: string
        }
        Relationships: [
          {
            foreignKeyName: "workspace_presence_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "workspace_items"
            referencedColumns: ["id"]
          },
        ]
      }
      workspace_versions: {
        Row: {
          content: NonNullable<Json>
          created_at: string
          editor_email: string
          id: string
          item_id: string
          name: string
          owner_email: string
        }
        ComputedFields: never
        Insert: {
          content?: NonNullable<Json>
          created_at?: string
          editor_email: string
          id?: string
          item_id: string
          name: string
          owner_email: string
        }
        Update: {
          content?: NonNullable<Json>
          created_at?: string
          editor_email?: string
          id?: string
          item_id?: string
          name?: string
          owner_email?: string
        }
        Relationships: [
          {
            foreignKeyName: "workspace_versions_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "workspace_items"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      consume_mail_rate_limit: {
        Args: { p_key: string; p_limit: number; p_window_seconds: number }
        Returns: boolean
      }
      get_available_appointment_slots: {
        Args: { p_date: string }
        Returns: {
          ends_at: string
          starts_at: string
        }[]
      }
      workspace_save_if_current: {
        Args: {
          p_content: Json
          p_editor_email: string
          p_expected_updated_at: string
          p_item_id: string
          p_name: string
          p_owner_email: string
        }
        Returns: {
          content: NonNullable<Json>
          created_at: string
          id: string
          item_type: string
          mime_type: string | null
          name: string
          owner_email: string
          parent_id: string | null
          size_bytes: number
          storage_path: string | null
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "workspace_items"
          isOneToOne: true
          isSetofReturn: false
        }
      }
    }
    Enums: {
      app_role: "admin" | "super_admin"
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
    Enums: {
      app_role: ["admin", "super_admin"],
    },
  },
} as const
