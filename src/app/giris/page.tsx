import Link from "next/link";
import { GirisFormu } from "./GirisFormu";

export const metadata = { title: "Giriş yap · Ders Yönetim Sistemi" };

export default async function GirisSayfasi({ searchParams }: PageProps<"/giris">) {
  const { hata } = await searchParams;

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-6 px-6 py-16">
      <div>
        <Link href="/" className="alt-yazi hover:underline">
          ← Ders Yönetim Sistemi
        </Link>
        <h1 className="sayfa-baslik mt-2">Giriş yap</h1>
        <p className="alt-yazi mt-1">E-posta adresiniz ve şifrenizle oturum açın.</p>
      </div>
      {hata === "profil" && (
        <p className="mesaj-hata">Hesabınıza ait kullanıcı profili bulunamadı.</p>
      )}
      <div className="kart">
        <GirisFormu />
      </div>
      <p className="alt-yazi text-center">
        Hesabınız yok mu?{" "}
        <Link href="/kayit" className="baglanti">
          Hesap açın
        </Link>
      </p>
    </main>
  );
}
