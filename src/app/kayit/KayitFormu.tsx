"use client";

import { useActionState } from "react";
import { hesapAc } from "@/app/eylemler/oturum";
import { DurumMesaji } from "@/components/DurumMesaji";

export function KayitFormu() {
  const [durum, formAksiyonu, bekliyor] = useActionState(hesapAc, null);

  return (
    <form action={formAksiyonu} className="grid gap-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="alan">
          <span>Ad</span>
          <input name="ad" required maxLength={100} autoComplete="given-name" className="girdi" />
        </label>
        <label className="alan">
          <span>Soyad</span>
          <input
            name="soyad"
            required
            maxLength={100}
            autoComplete="family-name"
            className="girdi"
          />
        </label>
      </div>
      <label className="alan">
        <span>E-posta</span>
        <input name="eposta" type="email" required autoComplete="email" className="girdi" />
      </label>
      <label className="alan">
        <span>Şifre</span>
        <input
          name="sifre"
          type="password"
          required
          minLength={6}
          autoComplete="new-password"
          className="girdi"
        />
      </label>
      <label className="alan">
        <span>Şifre (tekrar)</span>
        <input
          name="sifreTekrar"
          type="password"
          required
          minLength={6}
          autoComplete="new-password"
          className="girdi"
        />
      </label>
      <button type="submit" className="dugme" disabled={bekliyor}>
        {bekliyor ? "Hesap açılıyor…" : "Hesap aç"}
      </button>
      <DurumMesaji durum={durum} />
    </form>
  );
}
