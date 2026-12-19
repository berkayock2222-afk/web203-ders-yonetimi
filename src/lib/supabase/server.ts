import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import type { Database } from "@/lib/database.types";
import { supabaseAnahtari, supabaseAdresi } from "./ortam";

/**
 * Sunucu bileşenleri, Server Action'lar ve Route Handler'lar için Supabase istemcisi.
 * Kullanıcının oturum çerezini taşır; bu yüzden bütün sorgular kullanıcının
 * kimliğiyle çalışır ve veritabanındaki RLS politikalarına tabidir.
 */
export async function createClient() {
  const cerezDeposu = await cookies();

  return createServerClient<Database>(supabaseAdresi(), supabaseAnahtari(), {
    cookies: {
      getAll() {
        return cerezDeposu.getAll();
      },
      setAll(cerezler) {
        try {
          cerezler.forEach(({ name, value, options }) =>
            cerezDeposu.set(name, value, options),
          );
        } catch {
          // Sunucu bileşeninden çağrıldığında çerez yazılamaz; oturum yenilemeyi proxy yapar.
        }
      },
    },
  });
}
