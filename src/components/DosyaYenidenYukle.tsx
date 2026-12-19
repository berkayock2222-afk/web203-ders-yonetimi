"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { TESLIM_BUCKET } from "@/lib/supabase/ortam";
import { dosyaHatasi, icerikTuru, IZINLI_UZANTILAR } from "@/lib/dosya";
import type { FormDurumu } from "@/lib/yardimcilar";
import { DurumMesaji } from "./DurumMesaji";

/**
 * Teslim kaydedilmiş fakat dosya yüklemesi yarıda kalmışsa, dosyayı teslim
 * kaydındaki yola yeniden yüklemeyi sağlar.
 */
export function DosyaYenidenYukle({ dosyaYolu }: { dosyaYolu: string }) {
  const router = useRouter();
  const [durum, setDurum] = useState<FormDurumu>(null);
  const [bekliyor, setBekliyor] = useState(false);

  async function yukle(olay: React.FormEvent<HTMLFormElement>) {
    olay.preventDefault();
    const girdi = new FormData(olay.currentTarget).get("dosya");
    if (!(girdi instanceof File) || girdi.size === 0) {
      setDurum({ tur: "hata", mesaj: "Bir dosya seçin." });
      return;
    }
    const sorun = dosyaHatasi(girdi);
    if (sorun) {
      setDurum({ tur: "hata", mesaj: sorun });
      return;
    }
    setBekliyor(true);
    const { error } = await createClient()
      .storage.from(TESLIM_BUCKET)
      .upload(dosyaYolu, girdi, { contentType: icerikTuru(girdi), upsert: false });
    setBekliyor(false);
    if (error) {
      setDurum({ tur: "hata", mesaj: `Dosya yüklenemedi: ${error.message}` });
      return;
    }
    setDurum({ tur: "basari", mesaj: "Dosya yüklendi." });
    router.refresh();
  }

  return (
    <form onSubmit={yukle} className="flex flex-wrap items-center gap-2">
      <input
        name="dosya"
        type="file"
        className="girdi"
        accept={IZINLI_UZANTILAR.map((u) => `.${u}`).join(",")}
      />
      <button type="submit" className="dugme-ikincil" disabled={bekliyor}>
        {bekliyor ? "Yükleniyor…" : "Dosyayı yükle"}
      </button>
      <DurumMesaji durum={durum} />
    </form>
  );
}
