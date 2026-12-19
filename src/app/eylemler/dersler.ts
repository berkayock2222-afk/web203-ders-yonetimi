"use server";

import { revalidatePath } from "next/cache";
import { oturumuGetir } from "@/lib/oturum";
import { basari, hata, hataMesaji, metinAl, type FormDurumu } from "@/lib/yardimcilar";

/**
 * Ders açma. Öğretmen yalnızca kendi adına ders açabilir; yönetici dersi
 * seçtiği öğretmene atar. Kurallar veritabanında (RLS + tetikleyici) da uygulanır.
 */
export async function dersAc(_onceki: FormDurumu, formData: FormData): Promise<FormDurumu> {
  const { supabase, kullaniciId, profil } = await oturumuGetir();

  const kod = metinAl(formData, "kod");
  const ad = metinAl(formData, "ad");
  const aciklama = metinAl(formData, "aciklama");
  const ogretmenId =
    profil.rol === "yonetici" ? metinAl(formData, "ogretmen_id") : kullaniciId;

  if (!kod || !ad) return hata("Ders kodu ve ders adı zorunludur.");
  if (!ogretmenId) return hata("Derse bir öğretmen atanmalıdır.");

  const { error } = await supabase
    .from("dersler")
    .insert({ kod, ad, aciklama, ogretmen_id: ogretmenId });
  if (error) return hata(hataMesaji(error));

  revalidatePath("/", "layout");
  return basari(`${kod} – ${ad} dersi açıldı.`);
}

/** Ders bilgilerini günceller (öğretmen: kendi dersi; yönetici: her ders). */
export async function dersGuncelle(_onceki: FormDurumu, formData: FormData): Promise<FormDurumu> {
  const { supabase } = await oturumuGetir();

  const id = metinAl(formData, "id");
  const kod = metinAl(formData, "kod");
  const ad = metinAl(formData, "ad");
  const aciklama = metinAl(formData, "aciklama");
  if (!id || !kod || !ad) return hata("Ders kodu ve ders adı zorunludur.");

  const { data, error } = await supabase
    .from("dersler")
    .update({ kod, ad, aciklama })
    .eq("id", id)
    .select("id");
  if (error) return hata(hataMesaji(error));
  if (!data?.length) return hata("Bu dersi güncelleme yetkiniz yok.");

  revalidatePath("/", "layout");
  return basari("Ders bilgileri güncellendi.");
}

/** Dersin öğretmenini değiştirir — yalnızca yönetici. */
export async function ogretmenAta(_onceki: FormDurumu, formData: FormData): Promise<FormDurumu> {
  const { supabase } = await oturumuGetir();

  const id = metinAl(formData, "id");
  const ogretmenId = metinAl(formData, "ogretmen_id");
  if (!id || !ogretmenId) return hata("Bir öğretmen seçin.");

  const { data, error } = await supabase
    .from("dersler")
    .update({ ogretmen_id: ogretmenId })
    .eq("id", id)
    .select("id");
  if (error) return hata(hataMesaji(error));
  if (!data?.length) return hata("Dersin öğretmenini yalnızca yönetici değiştirebilir.");

  revalidatePath("/", "layout");
  return basari("Dersin öğretmeni güncellendi.");
}
