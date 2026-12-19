import Link from "next/link";
import { rolGerekli } from "@/lib/oturum";
import { yoldanDosyaAdi } from "@/lib/dosya";
import { adSoyad, gecTeslimMi, tarih } from "@/lib/yardimcilar";
import { AksiyonFormu } from "@/components/AksiyonFormu";
import { kayitSil } from "@/app/eylemler/kayitlar";

export const metadata = { title: "Genel bakış · Ders Yönetim Sistemi" };

export default async function YonetimSayfasi() {
  const { supabase } = await rolGerekli("yonetici");

  const [dersler, kayitlar, odevler, teslimler] = await Promise.all([
    supabase
      .from("dersler")
      .select("id, kod, ad, ogretmen:kullanicilar(ad, soyad), kayitlar(count), odevler(count)")
      .order("kod"),
    supabase
      .from("kayitlar")
      .select("id, kayit_tarihi, ogrenci:kullanicilar(ad, soyad), ders:dersler(id, kod, ad)")
      .order("kayit_tarihi", { ascending: false }),
    supabase
      .from("odevler")
      .select("id, baslik, son_teslim, ders:dersler(id, kod), teslimler(count)")
      .order("son_teslim", { ascending: false }),
    supabase
      .from("teslimler")
      .select("id, teslim_tarihi, puan, dosya_yolu, ogrenci:kullanicilar(ad, soyad), odev:odevler(id, baslik, son_teslim, ders:dersler(kod))")
      .order("teslim_tarihi", { ascending: false }),
  ]);

  return (
    <>
      <div>
        <h1 className="sayfa-baslik">Genel bakış</h1>
        <p className="alt-yazi">Bütün dersler, ders kayıtları, ödevler ve teslimler.</p>
        <nav className="mt-3 flex flex-wrap gap-2 text-sm">
          <a href="#dersler" className="dugme-ikincil">Dersler</a>
          <a href="#kayitlar" className="dugme-ikincil">Kayıtlar</a>
          <a href="#odevler" className="dugme-ikincil">Ödevler</a>
          <a href="#teslimler" className="dugme-ikincil">Teslimler</a>
        </nav>
      </div>

      <section id="dersler" className="kart overflow-x-auto scroll-mt-6">
        <h2 className="kart-baslik">Dersler ({dersler.data?.length ?? 0})</h2>
        {dersler.data?.length ? (
          <table className="tablo">
            <thead>
              <tr>
                <th>Kod</th>
                <th>Ders</th>
                <th>Öğretmen</th>
                <th>Kayıt</th>
                <th>Ödev</th>
              </tr>
            </thead>
            <tbody>
              {dersler.data.map((d) => (
                <tr key={d.id}>
                  <td className="font-mono text-xs font-semibold">{d.kod}</td>
                  <td>
                    <Link href={`/dersler/${d.id}`} className="baglanti">
                      {d.ad}
                    </Link>
                  </td>
                  <td>{adSoyad(d.ogretmen)}</td>
                  <td>{d.kayitlar?.[0]?.count ?? 0}</td>
                  <td>{d.odevler?.[0]?.count ?? 0}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="bos">Ders yok.</p>
        )}
      </section>

      <section id="kayitlar" className="kart overflow-x-auto scroll-mt-6">
        <h2 className="kart-baslik">Ders kayıtları ({kayitlar.data?.length ?? 0})</h2>
        {kayitlar.data?.length ? (
          <table className="tablo">
            <thead>
              <tr>
                <th>Öğrenci</th>
                <th>Ders</th>
                <th>Kayıt tarihi</th>
                <th className="w-40">İşlem</th>
              </tr>
            </thead>
            <tbody>
              {kayitlar.data.map((k) => (
                <tr key={k.id}>
                  <td>{adSoyad(k.ogrenci)}</td>
                  <td>
                    <Link href={`/dersler/${k.ders?.id}`} className="baglanti">
                      {k.ders?.kod} – {k.ders?.ad}
                    </Link>
                  </td>
                  <td>{tarih(k.kayit_tarihi)}</td>
                  <td>
                    <AksiyonFormu
                      aksiyon={kayitSil}
                      dugme="Kaydı sil"
                      dugmeSinifi="dugme-tehlike"
                      onayMetni={`${adSoyad(k.ogrenci)} adlı öğrencinin ${k.ders?.kod ?? ""} kaydı silinsin mi?`}
                      satirIci
                    >
                      <input type="hidden" name="kayit_id" value={k.id} />
                    </AksiyonFormu>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="bos">Kayıt yok.</p>
        )}
      </section>

      <section id="odevler" className="kart overflow-x-auto scroll-mt-6">
        <h2 className="kart-baslik">Ödevler ({odevler.data?.length ?? 0})</h2>
        {odevler.data?.length ? (
          <table className="tablo">
            <thead>
              <tr>
                <th>Ders</th>
                <th>Ödev</th>
                <th>Son teslim</th>
                <th>Teslim</th>
              </tr>
            </thead>
            <tbody>
              {odevler.data.map((o) => (
                <tr key={o.id}>
                  <td className="font-mono text-xs font-semibold">{o.ders?.kod}</td>
                  <td>
                    <Link href={`/odevler/${o.id}`} className="baglanti">
                      {o.baslik}
                    </Link>
                  </td>
                  <td>{tarih(o.son_teslim)}</td>
                  <td>{o.teslimler?.[0]?.count ?? 0}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="bos">Ödev yok.</p>
        )}
      </section>

      <section id="teslimler" className="kart overflow-x-auto scroll-mt-6">
        <h2 className="kart-baslik">Teslimler ({teslimler.data?.length ?? 0})</h2>
        {teslimler.data?.length ? (
          <table className="tablo">
            <thead>
              <tr>
                <th>Öğrenci</th>
                <th>Ödev</th>
                <th>Teslim tarihi</th>
                <th>Dosya</th>
                <th>Puan</th>
              </tr>
            </thead>
            <tbody>
              {teslimler.data.map((t) => (
                <tr key={t.id}>
                  <td>{adSoyad(t.ogrenci)}</td>
                  <td>
                    <span className="font-mono text-xs font-semibold">{t.odev?.ders?.kod}</span>{" "}
                    <Link href={`/odevler/${t.odev?.id}`} className="baglanti">
                      {t.odev?.baslik}
                    </Link>
                  </td>
                  <td>
                    {tarih(t.teslim_tarihi)}
                    {t.odev && gecTeslimMi(t.teslim_tarihi, t.odev.son_teslim) && (
                      <span className="rozet-turuncu ml-2">Geç</span>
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
                  <td>{t.puan !== null ? <span className="rozet-yesil">{t.puan}</span> : <span className="rozet">—</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="bos">Teslim yok.</p>
        )}
      </section>
    </>
  );
}
