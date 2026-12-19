import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Tablo } from "@/lib/database.types";

export type Profil = Tablo<"kullanicilar">;

/**
 * Oturumdaki kullanıcıyı ve kullanicilar tablosundaki profilini döndürür.
 * Oturum yoksa giriş sayfasına yönlendirir. Aynı istek içinde tekrar
 * çağrıldığında sonuç önbellekten gelir.
 */
export const oturumuGetir = cache(async () => {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  const claims = data?.claims;

  if (error || !claims?.sub) {
    redirect("/giris");
  }

  const { data: profil } = await supabase
    .from("kullanicilar")
    .select("*")
    .eq("id", claims.sub)
    .single();

  if (!profil) {
    // Auth hesabı var ama profil yok (ör. silinmiş): güvenli tarafta kal.
    redirect("/giris?hata=profil");
  }

  return {
    supabase,
    kullaniciId: claims.sub,
    eposta: typeof claims.email === "string" ? claims.email : "",
    profil,
  };
});

/** Yalnızca belirtilen rollerin erişebileceği sayfalar için. */
export async function rolGerekli(...roller: Profil["rol"][]) {
  const oturum = await oturumuGetir();
  if (!roller.includes(oturum.profil.rol)) {
    redirect("/panel?hata=yetki");
  }
  return oturum;
}
