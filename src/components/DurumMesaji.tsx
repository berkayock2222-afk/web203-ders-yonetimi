import type { FormDurumu } from "@/lib/yardimcilar";

export function DurumMesaji({ durum }: { durum: FormDurumu }) {
  if (!durum) return null;
  return (
    <p
      role={durum.tur === "hata" ? "alert" : "status"}
      className={durum.tur === "hata" ? "mesaj-hata" : "mesaj-basari"}
    >
      {durum.mesaj}
    </p>
  );
}
