// Supabase tarafından üretilen veritabanı tipleri (supabase gen types ile eşdeğer).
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
    PostgrestVersion: "17.2"
  }
  public: {
    Tables: {
      dersler: {
        Row: {
          aciklama: string | null
          ad: string
          id: string
          kod: string
          ogretmen_id: string
          olusturulma: string
        }
        ComputedFields: never
        Insert: {
          aciklama?: string | null
          ad: string
          id?: string
          kod: string
          ogretmen_id: string
          olusturulma?: string
        }
        Update: {
          aciklama?: string | null
          ad?: string
          id?: string
          kod?: string
          ogretmen_id?: string
          olusturulma?: string
        }
        Relationships: [
          {
            foreignKeyName: "dersler_ogretmen_id_fkey"
            columns: ["ogretmen_id"]
            isOneToOne: false
            referencedRelation: "kullanicilar"
            referencedColumns: ["id"]
          },
        ]
      }
      kayitlar: {
        Row: {
          ders_id: string
          id: string
          kayit_tarihi: string
          ogrenci_id: string
        }
        ComputedFields: never
        Insert: {
          ders_id: string
          id?: string
          kayit_tarihi?: string
          ogrenci_id: string
        }
        Update: {
          ders_id?: string
          id?: string
          kayit_tarihi?: string
          ogrenci_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "kayitlar_ders_id_fkey"
            columns: ["ders_id"]
            isOneToOne: false
            referencedRelation: "dersler"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "kayitlar_ogrenci_id_fkey"
            columns: ["ogrenci_id"]
            isOneToOne: false
            referencedRelation: "kullanicilar"
            referencedColumns: ["id"]
          },
        ]
      }
      kullanicilar: {
        Row: {
          ad: string
          id: string
          olusturulma: string
          rol: Database["public"]["Enums"]["kullanici_rolu"]
          soyad: string
        }
        ComputedFields: never
        Insert: {
          ad: string
          id: string
          olusturulma?: string
          rol?: Database["public"]["Enums"]["kullanici_rolu"]
          soyad: string
        }
        Update: {
          ad?: string
          id?: string
          olusturulma?: string
          rol?: Database["public"]["Enums"]["kullanici_rolu"]
          soyad?: string
        }
        Relationships: []
      }
      odevler: {
        Row: {
          aciklama: string | null
          baslik: string
          ders_id: string
          id: string
          olusturulma: string
          son_teslim: string
        }
        ComputedFields: never
        Insert: {
          aciklama?: string | null
          baslik: string
          ders_id: string
          id?: string
          olusturulma?: string
          son_teslim: string
        }
        Update: {
          aciklama?: string | null
          baslik?: string
          ders_id?: string
          id?: string
          olusturulma?: string
          son_teslim?: string
        }
        Relationships: [
          {
            foreignKeyName: "odevler_ders_id_fkey"
            columns: ["ders_id"]
            isOneToOne: false
            referencedRelation: "dersler"
            referencedColumns: ["id"]
          },
        ]
      }
      teslimler: {
        Row: {
          baglanti: string | null
          dosya_yolu: string | null
          id: string
          metin: string | null
          odev_id: string
          ogrenci_id: string
          puan: number | null
          puanlanma_tarihi: string | null
          teslim_tarihi: string
        }
        ComputedFields: never
        Insert: {
          baglanti?: string | null
          dosya_yolu?: string | null
          id?: string
          metin?: string | null
          odev_id: string
          ogrenci_id?: string
          puan?: number | null
          puanlanma_tarihi?: string | null
          teslim_tarihi?: string
        }
        Update: {
          baglanti?: string | null
          dosya_yolu?: string | null
          id?: string
          metin?: string | null
          odev_id?: string
          ogrenci_id?: string
          puan?: number | null
          puanlanma_tarihi?: string | null
          teslim_tarihi?: string
        }
        Relationships: [
          {
            foreignKeyName: "teslimler_odev_id_fkey"
            columns: ["odev_id"]
            isOneToOne: false
            referencedRelation: "odevler"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "teslimler_ogrenci_id_fkey"
            columns: ["ogrenci_id"]
            isOneToOne: false
            referencedRelation: "kullanicilar"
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
      kullanici_rolu: "ogrenci" | "ogretmen" | "yonetici"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

export type Rol = Database["public"]["Enums"]["kullanici_rolu"]
export type Tablo<T extends keyof Database["public"]["Tables"]> =
  Database["public"]["Tables"][T]["Row"]
