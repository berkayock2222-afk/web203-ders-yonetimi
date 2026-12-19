"use server";

import { revalidatePath } from "next/cache";
import { oturumuGetir } from "@/lib/oturum";
import {
  basari,
  hata,
  hataMesaji,
  metinAl,
  yerelTarihtenISO,
  type FormDurumu,
} from "@/lib/yardimcilar";

/** Öğretmenin kendi dersine ödev eklemesi. */
export async function odevEkle(_onceki: FormDurumu, formData: FormData): Promise<FormDurumu> {
  const { supabase } = await oturumuGetir();

  const dersId = metinAl(formData, "ders_id");
  const baslik = metinAl(formData, "baslik");
  const aciklama = metinAl(formData, "aciklama");
  const sonTeslimGirdisi = metinAl(formData, "son_teslim");
  const sonTeslim = yerelTarihtenISO(sonTeslimGirdisi);

  if (!dersId) return hata("Ders seçilmedi.");
  if (!baslik) return hata("Ödev başlığı boş bırakılamaz.");
  if (!sonTeslim) return hata("Geçerli bir son teslim tarihi girin.");

  const { error } = await supabase
    .from("odevler")
    .insert({ ders_id: dersId, baslik, aciklama, son_teslim: sonTeslim });
  if (error) return hata(hataMesaji(error));

  revalidatePath("/", "layout");
  return basari(`"${baslik}" ödevi eklendi.`);
}
