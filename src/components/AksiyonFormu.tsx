"use client";

import { useActionState } from "react";
import type { FormDurumu } from "@/lib/yardimcilar";
import { DurumMesaji } from "./DurumMesaji";

type Props = {
  aksiyon: (onceki: FormDurumu, formData: FormData) => Promise<FormDurumu>;
  dugme: string;
  bekleniyorDugme?: string;
  children?: React.ReactNode;
  className?: string;
  dugmeSinifi?: string;
  onayMetni?: string;
  satirIci?: boolean;
};

/**
 * Bir Server Action'ı çalıştıran, bekleme durumunu ve sonucu (başarı/hata)
 * gösteren genel form bileşeni.
 */
export function AksiyonFormu({
  aksiyon,
  dugme,
  bekleniyorDugme = "İşleniyor…",
  children,
  className,
  dugmeSinifi = "dugme",
  onayMetni,
  satirIci = false,
}: Props) {
  const [durum, formAksiyonu, bekliyor] = useActionState(aksiyon, null);

  return (
    <form
      action={formAksiyonu}
      onSubmit={(olay) => {
        if (onayMetni && !window.confirm(onayMetni)) olay.preventDefault();
      }}
      className={className ?? (satirIci ? "flex flex-wrap items-center gap-2" : "grid gap-3")}
    >
      {children}
      <div className={satirIci ? "contents" : "flex flex-wrap items-center gap-3"}>
        <button type="submit" className={dugmeSinifi} disabled={bekliyor}>
          {bekliyor ? bekleniyorDugme : dugme}
        </button>
        <DurumMesaji durum={durum} />
      </div>
    </form>
  );
}
