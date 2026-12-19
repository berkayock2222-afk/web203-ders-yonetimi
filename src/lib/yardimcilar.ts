import type { Rol } from "@/lib/database.types";

export const ROL_ADLARI: Record<Rol, string> = {
  ogrenci: "Öğrenci",
  ogretmen: "Öğretmen",
  yonetici: "Yönetici",
};

export const ROLLER: Rol[] = ["ogrenci", "ogretmen", "yonetici"];

export type FormDurumu = { tur: "basari" | "hata"; mesaj: string } | null;

export const basari = (mesaj: string): FormDurumu => ({ tur: "basari", mesaj });
export const hata = (mesaj: string): FormDurumu => ({ tur: "hata", mesaj });

const tarihBicimi = new Intl.DateTimeFormat("tr-TR", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Europe/Istanbul",
});

export function tarih(deger: string | null | undefined): string {
  if (!deger) return "—";
  return tarihBicimi.format(new Date(deger));
}

export function adSoyad(k: { ad: string; soyad: string } | null | undefined): string {
  if (!k) return "—";
  return `${k.ad} ${k.soyad}`.trim();
}

export function gecTeslimMi(teslimTarihi: string, sonTeslim: string): boolean {
  return new Date(teslimTarihi).getTime() > new Date(sonTeslim).getTime();
}

export function suresiGectiMi(sonTeslim: string): boolean {
  return Date.now() > new Date(sonTeslim).getTime();
}

/** Formdan gelen metni kırpar; boşsa null döndürür. */
export function metinAl(formData: FormData, alan: string): string | null {
  const deger = formData.get(alan);
  if (typeof deger !== "string") return null;
  const kirpilmis = deger.trim();
  return kirpilmis === "" ? null : kirpilmis;
}

/**
 * <input type="datetime-local"> değeri saat dilimi içermez. Kullanıcılar Türkiye
 * saatine (UTC+03:00, yaz saati uygulaması yok) göre girdiği için bu dilimle yorumlarız.
 */
export function yerelTarihtenISO(deger: string | null): string | null {
  if (!deger) return null;
  const saniyeli = /T\d{2}:\d{2}$/.test(deger) ? `${deger}:00` : deger;
  const tarihNesnesi = new Date(`${saniyeli}+03:00`);
  if (Number.isNaN(tarihNesnesi.getTime())) return null;
  return tarihNesnesi.toISOString();
}

type VeritabaniHatasi = { code?: string; message?: string; details?: string | null } | null;

const KISIT_MESAJLARI: Record<string, string> = {
  kayitlar_ders_ogrenci_benzersiz:
    "Bu öğrenci bu derse zaten kayıtlı. Aynı derse ikinci kayıt yapılamaz.",
  teslimler_odev_ogrenci_benzersiz:
    "Bu ödev için zaten bir teslim yapılmış. Aynı ödeve ikinci teslim kabul edilmez.",
  dersler_kod_benzersiz: "Bu ders kodu başka bir derste kullanılıyor.",
  teslimler_dosya_yolu_benzersiz: "Bu dosya yolu başka bir teslimde kullanılıyor.",
  teslimler_puan_araligi: "Puan 0 ile 100 arasında olmalıdır (0 ve 100 dâhil).",
  teslimler_metin_veya_baglanti: "Teslim, metin veya bağlantı içermelidir.",
  teslimler_baglanti_bicimi: "Bağlantı http:// veya https:// ile başlayan geçerli bir adres olmalıdır.",
  teslimler_dosya_yolu_bicimi: "Dosya yolu bu teslime ait değil.",
  odevler_baslik_bos_olamaz: "Ödev başlığı boş bırakılamaz.",
  dersler_ad_bos_olamaz: "Ders adı boş bırakılamaz.",
  dersler_kod_bos_olamaz: "Ders kodu boş bırakılamaz (en fazla 20 karakter).",
  kullanicilar_ad_bos_olamaz: "Ad boş bırakılamaz.",
  kullanicilar_soyad_bos_olamaz: "Soyad boş bırakılamaz.",
};

/** PostgreSQL / PostgREST hatalarını kullanıcıya gösterilecek Türkçe mesaja çevirir. */
export function hataMesaji(err: VeritabaniHatasi): string {
  if (!err) return "Bilinmeyen bir hata oluştu.";
  const mesaj = err.message ?? "";

  for (const [kisit, aciklama] of Object.entries(KISIT_MESAJLARI)) {
    if (mesaj.includes(kisit) || err.details?.includes(kisit)) return aciklama;
  }

  switch (err.code) {
    case "23505":
      return "Bu kayıt zaten mevcut.";
    case "23502":
      return "Zorunlu alanlar boş bırakılamaz.";
    case "23503":
      return "İlgili kayıt bulunamadı ya da bu kayıt başka kayıtlar tarafından kullanılıyor.";
    case "22P02":
    case "22007":
    case "22008":
      return "Geçersiz değer girildi.";
    case "22003":
      return "Sayı izin verilen aralığın dışında.";
    case "42501":
      if (/row-level security|permission denied/i.test(mesaj)) {
        return "Bu işlem için yetkiniz yok; veritabanı erişim kuralları isteği reddetti.";
      }
      return mesaj;
    default:
      return mesaj || "Beklenmeyen bir hata oluştu.";
  }
}
