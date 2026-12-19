export const AZAMI_DOSYA_BOYUTU = 10 * 1024 * 1024; // 10 MB (bucket sınırıyla aynı)

export const IZINLI_UZANTILAR = [
  "pdf", "png", "jpg", "jpeg", "gif", "webp", "txt", "zip",
  "doc", "docx", "ppt", "pptx", "xls", "xlsx",
];

const UZANTI_TURLERI: Record<string, string> = {
  pdf: "application/pdf",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  gif: "image/gif",
  webp: "image/webp",
  txt: "text/plain",
  zip: "application/zip",
  doc: "application/msword",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ppt: "application/vnd.ms-powerpoint",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  xls: "application/vnd.ms-excel",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
};

export function uzanti(dosyaAdi: string): string {
  const parca = dosyaAdi.split(".");
  return parca.length > 1 ? parca.pop()!.toLowerCase() : "";
}

/** Dosya uygun mu? Uygun değilse hata mesajı döndürür. */
export function dosyaHatasi(dosya: File): string | null {
  if (dosya.size === 0) return "Seçilen dosya boş.";
  if (dosya.size > AZAMI_DOSYA_BOYUTU) return "Dosya en fazla 10 MB olabilir.";
  if (!IZINLI_UZANTILAR.includes(uzanti(dosya.name))) {
    return `Desteklenen dosya türleri: ${IZINLI_UZANTILAR.join(", ")}`;
  }
  return null;
}

export function icerikTuru(dosya: File): string {
  return UZANTI_TURLERI[uzanti(dosya.name)] ?? (dosya.type || "application/octet-stream");
}

/** Storage anahtarına uygun, Türkçe karakterlerden arındırılmış dosya adı. */
export function guvenliDosyaAdi(ad: string): string {
  const ceviri: Record<string, string> = {
    ı: "i", İ: "I", ş: "s", Ş: "S", ğ: "g", Ğ: "G",
    ç: "c", Ç: "C", ö: "o", Ö: "O", ü: "u", Ü: "U",
  };
  const temiz = ad
    .replace(/[ıİşŞğĞçÇöÖüÜ]/g, (h) => ceviri[h] ?? h)
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^A-Za-z0-9._-]+/g, "_")
    .replace(/_+/g, "_")
    .replace(/^[_.]+/, "");
  return (temiz || "dosya").slice(-100);
}

/** Teslim dosyasının Storage yolu: <ogrenci_id>/<odev_id>/<zaman>-<dosya_adi> */
export function teslimDosyaYolu(ogrenciId: string, odevId: string, dosyaAdi: string): string {
  return `${ogrenciId}/${odevId}/${Date.now()}-${guvenliDosyaAdi(dosyaAdi)}`;
}

/** Yoldan kullanıcıya gösterilecek dosya adını çıkarır. */
export function yoldanDosyaAdi(yol: string): string {
  const son = yol.split("/").pop() ?? yol;
  return son.replace(/^\d+-/, "");
}
