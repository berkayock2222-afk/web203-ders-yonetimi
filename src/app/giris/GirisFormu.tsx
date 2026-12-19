"use client";

import { useActionState } from "react";
import { girisYap } from "@/app/eylemler/oturum";
import { DurumMesaji } from "@/components/DurumMesaji";

export function GirisFormu() {
  const [durum, formAksiyonu, bekliyor] = useActionState(girisYap, null);

  return (
    <form action={formAksiyonu} className="grid gap-4">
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
          autoComplete="current-password"
          className="girdi"
        />
      </label>
      <button type="submit" className="dugme" disabled={bekliyor}>
        {bekliyor ? "Giriş yapılıyor…" : "Giriş yap"}
      </button>
      <DurumMesaji durum={durum} />
    </form>
  );
}
