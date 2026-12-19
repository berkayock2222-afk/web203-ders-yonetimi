"use server";

import { revalidatePath } from "next/cache";
import { oturumuGetir } from "@/lib/oturum";
import { basari, hata, hataMesaji, metinAl, type FormDurumu } from "@/lib/yardimcilar";

/** Öğrencinin kendisini bir derse kaydetmesi. */
export async function derseKaydol(_onceki: FormDurumu, formData: FormData): Promise<FormDurumu> {
  const { supabase, kullaniciId } = await oturumuGetir();

  const dersId = metinAl(formData, "ders_id");
  if (!dersId) return hata("Ders seçilmedi.");

  const { error } = await supabase
    .from("kayitlar")
    .insert({ ders_id: dersId, ogrenci_id: kullaniciId });

  if (error) {
    if (error.code === "23505") {
      return hata("Bu derse zaten kayıtlısınız. Aynı derse ikinci kez kayıt olunamaz.");
    }
    return hata(hataMesaji(error));
  }

  revalidatePath("/", "layout");
  return basari("Derse kaydoldunuz.");
}

/** Yöneticinin bir öğrenciyi derse kaydetmesi. */
export async function ogrenciKaydet(_onceki: FormDurumu, formData: FormData): Promise<FormDurumu> {
  const { supabase } = await oturumuGetir();

  const dersId = metinAl(formData, "ders_id");
  const ogrenciId = metinAl(formData, "ogrenci_id");
  if (!dersId || !ogrenciId) return hata("Bir öğrenci seçin.");

  const { error } = await supabase
    .from("kayitlar")
    .insert({ ders_id: dersId, ogrenci_id: ogrenciId });
  if (error) return hata(hataMesaji(error));

  revalidatePath("/", "layout");
  return basari("Öğrenci derse kaydedildi.");
}

/** Yöneticinin bir ders kaydını silmesi. */
export async function kayitSil(_onceki: FormDurumu, formData: FormData): Promise<FormDurumu> {
  const { supabase } = await oturumuGetir();

  const kayitId = metinAl(formData, "kayit_id");
  if (!kayitId) return hata("Kayıt seçilmedi.");

  const { data, error } = await supabase
    .from("kayitlar")
    .delete()
    .eq("id", kayitId)
    .select("id");
  if (error) return hata(hataMesaji(error));
  if (!data?.length) return hata("Ders kaydını yalnızca yönetici silebilir.");

  revalidatePath("/", "layout");
  return basari("Ders kaydı silindi.");
}
