import Link from "next/link";
import { oturumuGetir } from "@/lib/oturum";
import { adSoyad } from "@/lib/yardimcilar";
import { AksiyonFormu } from "@/components/AksiyonFormu";
import { dersAc } from "@/app/eylemler/dersler";
import { derseKaydol } from "@/app/eylemler/kayitlar";

export const metadata = { title: "Bütün dersler · Ders Yönetim Sistemi" };

export default async function DerslerSayfasi() {
  const { supabase, profil, kullaniciId } = await oturumuGetir();

  const [{ data: dersler, error }, { data: kayitlarim }, { data: ogretmenler }] = await Promise.all([
    supabase
      .from("dersler")
      .select("id, kod, ad, aciklama, ogretmen_id, ogretmen:kullanicilar(ad, soyad)")
      .order("kod"),
    profil.rol === "ogrenci"
      ? supabase.from("kayitlar").select("ders_id").eq("ogrenci_id", kullaniciId)
      : Promise.resolve({ data: [] as { ders_id: string }[] }),
    profil.rol === "yonetici"
      ? supabase.from("kullanicilar").select("id, ad, soyad").eq("rol", "ogretmen").order("ad")
      : Promise.resolve({ data: [] as { id: string; ad: string; soyad: string }[] }),
  ]);

  const kayitliDersler = new Set((kayitlarim ?? []).map((k) => k.ders_id));

  return (
    <>
      <div>
        <h1 className="sayfa-baslik">Bütün dersler</h1>
        <p className="alt-yazi">Sistemdeki bütün dersler ve dersi veren öğretmenler.</p>
      </div>

      {(profil.rol === "ogretmen" || profil.rol === "yonetici") && (
        <section id="ders-ac" className="kart">
          <h2 className="kart-baslik">Yeni ders aç</h2>
          {profil.rol === "yonetici" && !ogretmenler?.length ? (
            <p className="mesaj-bilgi">
              Ders açmak için önce bir kullanıcıya öğretmen rolü verin (
              <Link href="/yonetim/kullanicilar" className="baglanti">
                Kullanıcılar
              </Link>
              ).
            </p>
          ) : (
            <AksiyonFormu aksiyon={dersAc} dugme="Dersi aç">
              <div className="grid gap-3 sm:grid-cols-[10rem_1fr]">
                <label className="alan">
                  <span>Ders kodu</span>
                  <input name="kod" required maxLength={20} placeholder="WEB203" className="girdi" />
                </label>
                <label className="alan">
                  <span>Ders adı</span>
                  <input
                    name="ad"
                    required
                    maxLength={200}
                    placeholder="Veritabanı Yönetim Sistemleri"
                    className="girdi"
                  />
                </label>
              </div>
              <label className="alan">
                <span>Açıklama</span>
                <textarea name="aciklama" rows={2} className="girdi" />
              </label>
              {profil.rol === "yonetici" ? (
                <label className="alan">
                  <span>Öğretmen</span>
                  <select name="ogretmen_id" required className="girdi" defaultValue="">
                    <option value="" disabled>
                      Öğretmen seçin
                    </option>
                    {ogretmenler?.map((o) => (
                      <option key={o.id} value={o.id}>
                        {adSoyad(o)}
                      </option>
                    ))}
                  </select>
                </label>
              ) : (
                <p className="alt-yazi">Ders sizin adınıza açılacak.</p>
              )}
            </AksiyonFormu>
          )}
        </section>
      )}

      <section className="kart overflow-x-auto">
        {error && <p className="mesaj-hata">Dersler yüklenemedi: {error.message}</p>}
        {dersler?.length ? (
          <table className="tablo">
            <thead>
              <tr>
                <th>Kod</th>
                <th>Ders</th>
                <th>Öğretmen</th>
                <th className="w-64">Durum</th>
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
                    {d.aciklama && <p className="alt-yazi line-clamp-2">{d.aciklama}</p>}
                  </td>
                  <td>{adSoyad(d.ogretmen)}</td>
                  <td>
                    {profil.rol === "ogrenci" && (
                      // Kayıtlı olunan derste de düğme durur: ikinci kayıt isteği
                      // veritabanındaki UNIQUE kısıtıyla reddedilir ve nedeni gösterilir.
                      <AksiyonFormu
                        aksiyon={derseKaydol}
                        dugme="Derse kaydol"
                        dugmeSinifi="dugme-ikincil"
                        satirIci
                      >
                        <input type="hidden" name="ders_id" value={d.id} />
                        {kayitliDersler.has(d.id) && (
                          <span className="rozet-yesil">Kayıtlısınız</span>
                        )}
                      </AksiyonFormu>
                    )}
                    {profil.rol === "ogretmen" && d.ogretmen_id === kullaniciId && (
                      <span className="rozet-mavi">Sizin dersiniz</span>
                    )}
                    {profil.rol === "yonetici" && (
                      <Link href={`/dersler/${d.id}`} className="dugme-ikincil">
                        Yönet
                      </Link>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="bos">Henüz açılmış bir ders yok.</p>
        )}
      </section>
    </>
  );
}
