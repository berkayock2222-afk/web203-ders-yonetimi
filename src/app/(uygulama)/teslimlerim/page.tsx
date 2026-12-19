import Link from "next/link";
import { rolGerekli } from "@/lib/oturum";
import { yoldanDosyaAdi } from "@/lib/dosya";
import { gecTeslimMi, tarih } from "@/lib/yardimcilar";

export const metadata = { title: "Teslimlerim · Ders Yönetim Sistemi" };

export default async function TeslimlerimSayfasi() {
  const { supabase, kullaniciId } = await rolGerekli("ogrenci");

  // Öğrenci kendi teslimlerini ve puanlarını, dersteki kaydı silinmiş olsa da görür.
  const [{ data: teslimler }, { data: kayitlar }] = await Promise.all([
    supabase
      .from("teslimler")
      .select("*, odev:odevler(id, baslik, son_teslim, ders:dersler(id, kod, ad))")
      .eq("ogrenci_id", kullaniciId)
      .order("teslim_tarihi", { ascending: false }),
    supabase.from("kayitlar").select("ders_id").eq("ogrenci_id", kullaniciId),
  ]);

  const kayitliDersler = new Set((kayitlar ?? []).map((k) => k.ders_id));

  return (
    <>
      <div>
        <h1 className="sayfa-baslik">Teslimlerim</h1>
        <p className="alt-yazi">Yaptığınız bütün teslimler ve aldığınız puanlar.</p>
      </div>
      <section className="kart overflow-x-auto">
        {teslimler?.length ? (
          <table className="tablo">
            <thead>
              <tr>
                <th>Ders</th>
                <th>Ödev</th>
                <th>Teslim tarihi</th>
                <th>Dosya</th>
                <th>Puan</th>
              </tr>
            </thead>
            <tbody>
              {teslimler.map((t) => (
                <tr key={t.id}>
                  <td>
                    <span className="font-mono text-xs font-semibold">{t.odev?.ders?.kod}</span>{" "}
                    {t.odev?.ders?.ad}
                    {t.odev?.ders && !kayitliDersler.has(t.odev.ders.id) && (
                      <div>
                        <span className="rozet-kirmizi mt-1">Ders kaydı silindi</span>
                      </div>
                    )}
                  </td>
                  <td>
                    <Link href={`/odevler/${t.odev_id}`} className="baglanti">
                      {t.odev?.baslik}
                    </Link>
                  </td>
                  <td>
                    {tarih(t.teslim_tarihi)}
                    {t.odev && gecTeslimMi(t.teslim_tarihi, t.odev.son_teslim) && (
                      <div>
                        <span className="rozet-turuncu mt-1">Geç teslim</span>
                      </div>
                    )}
                  </td>
                  <td>
                    {t.dosya_yolu ? (
                      <a
                        href={`/dosya?yol=${encodeURIComponent(t.dosya_yolu)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="baglanti"
                      >
                        {yoldanDosyaAdi(t.dosya_yolu)}
                      </a>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td>
                    {t.puan !== null ? (
                      <span className="rozet-yesil">{t.puan} / 100</span>
                    ) : (
                      <span className="rozet">Puanlanmadı</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="bos">Henüz teslim yapmadınız.</p>
        )}
      </section>
    </>
  );
}
