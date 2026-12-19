import Link from "next/link";
import { oturumuGetir } from "@/lib/oturum";
import { cikisYap } from "@/app/eylemler/oturum";
import { ROL_ADLARI } from "@/lib/yardimcilar";
import { MenuBaglantisi } from "@/components/MenuBaglantisi";

/** Korumalı sayfaların ortak düzeni: yalnızca oturum açmış kullanıcılar görür. */
export default async function UygulamaDuzeni({ children }: { children: React.ReactNode }) {
  const { profil, eposta } = await oturumuGetir();

  const menu: { href: string; ad: string }[] = [
    { href: "/panel", ad: "Panel" },
    { href: "/dersler", ad: "Bütün dersler" },
  ];
  if (profil.rol === "ogrenci") {
    menu.push({ href: "/derslerim", ad: "Derslerim" }, { href: "/teslimlerim", ad: "Teslimlerim" });
  }
  if (profil.rol === "ogretmen") {
    menu.push({ href: "/derslerim", ad: "Verdiğim dersler" });
  }
  if (profil.rol === "yonetici") {
    menu.push(
      { href: "/yonetim/kullanicilar", ad: "Kullanıcılar" },
      { href: "/yonetim", ad: "Genel bakış" },
    );
  }

  return (
    <div className="flex min-h-full flex-1 flex-col">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-4 px-6 py-3">
          <div className="flex flex-wrap items-center gap-6">
            <Link href="/panel" className="font-bold text-slate-900">
              Ders Yönetim Sistemi
            </Link>
            <nav className="flex flex-wrap gap-1">
              {menu.map((m) => (
                <MenuBaglantisi key={m.href} href={m.href}>
                  {m.ad}
                </MenuBaglantisi>
              ))}
            </nav>
          </div>
          <div className="flex items-center gap-3">
            <div className="text-right leading-tight">
              <div className="text-sm font-semibold text-slate-900">
                {profil.ad} {profil.soyad}
              </div>
              <div className="text-xs text-slate-500">
                <span className="rozet-mavi">{ROL_ADLARI[profil.rol]}</span>
                {eposta && <span className="ml-2 hidden sm:inline">{eposta}</span>}
              </div>
            </div>
            <form action={cikisYap}>
              <button type="submit" className="dugme-ikincil">
                Çıkış yap
              </button>
            </form>
          </div>
        </div>
      </header>
      <main className="mx-auto grid w-full max-w-6xl gap-6 px-6 py-8">{children}</main>
    </div>
  );
}
