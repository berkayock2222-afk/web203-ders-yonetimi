import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export default async function AnaSayfa() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (data?.claims?.sub) redirect("/panel");

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center gap-8 px-6 py-16">
      <div className="grid gap-3">
        <span className="rozet-mavi w-fit">WEB 203 · Veritabanı Yönetim Sistemleri</span>
        <h1 className="text-4xl font-bold tracking-tight text-slate-900">Ders Yönetim Sistemi</h1>
        <p className="text-lg text-slate-600">
          Öğrenci, öğretmen ve yönetici rollerine sahip üniversite ders yönetim sistemi. Dersler,
          kayıtlar, ödevler, teslimler ve puanlar Supabase üzerinde; bütün erişim kuralları
          veritabanındaki satır düzeyinde güvenlik (RLS) politikalarıyla uygulanır.
        </p>
      </div>
      <div className="flex flex-wrap gap-3">
        <Link href="/giris" className="dugme">
          Giriş yap
        </Link>
        <Link href="/kayit" className="dugme-ikincil !px-4 !py-2">
          Hesap aç
        </Link>
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="kart">
          <h2 className="font-semibold">Öğrenci</h2>
          <p className="alt-yazi mt-1">Derslere kaydolur, ödevleri görür, teslim yapar ve puanını izler.</p>
        </div>
        <div className="kart">
          <h2 className="font-semibold">Öğretmen</h2>
          <p className="alt-yazi mt-1">Ders açar, ödev verir, teslimleri inceler ve puanlar.</p>
        </div>
        <div className="kart">
          <h2 className="font-semibold">Yönetici</h2>
          <p className="alt-yazi mt-1">Rolleri yönetir, ders açar, öğretmen atar ve kayıtları düzenler.</p>
        </div>
      </div>
    </main>
  );
}
