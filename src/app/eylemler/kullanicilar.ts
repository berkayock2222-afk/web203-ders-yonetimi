"use server";

import { revalidatePath } from "next/cache";
import { oturumuGetir } from "@/lib/oturum";
import type { Rol } from "@/lib/database.types";
import {
  basari,
  hata,
  hataMesaji,
  metinAl,
  ROL_ADLARI,
  ROLLER,
  type FormDurumu,
} from "@/lib/yardimcilar";

/** Yöneticinin bir kullanıcının rolünü değiştirmesi. */
export async function rolDegistir(_onceki: FormDurumu, formData: FormData): Promise<FormDurumu> {
  const { supabase } = await oturumuGetir();

  const kullaniciId = metinAl(formData, "kullanici_id");
  const rol = metinAl(formData, "rol") as Rol | null;
  if (!kullaniciId || !rol || !ROLLER.includes(rol)) return hata("Geçerli bir rol seçin.");

  const { data, error } = await supabase
    .from("kullanicilar")
    .update({ rol })
    .eq("id", kullaniciId)
    .select("id");
  if (error) return hata(hataMesaji(error));
  if (!data?.length) return hata("Rolleri yalnızca yönetici değiştirebilir.");

  revalidatePath("/", "layout");
  return basari(`Rol "${ROL_ADLARI[rol]}" olarak güncellendi.`);
}
