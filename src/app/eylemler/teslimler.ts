"use server";

import { revalidatePath } from "next/cache";
import { oturumuGetir } from "@/lib/oturum";
import { basari, hata, hataMesaji, metinAl, type FormDurumu } from "@/lib/yardimcilar";

/** Öğretmenin kendi dersindeki bir teslime 0–100 arası puan vermesi. */
export async function puanVer(_onceki: FormDurumu, formData: FormData): Promise<FormDurumu> {
  const { supabase } = await oturumuGetir();

  const teslimId = metinAl(formData, "teslim_id");
  const puanGirdisi = metinAl(formData, "puan");
  if (!teslimId) return hata("Teslim seçilmedi.");
  if (puanGirdisi === null) return hata("Bir puan girin.");

  const puan = Number(puanGirdisi.replace(",", "."));
  if (!Number.isFinite(puan)) return hata("Puan bir sayı olmalıdır.");
  // 0–100 aralığı veritabanında CHECK kısıtıyla da denetlenir.

  const { data, error } = await supabase
    .from("teslimler")
    .update({ puan })
    .eq("id", teslimId)
    .select("id");
  if (error) return hata(hataMesaji(error));
  if (!data?.length) return hata("Bu teslimi puanlama yetkiniz yok.");

  revalidatePath("/", "layout");
  return basari(`Puan kaydedildi: ${puan}`);
}
