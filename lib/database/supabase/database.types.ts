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
      addresses: {
        Row: {
          area: string | null
          building_details: string | null
          city: string
          country: string
          created_at: string
          id: string
          is_default: boolean
          label: string | null
          latitude: number | null
          longitude: number | null
          phone: string
          recipient_name: string
          street_address: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          area?: string | null
          building_details?: string | null
          city: string
          country?: string
          created_at?: string
          id?: string
          is_default?: boolean
          label?: string | null
          latitude?: number | null
          longitude?: number | null
          phone: string
          recipient_name: string
          street_address: string
          updated_at?: string
          user_id: string
        }
        Update: {
          area?: string | null
          building_details?: string | null
          city?: string
          country?: string
          created_at?: string
          id?: string
          is_default?: boolean
          label?: string | null
          latitude?: number | null
          longitude?: number | null
          phone?: string
          recipient_name?: string
          street_address?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "addresses_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      brands: {
        Row: {
          created_at: string
          description: string | null
          description_ar: string | null
          id: string
          image_alt: string | null
          image_url: string | null
          is_active: boolean
          meta_description: string | null
          meta_title: string | null
          name: string
          name_ar: string | null
          slug: string
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          description_ar?: string | null
          id?: string
          image_alt?: string | null
          image_url?: string | null
          is_active?: boolean
          meta_description?: string | null
          meta_title?: string | null
          name: string
          name_ar?: string | null
          slug: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          description_ar?: string | null
          id?: string
          image_alt?: string | null
          image_url?: string | null
          is_active?: boolean
          meta_description?: string | null
          meta_title?: string | null
          name?: string
          name_ar?: string | null
          slug?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      cart_items: {
        Row: {
          cart_id: string
          created_at: string
          id: string
          product_id: string
          quantity: number
          updated_at: string
          variant_id: string | null
        }
        ComputedFields: never
        Insert: {
          cart_id: string
          created_at?: string
          id?: string
          product_id: string
          quantity: number
          updated_at?: string
          variant_id?: string | null
        }
        Update: {
          cart_id?: string
          created_at?: string
          id?: string
          product_id?: string
          quantity?: number
          updated_at?: string
          variant_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "cart_items_cart_id_fkey"
            columns: ["cart_id"]
            isOneToOne: false
            referencedRelation: "carts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cart_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cart_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products_effective_pricing"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cart_items_variant_id_fkey"
            columns: ["variant_id"]
            isOneToOne: false
            referencedRelation: "product_variants"
            referencedColumns: ["id"]
          },
        ]
      }
      carts: {
        Row: {
          created_at: string
          id: string
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      categories: {
        Row: {
          created_at: string | null
          description: string | null
          description_ar: string | null
          id: string
          image_alt: string | null
          image_url: string | null
          is_active: boolean | null
          name: string
          name_ar: string | null
          parent_id: string | null
          slug: string
          sort_order: number | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          description?: string | null
          description_ar?: string | null
          id?: string
          image_alt?: string | null
          image_url?: string | null
          is_active?: boolean | null
          name: string
          name_ar?: string | null
          parent_id?: string | null
          slug: string
          sort_order?: number | null
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          description?: string | null
          description_ar?: string | null
          id?: string
          image_alt?: string | null
          image_url?: string | null
          is_active?: boolean | null
          name?: string
          name_ar?: string | null
          parent_id?: string | null
          slug?: string
          sort_order?: number | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "categories_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
        ]
      }
      exchange_rates: {
        Row: {
          city: string
          currency_code: string
          fetched_at: string
          id: string
          raw_buy: number
          raw_sell: number
          source_updated_at: string | null
          store_rate: number | null
          unit: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          city?: string
          currency_code: string
          fetched_at?: string
          id?: string
          raw_buy: number
          raw_sell: number
          source_updated_at?: string | null
          store_rate?: never
          unit?: string
          updated_at?: string
        }
        Update: {
          city?: string
          currency_code?: string
          fetched_at?: string
          id?: string
          raw_buy?: number
          raw_sell?: number
          source_updated_at?: string | null
          store_rate?: never
          unit?: string
          updated_at?: string
        }
        Relationships: []
      }
      newsletter_subscribers: {
        Row: {
          created_at: string
          email: string
          id: string
          status: string | null
          unsubscribe_reason: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
          status?: string | null
          unsubscribe_reason?: string | null
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          status?: string | null
          unsubscribe_reason?: string | null
        }
        Relationships: []
      }
      notifications: {
        Row: {
          body_key: string | null
          created_at: string
          id: string
          is_read: boolean
          link: string | null
          metadata: NonNullable<Json>
          title_key: string
          type: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body_key?: string | null
          created_at?: string
          id?: string
          is_read?: boolean
          link?: string | null
          metadata?: NonNullable<Json>
          title_key: string
          type: string
          user_id: string
        }
        Update: {
          body_key?: string | null
          created_at?: string
          id?: string
          is_read?: boolean
          link?: string | null
          metadata?: NonNullable<Json>
          title_key?: string
          type?: string
          user_id?: string
        }
        Relationships: []
      }
      order_items: {
        Row: {
          created_at: string
          exchange_rate_used: number | null
          id: string
          image_url: string | null
          line_profit: number | null
          line_total: number
          order_id: string
          product_id: string | null
          product_name: string
          quantity: number
          sku: string | null
          source_currency: string
          source_unit_price: number | null
          unit_cost: number
          unit_price: number
          variant_id: string | null
          variant_name: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          exchange_rate_used?: number | null
          id?: string
          image_url?: string | null
          line_profit?: never
          line_total: number
          order_id: string
          product_id?: string | null
          product_name: string
          quantity: number
          sku?: string | null
          source_currency?: string
          source_unit_price?: number | null
          unit_cost?: number
          unit_price: number
          variant_id?: string | null
          variant_name?: string | null
        }
        Update: {
          created_at?: string
          exchange_rate_used?: number | null
          id?: string
          image_url?: string | null
          line_profit?: never
          line_total?: number
          order_id?: string
          product_id?: string | null
          product_name?: string
          quantity?: number
          sku?: string | null
          source_currency?: string
          source_unit_price?: number | null
          unit_cost?: number
          unit_price?: number
          variant_id?: string | null
          variant_name?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "order_items_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products_effective_pricing"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_items_variant_id_fkey"
            columns: ["variant_id"]
            isOneToOne: false
            referencedRelation: "product_variants"
            referencedColumns: ["id"]
          },
        ]
      }
      orders: {
        Row: {
          address_id: string | null
          area: string | null
          building_details: string | null
          city: string
          country: string
          created_at: string
          customer_name: string
          customer_phone: string
          delivery_fee: number
          delivery_notes: string | null
          discount_amount: number
          exchange_rate_used: number | null
          id: string
          latitude: number | null
          longitude: number | null
          order_number: string
          payment_method: string
          payment_receipt_url: string | null
          payment_reference: string | null
          payment_status: string
          status: string
          stock_restored_at: string | null
          street_address: string
          subtotal_amount: number
          total_amount: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          address_id?: string | null
          area?: string | null
          building_details?: string | null
          city: string
          country?: string
          created_at?: string
          customer_name: string
          customer_phone: string
          delivery_fee?: number
          delivery_notes?: string | null
          discount_amount?: number
          exchange_rate_used?: number | null
          id?: string
          latitude?: number | null
          longitude?: number | null
          order_number: string
          payment_method?: string
          payment_receipt_url?: string | null
          payment_reference?: string | null
          payment_status?: string
          status?: string
          stock_restored_at?: string | null
          street_address: string
          subtotal_amount?: number
          total_amount: number
          updated_at?: string
          user_id?: string
        }
        Update: {
          address_id?: string | null
          area?: string | null
          building_details?: string | null
          city?: string
          country?: string
          created_at?: string
          customer_name?: string
          customer_phone?: string
          delivery_fee?: number
          delivery_notes?: string | null
          discount_amount?: number
          exchange_rate_used?: number | null
          id?: string
          latitude?: number | null
          longitude?: number | null
          order_number?: string
          payment_method?: string
          payment_receipt_url?: string | null
          payment_reference?: string | null
          payment_status?: string
          status?: string
          stock_restored_at?: string | null
          street_address?: string
          subtotal_amount?: number
          total_amount?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "orders_address_id_fkey"
            columns: ["address_id"]
            isOneToOne: false
            referencedRelation: "addresses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      password_reset_tokens: {
        Row: {
          attempts: number
          created_at: string
          email: string | null
          expires_at: string
          id: string
          last_attempt_at: string | null
          locked_until: string | null
          otp_code: string | null
          otp_hash: string | null
          token: string
          used_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          created_at?: string
          email?: string | null
          expires_at: string
          id?: string
          last_attempt_at?: string | null
          locked_until?: string | null
          otp_code?: string | null
          otp_hash?: string | null
          token: string
          used_at?: string | null
          user_id: string
        }
        Update: {
          attempts?: number
          created_at?: string
          email?: string | null
          expires_at?: string
          id?: string
          last_attempt_at?: string | null
          locked_until?: string | null
          otp_code?: string | null
          otp_hash?: string | null
          token?: string
          used_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      pos_credit_ledger: {
        Row: {
          amount: number
          created_at: string
          created_by: string
          direction: string
          entry_type: string
          id: string
          payment_method: string | null
          profile_id: string
          reference_note: string | null
          return_id: string | null
          sale_id: string | null
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          created_by: string
          direction: string
          entry_type: string
          id?: string
          payment_method?: string | null
          profile_id: string
          reference_note?: string | null
          return_id?: string | null
          sale_id?: string | null
        }
        Update: {
          amount?: number
          created_at?: string
          created_by?: string
          direction?: string
          entry_type?: string
          id?: string
          payment_method?: string | null
          profile_id?: string
          reference_note?: string | null
          return_id?: string | null
          sale_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "pos_credit_ledger_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pos_credit_ledger_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pos_credit_ledger_return_id_fkey"
            columns: ["return_id"]
            isOneToOne: false
            referencedRelation: "pos_sale_returns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pos_credit_ledger_sale_id_fkey"
            columns: ["sale_id"]
            isOneToOne: false
            referencedRelation: "pos_sales"
            referencedColumns: ["id"]
          },
        ]
      }
      pos_customer_credit_profiles: {
        Row: {
          created_at: string
          credit_limit: number
          is_credit_blocked: boolean
          notes: string | null
          profile_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          credit_limit?: number
          is_credit_blocked?: boolean
          notes?: string | null
          profile_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          credit_limit?: number
          is_credit_blocked?: boolean
          notes?: string | null
          profile_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "pos_customer_credit_profiles_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      pos_sale_items: {
        Row: {
          barcode: string | null
          created_at: string
          exchange_rate_used: number | null
          id: string
          line_profit: number | null
          line_total: number
          product_id: string | null
          product_name: string
          quantity: number
          returned_quantity: number
          sale_id: string
          sku: string | null
          source_currency: string
          source_unit_price: number | null
          unit_cost: number
          unit_price: number
          variant_id: string | null
          variant_name: string | null
          was_inactive_at_sale: boolean
        }
        ComputedFields: never
        Insert: {
          barcode?: string | null
          created_at?: string
          exchange_rate_used?: number | null
          id?: string
          line_profit?: never
          line_total: number
          product_id?: string | null
          product_name: string
          quantity: number
          returned_quantity?: number
          sale_id: string
          sku?: string | null
          source_currency?: string
          source_unit_price?: number | null
          unit_cost?: number
          unit_price: number
          variant_id?: string | null
          variant_name?: string | null
          was_inactive_at_sale?: boolean
        }
        Update: {
          barcode?: string | null
          created_at?: string
          exchange_rate_used?: number | null
          id?: string
          line_profit?: never
          line_total?: number
          product_id?: string | null
          product_name?: string
          quantity?: number
          returned_quantity?: number
          sale_id?: string
          sku?: string | null
          source_currency?: string
          source_unit_price?: number | null
          unit_cost?: number
          unit_price?: number
          variant_id?: string | null
          variant_name?: string | null
          was_inactive_at_sale?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "pos_sale_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pos_sale_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products_effective_pricing"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pos_sale_items_sale_id_fkey"
            columns: ["sale_id"]
            isOneToOne: false
            referencedRelation: "pos_sales"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pos_sale_items_variant_id_fkey"
            columns: ["variant_id"]
            isOneToOne: false
            referencedRelation: "product_variants"
            referencedColumns: ["id"]
          },
        ]
      }
      pos_sale_return_items: {
        Row: {
          created_at: string
          id: string
          line_refund: number
          quantity: number
          return_id: string
          sale_item_id: string
          unit_price: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          line_refund: number
          quantity: number
          return_id: string
          sale_item_id: string
          unit_price: number
        }
        Update: {
          created_at?: string
          id?: string
          line_refund?: number
          quantity?: number
          return_id?: string
          sale_item_id?: string
          unit_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "pos_sale_return_items_return_id_fkey"
            columns: ["return_id"]
            isOneToOne: false
            referencedRelation: "pos_sale_returns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pos_sale_return_items_sale_item_id_fkey"
            columns: ["sale_item_id"]
            isOneToOne: false
            referencedRelation: "pos_sale_items"
            referencedColumns: ["id"]
          },
        ]
      }
      pos_sale_returns: {
        Row: {
          cash_refund_amount: number
          created_at: string
          credit_reduction_amount: number
          customer_profile_id: string | null
          id: string
          processed_by: string
          reason: string | null
          refund_amount: number
          return_number: string
          sale_id: string
        }
        ComputedFields: never
        Insert: {
          cash_refund_amount?: number
          created_at?: string
          credit_reduction_amount?: number
          customer_profile_id?: string | null
          id?: string
          processed_by: string
          reason?: string | null
          refund_amount?: number
          return_number: string
          sale_id: string
        }
        Update: {
          cash_refund_amount?: number
          created_at?: string
          credit_reduction_amount?: number
          customer_profile_id?: string | null
          id?: string
          processed_by?: string
          reason?: string | null
          refund_amount?: number
          return_number?: string
          sale_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "pos_sale_returns_customer_profile_id_fkey"
            columns: ["customer_profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pos_sale_returns_processed_by_fkey"
            columns: ["processed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pos_sale_returns_sale_id_fkey"
            columns: ["sale_id"]
            isOneToOne: false
            referencedRelation: "pos_sales"
            referencedColumns: ["id"]
          },
        ]
      }
      pos_sales: {
        Row: {
          cashier_user_id: string
          created_at: string
          credit_amount: number
          customer_profile_id: string | null
          discount_amount: number
          exchange_rate_used: number | null
          has_draft_items: boolean
          id: string
          notes: string | null
          paid_amount: number
          payment_method: string
          refunded_amount: number
          sale_number: string
          status: string
          subtotal_amount: number
          total_amount: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cashier_user_id: string
          created_at?: string
          credit_amount?: number
          customer_profile_id?: string | null
          discount_amount?: number
          exchange_rate_used?: number | null
          has_draft_items?: boolean
          id?: string
          notes?: string | null
          paid_amount?: number
          payment_method: string
          refunded_amount?: number
          sale_number: string
          status?: string
          subtotal_amount?: number
          total_amount?: number
          updated_at?: string
        }
        Update: {
          cashier_user_id?: string
          created_at?: string
          credit_amount?: number
          customer_profile_id?: string | null
          discount_amount?: number
          exchange_rate_used?: number | null
          has_draft_items?: boolean
          id?: string
          notes?: string | null
          paid_amount?: number
          payment_method?: string
          refunded_amount?: number
          sale_number?: string
          status?: string
          subtotal_amount?: number
          total_amount?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "pos_sales_cashier_user_id_fkey"
            columns: ["cashier_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pos_sales_customer_profile_id_fkey"
            columns: ["customer_profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      pos_shift_closes: {
        Row: {
          cash_difference: number
          closed_at: string
          closed_by_user_id: string
          counted_cash_amount: number
          expected_cash_amount: number
          id: string
          notes: string | null
          opening_cash_amount: number
          shift_date: string
          summary_snapshot: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          cash_difference?: number
          closed_at?: string
          closed_by_user_id: string
          counted_cash_amount?: number
          expected_cash_amount?: number
          id?: string
          notes?: string | null
          opening_cash_amount?: number
          shift_date: string
          summary_snapshot?: NonNullable<Json>
        }
        Update: {
          cash_difference?: number
          closed_at?: string
          closed_by_user_id?: string
          counted_cash_amount?: number
          expected_cash_amount?: number
          id?: string
          notes?: string | null
          opening_cash_amount?: number
          shift_date?: string
          summary_snapshot?: NonNullable<Json>
        }
        Relationships: []
      }
      product_reviews: {
        Row: {
          content: string
          created_at: string
          id: string
          is_approved: boolean
          product_id: string
          rating: number
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string
          id?: string
          is_approved?: boolean
          product_id: string
          rating: number
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          is_approved?: boolean
          product_id?: string
          rating?: number
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_product_reviews_user"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_reviews_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_reviews_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products_effective_pricing"
            referencedColumns: ["id"]
          },
        ]
      }
      product_variants: {
        Row: {
          attributes: Json | null
          barcode: string | null
          compare_at_price: number | null
          expiration_date: string | null
          id: string
          image_url: string | null
          is_active: boolean
          low_stock_threshold: number
          name: string | null
          pack_cost: number | null
          price: number
          pricing_currency: string
          product_id: string
          sku: string | null
          sort_order: number
          stock_quantity: number
          track_inventory: boolean
          unit_cost: number | null
          units_per_pack: number
        }
        ComputedFields: never
        Insert: {
          attributes?: Json | null
          barcode?: string | null
          compare_at_price?: number | null
          expiration_date?: string | null
          id?: string
          image_url?: string | null
          is_active?: boolean
          low_stock_threshold?: number
          name?: string | null
          pack_cost?: number | null
          price: number
          pricing_currency?: string
          product_id: string
          sku?: string | null
          sort_order?: number
          stock_quantity?: number
          track_inventory?: boolean
          unit_cost?: never
          units_per_pack?: number
        }
        Update: {
          attributes?: Json | null
          barcode?: string | null
          compare_at_price?: number | null
          expiration_date?: string | null
          id?: string
          image_url?: string | null
          is_active?: boolean
          low_stock_threshold?: number
          name?: string | null
          pack_cost?: number | null
          price?: number
          pricing_currency?: string
          product_id?: string
          sku?: string | null
          sort_order?: number
          stock_quantity?: number
          track_inventory?: boolean
          unit_cost?: never
          units_per_pack?: number
        }
        Relationships: [
          {
            foreignKeyName: "product_variants_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_variants_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products_effective_pricing"
            referencedColumns: ["id"]
          },
        ]
      }
      products: {
        Row: {
          barcode: string | null
          brand_id: string | null
          category_id: string | null
          compare_at_price: number | null
          created_at: string
          default_image_url: string
          description: string | null
          expiration_date: string | null
          id: string
          is_active: boolean
          is_featured: boolean
          low_stock_threshold: number
          meta_description: string | null
          meta_title: string | null
          name: string
          pack_cost: number | null
          price: number
          pricing_currency: string
          sku: string | null
          slug: string
          stock_quantity: number
          track_inventory: boolean
          unit_cost: number | null
          units_per_pack: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          barcode?: string | null
          brand_id?: string | null
          category_id?: string | null
          compare_at_price?: number | null
          created_at?: string
          default_image_url: string
          description?: string | null
          expiration_date?: string | null
          id?: string
          is_active?: boolean
          is_featured?: boolean
          low_stock_threshold?: number
          meta_description?: string | null
          meta_title?: string | null
          name: string
          pack_cost?: number | null
          price?: number
          pricing_currency?: string
          sku?: string | null
          slug: string
          stock_quantity?: number
          track_inventory?: boolean
          unit_cost?: never
          units_per_pack?: number
          updated_at?: string
        }
        Update: {
          barcode?: string | null
          brand_id?: string | null
          category_id?: string | null
          compare_at_price?: number | null
          created_at?: string
          default_image_url?: string
          description?: string | null
          expiration_date?: string | null
          id?: string
          is_active?: boolean
          is_featured?: boolean
          low_stock_threshold?: number
          meta_description?: string | null
          meta_title?: string | null
          name?: string
          pack_cost?: number | null
          price?: number
          pricing_currency?: string
          sku?: string | null
          slug?: string
          stock_quantity?: number
          track_inventory?: boolean
          unit_cost?: never
          units_per_pack?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "products_brand_id_fkey"
            columns: ["brand_id"]
            isOneToOne: false
            referencedRelation: "brands"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "products_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar: string | null
          ban_reason: string | null
          banned_at: string | null
          created_at: string
          email: string | null
          email_verified: boolean | null
          first_name: string | null
          gender: string | null
          id: string
          last_name: string | null
          phone: string | null
          phone_verified: boolean | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          avatar?: string | null
          ban_reason?: string | null
          banned_at?: string | null
          created_at?: string
          email?: string | null
          email_verified?: boolean | null
          first_name?: string | null
          gender?: string | null
          id: string
          last_name?: string | null
          phone?: string | null
          phone_verified?: boolean | null
          status?: string
          updated_at?: string
        }
        Update: {
          avatar?: string | null
          ban_reason?: string | null
          banned_at?: string | null
          created_at?: string
          email?: string | null
          email_verified?: boolean | null
          first_name?: string | null
          gender?: string | null
          id?: string
          last_name?: string | null
          phone?: string | null
          phone_verified?: boolean | null
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      promo_banners: {
        Row: {
          badge_text: string | null
          badge_text_ar: string | null
          created_at: string
          cta_href: string | null
          cta_label: string | null
          cta_label_ar: string | null
          ends_at: string | null
          id: string
          image_alt: string | null
          image_url: string | null
          is_active: boolean
          priority: number
          starts_at: string | null
          subtitle: string | null
          subtitle_ar: string | null
          title: string
          title_ar: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          badge_text?: string | null
          badge_text_ar?: string | null
          created_at?: string
          cta_href?: string | null
          cta_label?: string | null
          cta_label_ar?: string | null
          ends_at?: string | null
          id?: string
          image_alt?: string | null
          image_url?: string | null
          is_active?: boolean
          priority?: number
          starts_at?: string | null
          subtitle?: string | null
          subtitle_ar?: string | null
          title: string
          title_ar?: string | null
          updated_at?: string
        }
        Update: {
          badge_text?: string | null
          badge_text_ar?: string | null
          created_at?: string
          cta_href?: string | null
          cta_label?: string | null
          cta_label_ar?: string | null
          ends_at?: string | null
          id?: string
          image_alt?: string | null
          image_url?: string | null
          is_active?: boolean
          priority?: number
          starts_at?: string | null
          subtitle?: string | null
          subtitle_ar?: string | null
          title?: string
          title_ar?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      roles: {
        Row: {
          created_at: string
          description: string | null
          id: string
          name: string
          permissions: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          name: string
          permissions?: NonNullable<Json>
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          name?: string
          permissions?: NonNullable<Json>
        }
        Relationships: []
      }
      support_messages: {
        Row: {
          body: string
          created_at: string
          id: string
          is_staff: boolean
          sender_id: string
          ticket_id: string
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          id?: string
          is_staff?: boolean
          sender_id: string
          ticket_id: string
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          is_staff?: boolean
          sender_id?: string
          ticket_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "support_messages_ticket_id_fkey"
            columns: ["ticket_id"]
            isOneToOne: false
            referencedRelation: "support_tickets"
            referencedColumns: ["id"]
          },
        ]
      }
      support_tickets: {
        Row: {
          created_at: string
          id: string
          last_message_at: string
          order_id: string | null
          status: string
          subject: string
          ticket_number: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          last_message_at?: string
          order_id?: string | null
          status?: string
          subject: string
          ticket_number?: never
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          last_message_at?: string
          order_id?: string | null
          status?: string
          subject?: string
          ticket_number?: never
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "support_tickets_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          created_at: string
          id: string | null
          role_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string | null
          role_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string | null
          role_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_roles_role_id_fkey"
            columns: ["role_id"]
            isOneToOne: false
            referencedRelation: "roles"
            referencedColumns: ["id"]
          },
        ]
      }
      wishlists: {
        Row: {
          created_at: string
          id: string
          product_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          product_id: string
          user_id?: string
        }
        Update: {
          created_at?: string
          id?: string
          product_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "wishlists_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "wishlists_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products_effective_pricing"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      products_effective_pricing: {
        Row: {
          applied_store_rate: number | null
          base_price: number | null
          effective_pack_cost: number | null
          effective_price: number | null
          id: string | null
          pricing_currency: string | null
        }
        ComputedFields: never
        Relationships: []
      }
    }
    Functions: {
      add_to_user_cart: {
        Args: {
          p_max_stock: number
          p_product_id: string
          p_quantity: number
          p_variant_id?: string
        }
        Returns: string
      }
      apply_table_rls: {
        Args: {
          p_has_user_id?: boolean
          p_is_public: boolean
          p_owner_column?: string
          p_perm_base: string
          p_table: string
        }
        Returns: undefined
      }
      audit_public_functions: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      cancel_order_and_restore_stock: {
        Args: { p_order_id: string }
        Returns: {
          order_row: Database["public"]["Tables"]["orders"]["Row"]
          stock_restored_now: boolean
        }[]
      }
      check_user_permission: {
        Args: { p_permission: string }
        Returns: boolean
      }
      check_user_role: { Args: { p_role_name: string }; Returns: boolean }
      close_support_ticket: {
        Args: { p_ticket_id: string }
        Returns: {
          created_at: string
          id: string
          last_message_at: string
          order_id: string | null
          status: string
          subject: string
          ticket_number: number
          updated_at: string
          user_id: string
        }
        SetofOptions: {
          from: "*"
          to: "support_tickets"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      create_order_from_cart_atomic: {
        Args: {
          p_address_id?: string
          p_area?: string
          p_building_details?: string
          p_city?: string
          p_country?: string
          p_customer_name?: string
          p_customer_phone?: string
          p_delivery_fee?: number
          p_delivery_notes?: string
          p_discount_amount?: number
          p_latitude?: number
          p_longitude?: number
          p_payment_method?: string
          p_payment_receipt_url?: string
          p_payment_reference?: string
          p_street_address?: string
        }
        Returns: string
      }
      create_support_ticket: {
        Args: { p_body: string; p_order_id?: string; p_subject: string }
        Returns: {
          created_at: string
          id: string
          last_message_at: string
          order_id: string | null
          status: string
          subject: string
          ticket_number: number
          updated_at: string
          user_id: string
        }
        SetofOptions: {
          from: "*"
          to: "support_tickets"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      get_admin_users_list: {
        Args: { p_search?: string; p_status?: string }
        Returns: {
          avatar: string
          ban_reason: string
          banned_at: string
          created_at: string
          email: string
          first_name: string
          id: string
          last_name: string
          phone: string
          roles: string[]
          status: string
        }[]
      }
      get_current_user: { Args: Record<PropertyKey, never>; Returns: Json }
      get_marketna_ai_low_stock: {
        Args: { p_limit?: number }
        Returns: {
          is_variant: boolean
          low_stock_threshold: number
          product_id: string
          product_name: string
          sku: string
          stock_quantity: number
        }[]
      }
      get_marketna_ai_sales_summary: {
        Args: { p_from: string; p_to: string }
        Returns: {
          order_count: number
          total_sales: number
        }[]
      }
      has_permission: {
        Args: { required_permission: string }
        Returns: boolean
      }
      inspect_brands_json: { Args: Record<PropertyKey, never>; Returns: Json }
      is_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      pos_create_partial_return: {
        Args: {
          p_items: Json
          p_processed_by: string
          p_reason: string
          p_return_number: string
          p_sale_id: string
        }
        Returns: {
          cash_refund_amount: number
          credit_reduction_amount: number
          refund_amount: number
          return_id: string
        }[]
      }
      pos_create_sale: {
        Args: {
          p_cashier_user_id: string
          p_customer_profile_id?: string
          p_discount_amount?: number
          p_exchange_rate_used?: number
          p_items?: Json
          p_notes?: string
          p_paid_amount?: number
          p_payment_method?: string
          p_sale_number: string
        }
        Returns: {
          credit_amount: number
          sale_id: string
          sale_number: string
          status: string
          total_amount: number
        }[]
      }
      pos_get_customer_balance: {
        Args: { p_profile_id: string }
        Returns: number
      }
      pos_record_credit_payment: {
        Args: {
          p_amount: number
          p_created_by?: string
          p_payment_method: string
          p_profile_id: string
          p_reference_note?: string
        }
        Returns: {
          ledger_id: string
          remaining_balance: number
        }[]
      }
      pos_record_sale_overpayment_credit: {
        Args: {
          p_created_by?: string
          p_overpayment_amount: number
          p_payment_method?: string
          p_profile_id: string
          p_reference_note?: string
          p_sale_id: string
        }
        Returns: {
          ledger_id: string
          remaining_balance: number
        }[]
      }
      read_roles_and_permissions: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      read_roles_and_permissions_by_id: {
        Args: { p_user_id: string }
        Returns: Json
      }
      reply_support_ticket: {
        Args: { p_body: string; p_ticket_id: string }
        Returns: {
          body: string
          created_at: string
          id: string
          is_staff: boolean
          sender_id: string
          ticket_id: string
        }
        SetofOptions: {
          from: "*"
          to: "support_messages"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      resolve_import_price_syp: {
        Args: {
          p_fallback_price: number
          p_import_price_usd: number
          p_is_imported: boolean
          p_store_rate: number
        }
        Returns: number
      }
      restore_marketna_backup: {
        Args: { p_bundle: Json; p_mode?: string }
        Returns: Json
      }
      seed_50_non_featured_products_ar: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      seed_admin_role: { Args: Record<PropertyKey, never>; Returns: undefined }
      seed_supermarket_categories: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      sync_cart_indexes: {
        Args: Record<PropertyKey, never>
        Returns: {
          action: string
          index_name: string
          table_name: string
        }[]
      }
      upsert_exchange_rate: {
        Args: {
          p_buy_rate: number
          p_city: string
          p_currency: string
          p_sell_rate: number
          p_source_updated_at?: string
          p_store_rate?: number
        }
        Returns: undefined
      }
      verify_and_use_reset_token: { Args: { p_token: string }; Returns: string }
    }
    Enums: {
      flash_sale_discount_type:
        | "percentage"
        | "fixed_amount"
        | "fixed_price"
        | "none"
      report_status: "pending" | "under_review" | "resolved" | "dismissed"
      report_target_type: "product" | "review" | "technical_issue" | "general"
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
      flash_sale_discount_type: [
        "percentage",
        "fixed_amount",
        "fixed_price",
        "none",
      ],
      report_status: ["pending", "under_review", "resolved", "dismissed"],
      report_target_type: ["product", "review", "technical_issue", "general"],
    },
  },
} as const
