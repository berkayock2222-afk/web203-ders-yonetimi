import { createBrowserClient } from "@supabase/ssr";
import type { Database } from "@/lib/database.types";
import { supabaseAnahtari, supabaseAdresi } from "./ortam";

/**
 * Tarayıcı tarafı Supabase istemcisi (ör. teslim dosyasını doğrudan Storage'a yüklemek için).
 * Oturum çerezlerini sunucu istemcisiyle paylaşır; istekler yine RLS'e tabidir.
 */
export function createClient() {
  return createBrowserClient<Database>(supabaseAdresi(), supabaseAnahtari());
}
