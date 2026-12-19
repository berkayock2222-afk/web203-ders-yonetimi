import Link from "next/link";
import { redirect } from "next/navigation";
import { oturumuGetir } from "@/lib/oturum";
import { adSoyad, tarih } from "@/lib/yardimcilar";

export const metadata = { title: "Derslerim · Ders Yönetim Sistemi" };

export default async function DerslerimSayfasi() {
  const { supabase, profil, kullaniciId } = await oturumuGetir();

  if (profil.rol === "yonetici") redirect("/dersler");

  if (profil.rol === "ogretmen") {
    const { data: dersler } = await supabase
      .from("dersler")
      .select("id, kod, ad, aciklama, kayitlar(count), odevler(count)")
      .eq("ogretmen_id", kullaniciId)
      .order("kod");

    return (
      <>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="sayfa-baslik">Verdiğim dersler</h1>
            <p className="alt-yazi">Size atanmış dersler. Ders ayrıntısından kayıtlı öğrencileri ve ödevleri yönetebilirsiniz.</p>
          </div>
          <Link href="/dersler#ders-ac" className="dugme">
            Yeni ders aç
          </Link>
        </div>
        <section className="kart overflow-x-auto">
          {dersler?.length ? (
            <table className="tablo">
              <thead>
                <tr>
                  <th>Kod</th>
                  <th>Ders</th>
                  <th>Kayıtlı öğrenci</th>
                  <th>Ödev</th>
                </tr>
              </thead>
              <tbody>
                {dersler.map((d) => (
                  <tr key={d.id}>
                    <td className="font-mono text-xs font-semibold">{d.kod}</td>
                    <td>
                      <Link href={`/dersler/${d.id}`} className="baglanti">
                        {d.ad}
                      </Link>
                    </td>
                    <td>{d.kayitlar?.[0]?.count ?? 0}</td>
                    <td>{d.odevler?.[0]?.count ?? 0}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p className="bos">Size atanmış bir ders yok.</p>
          )}
        </section>
      </>
    );
  }

  // Öğrenci: kayıtlı olduğu dersler (kaydı silinen ders bu listeden çıkar).
  const { data: kayitlar } = await supabase
    .from("kayitlar")
    .select("id, kayit_tarihi, ders:dersler(id, kod, ad, ogretmen:kullanicilar(ad, soyad), odevler(count))")
    .eq("ogrenci_id", kullaniciId)
    .order("kayit_tarihi", { ascending: false });

  return (
    <>
      <div>
        <h1 className="sayfa-baslik">Derslerim</h1>
        <p className="alt-yazi">Kayıtlı olduğunuz dersler.</p>
      </div>
      <section className="kart overflow-x-auto">
        {kayitlar?.length ? (
          <table className="tablo">
            <thead>
              <tr>
                <th>Kod</th>
                <th>Ders</th>
                <th>Öğretmen</th>
                <th>Ödev</th>
                <th>Kayıt tarihi</th>
              </tr>
            </thead>
            <tbody>
              {kayitlar.map((k) => (
                <tr key={k.id}>
                  <td className="font-mono text-xs font-semibold">{k.ders?.kod}</td>
                  <td>
                    <Link href={`/dersler/${k.ders?.id}`} className="baglanti">
                      {k.ders?.ad}
                    </Link>
                  </td>
                  <td>{adSoyad(k.ders?.ogretmen)}</td>
                  <td>{k.ders?.odevler?.[0]?.count ?? 0}</td>
                  <td>{tarih(k.kayit_tarihi)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="bos">
            Henüz bir derse kayıtlı değilsiniz.{" "}
            <Link href="/dersler" className="baglanti">
              Bütün derslere göz atın
            </Link>
          </p>
        )}
      </section>
    </>
  );
}
