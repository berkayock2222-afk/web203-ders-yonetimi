"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { TESLIM_BUCKET } from "@/lib/supabase/ortam";
import { dosyaHatasi, icerikTuru, IZINLI_UZANTILAR, teslimDosyaYolu } from "@/lib/dosya";
import { hataMesaji, type FormDurumu } from "@/lib/yardimcilar";
import { DurumMesaji } from "./DurumMesaji";

/**
 * Öğrencinin ödev teslim formu. Teslim kaydı ve dosya, tarayıcıdan doğrudan
 * Supabase'e (öğrencinin kendi oturumuyla) gönderilir; yetkiyi RLS belirler.
 * Önce teslim satırı (dosya yoluyla) eklenir, ardından dosya bu yola yüklenir:
 * Storage politikası yalnızca öğrencinin kendi teslim kaydındaki yola yüklemeye izin verir.
 */
export function TeslimFormu({ odevId, ogrenciId }: { odevId: string; ogrenciId: string }) {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const [durum, setDurum] = useState<FormDurumu>(null);
  const [bekliyor, setBekliyor] = useState(false);

  async function gonder(olay: React.FormEvent<HTMLFormElement>) {
    olay.preventDefault();
    setDurum(null);

    const formData = new FormData(olay.currentTarget);
    const metin = String(formData.get("metin") ?? "").trim() || null;
    const baglanti = String(formData.get("baglanti") ?? "").trim() || null;
    const dosyaGirdisi = formData.get("dosya");
    const dosya = dosyaGirdisi instanceof File && dosyaGirdisi.size > 0 ? dosyaGirdisi : null;

    if (!metin && !baglanti) {
      setDurum({ tur: "hata", mesaj: "Teslim, metin veya bağlantı içermelidir." });
      return;
    }
    if (dosya) {
      const sorun = dosyaHatasi(dosya);
      if (sorun) {
        setDurum({ tur: "hata", mesaj: sorun });
        return;
      }
    }

    setBekliyor(true);
    const supabase = createClient();
    const dosyaYolu = dosya ? teslimDosyaYolu(ogrenciId, odevId, dosya.name) : null;

    const { error } = await supabase.from("teslimler").insert({
      odev_id: odevId,
      ogrenci_id: ogrenciId,
      metin,
      baglanti,
      dosya_yolu: dosyaYolu,
    });

    if (error) {
      setBekliyor(false);
      setDurum({
        tur: "hata",
        mesaj:
          error.code === "23505"
            ? "Bu ödev için zaten teslim yaptınız. Aynı ödeve ikinci teslim kabul edilmez."
            : hataMesaji(error),
      });
      return;
    }

    if (dosya && dosyaYolu) {
      const { error: yuklemeHatasi } = await supabase.storage
        .from(TESLIM_BUCKET)
        .upload(dosyaYolu, dosya, { contentType: icerikTuru(dosya), upsert: false });
      if (yuklemeHatasi) {
        setBekliyor(false);
        setDurum({
          tur: "hata",
          mesaj: `Teslim kaydedildi ancak dosya yüklenemedi (${yuklemeHatasi.message}). Aşağıdan dosyayı yeniden yükleyebilirsiniz.`,
        });
        router.refresh();
        return;
      }
    }

    formRef.current?.reset();
    setBekliyor(false);
    setDurum({ tur: "basari", mesaj: "Teslim başarıyla kaydedildi." });
    router.refresh();
  }

  return (
    <form ref={formRef} onSubmit={gonder} className="grid gap-3">
      <label className="alan">
        <span>Metin</span>
        <textarea name="metin" rows={5} className="girdi" placeholder="Cevabınız veya açıklamanız" />
      </label>
      <label className="alan">
        <span>Bağlantı</span>
        <input
          name="baglanti"
          type="url"
          className="girdi"
          placeholder="https://github.com/kullanici/proje"
        />
      </label>
      <label className="alan">
        <span>Dosya (isteğe bağlı, en fazla 10 MB)</span>
        <input
          name="dosya"
          type="file"
          className="girdi"
          accept={IZINLI_UZANTILAR.map((u) => `.${u}`).join(",")}
        />
      </label>
      <p className="text-sm text-slate-500">
        Metin veya bağlantıdan en az biri zorunludur. Her ödeve yalnızca bir kez teslim yapılabilir;
        son tarihten sonraki teslimler “geç teslim” olarak kabul edilir.
      </p>
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" className="dugme" disabled={bekliyor}>
          {bekliyor ? "Gönderiliyor…" : "Teslim et"}
        </button>
        <DurumMesaji durum={durum} />
      </div>
    </form>
  );
}
