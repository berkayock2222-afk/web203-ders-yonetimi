import Link from "next/link";
import { KayitFormu } from "./KayitFormu";

export const metadata = { title: "Hesap aç · Ders Yönetim Sistemi" };

export default function KayitSayfasi() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-6 px-6 py-16">
      <div>
        <Link href="/" className="alt-yazi hover:underline">
          ← Ders Yönetim Sistemi
        </Link>
        <h1 className="sayfa-baslik mt-2">Hesap aç</h1>
        <p className="alt-yazi mt-1">
          Yeni hesaplar öğrenci rolüyle açılır. Öğretmen ve yönetici rollerini yönetici atar.
        </p>
      </div>
      <div className="kart">
        <KayitFormu />
      </div>
      <p className="alt-yazi text-center">
        Zaten hesabınız var mı?{" "}
        <Link href="/giris" className="baglanti">
          Giriş yapın
        </Link>
      </p>
    </main>
  );
}
