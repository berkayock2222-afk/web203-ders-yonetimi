import Link from "next/link";
import { oturumuGetir } from "@/lib/oturum";
import { adSoyad, suresiGectiMi, tarih } from "@/lib/yardimcilar";
import { AksiyonFormu } from "@/components/AksiyonFormu";
import { dersGuncelle, ogretmenAta } from "@/app/eylemler/dersler";
import { derseKaydol, kayitSil, ogrenciKaydet } from "@/app/eylemler/kayitlar";
import { odevEkle } from "@/app/eylemler/odevler";

export const metadata = { title: "Ders · Ders Yönetim Sistemi" };

export default async function DersSayfasi({ params }: PageProps<"/dersler/[id]">) {
  const { id } = await params;
  const { supabase, profil, kullaniciId } = await oturumuGetir();

  const { data: ders } = await supabase
    .from("dersler")
    .select("id, kod, ad, aciklama, ogretmen_id, olusturulma, ogretmen:kullanicilar(ad, soyad)")
    .eq("id", id)
    .maybeSingle();

  if (!ders) {
    return (
      <div className="kart">
        <h1 className="sayfa-baslik">Ders bulunamadı</h1>
        <p className="alt-yazi mt-2">
          <Link href="/dersler" className="baglanti">
            ← Bütün dersler
          </Link>
        </p>
      </div>
    );
  }

  const yonetici = profil.rol === "yonetici";
  const dersinOgretmeni = profil.rol === "ogretmen" && ders.ogretmen_id === kullaniciId;
  const ogrenci = profil.rol === "ogrenci";

  // Bu sorgular RLS'e tabidir: her kullanıcı yalnızca görme yetkisi olan satırları alır.
  const [{ data: kayitlar }, { data: odevler }, { data: teslimlerim }] = await Promise.all([
    supabase
      .from("kayitlar")
      .select("id, kayit_tarihi, ogrenci_id, ogrenci:kullanicilar(ad, soyad)")
      .eq("ders_id", id)
      .order("kayit_tarihi"),
    supabase
      .from("odevler")
      .select("id, baslik, aciklama, son_teslim, teslimler(count)")
      .eq("ders_id", id)
      .order("son_teslim"),
    ogrenci
      ? supabase.from("teslimler").select("odev_id, puan").eq("ogrenci_id", kullaniciId)
      : Promise.resolve({ data: [] as { odev_id: string; puan: number | null }[] }),
  ]);

  const kayitliyim = ogrenci && (kayitlar ?? []).some((k) => k.ogrenci_id === kullaniciId);
  const teslimHaritasi = new Map((teslimlerim ?? []).map((t) => [t.odev_id, t]));

  const [{ data: ogretmenler }, { data: ogrenciler }] = await Promise.all([
    yonetici
      ? supabase.from("kullanicilar").select("id, ad, soyad").eq("rol", "ogretmen").order("ad")
      : Promise.resolve({ data: [] as { id: string; ad: string; soyad: string }[] }),
    yonetici
      ? supabase.from("kullanicilar").select("id, ad, soyad").eq("rol", "ogrenci").order("ad")
      : Promise.resolve({ data: [] as { id: string; ad: string; soyad: string }[] }),
  ]);
  const kayitliOgrenciler = new Set((kayitlar ?? []).map((k) => k.ogrenci_id));
  const eklenebilirOgrenciler = (ogrenciler ?? []).filter((o) => !kayitliOgrenciler.has(o.id));

  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <Link href="/dersler" className="alt-yazi hover:underline">
            ← Bütün dersler
          </Link>
          <h1 className="sayfa-baslik mt-1">
            <span className="font-mono text-indigo-600">{ders.kod}</span> · {ders.ad}
          </h1>
          <p className="alt-yazi mt-1">Öğretmen: {adSoyad(ders.ogretmen)}</p>
        </div>
        {ogrenci && (
          <div className="flex flex-col items-end gap-2">
            {kayitliyim ? (
              <span className="rozet-yesil">Bu derse kayıtlısınız</span>
            ) : (
              <span className="rozet">Bu derse kayıtlı değilsiniz</span>
            )}
            <AksiyonFormu aksiyon={derseKaydol} dugme="Derse kaydol" satirIci>
              <input type="hidden" name="ders_id" value={ders.id} />
            </AksiyonFormu>
          </div>
        )}
      </div>

      {ders.aciklama && (
        <section className="kart">
          <h2 className="kart-baslik">Açıklama</h2>
          <p className="whitespace-pre-line text-sm text-slate-700">{ders.aciklama}</p>
        </section>
      )}

      {(dersinOgretmeni || yonetici) && (
        <div className="grid gap-6 md:grid-cols-2">
          <section className="kart">
            <h2 className="kart-baslik">Ders bilgilerini güncelle</h2>
            <AksiyonFormu aksiyon={dersGuncelle} dugme="Kaydet">
              <input type="hidden" name="id" value={ders.id} />
              <label className="alan">
                <span>Ders kodu</span>
                <input name="kod" required maxLength={20} defaultValue={ders.kod} className="girdi" />
              </label>
              <label className="alan">
                <span>Ders adı</span>
                <input name="ad" required maxLength={200} defaultValue={ders.ad} className="girdi" />
              </label>
              <label className="alan">
                <span>Açıklama</span>
                <textarea
                  name="aciklama"
                  rows={3}
                  defaultValue={ders.aciklama ?? ""}
                  className="girdi"
                />
              </label>
              {dersinOgretmeni && (
                <p className="alt-yazi">Dersin öğretmenini yalnızca yönetici değiştirebilir.</p>
              )}
            </AksiyonFormu>
          </section>

          {yonetici && (
            <section className="kart">
              <h2 className="kart-baslik">Öğretmen ata</h2>
              <AksiyonFormu aksiyon={ogretmenAta} dugme="Öğretmeni değiştir">
                <input type="hidden" name="id" value={ders.id} />
                <label className="alan">
                  <span>Öğretmen</span>
                  {/* key: öğretmen değişince kutu yeniden kurulur; yoksa form sıfırlanınca eskisine döner. */}
                  <select
                    key={ders.ogretmen_id}
                    name="ogretmen_id"
                    defaultValue={ders.ogretmen_id}
                    className="girdi"
                  >
                    {ogretmenler?.map((o) => (
                      <option key={o.id} value={o.id}>
                        {adSoyad(o)}
                      </option>
                    ))}
                  </select>
                </label>
                <p className="alt-yazi">
                  Ders üzerindeki öğretmen yetkileri o anda derse atanmış öğretmene aittir.
                </p>
              </AksiyonFormu>
            </section>
          )}
        </div>
      )}

      {(dersinOgretmeni || yonetici) && (
        <section className="kart overflow-x-auto">
          <h2 className="kart-baslik">Kayıtlı öğrenciler ({kayitlar?.length ?? 0})</h2>
          {yonetici && (
            <div className="mb-4">
              {eklenebilirOgrenciler.length ? (
                <AksiyonFormu aksiyon={ogrenciKaydet} dugme="Derse kaydet" satirIci>
                  <input type="hidden" name="ders_id" value={ders.id} />
                  <select name="ogrenci_id" required defaultValue="" className="girdi !w-auto">
                    <option value="" disabled>
                      Öğrenci seçin
                    </option>
                    {eklenebilirOgrenciler.map((o) => (
                      <option key={o.id} value={o.id}>
                        {adSoyad(o)}
                      </option>
                    ))}
                  </select>
                </AksiyonFormu>
              ) : (
                <p className="alt-yazi">Kaydedilebilecek başka öğrenci yok.</p>
              )}
            </div>
          )}
          {kayitlar?.length ? (
            <table className="tablo">
              <thead>
                <tr>
                  <th>Öğrenci</th>
                  <th>Kayıt tarihi</th>
                  {yonetici && <th className="w-40">İşlem</th>}
                </tr>
              </thead>
              <tbody>
                {kayitlar.map((k) => (
                  <tr key={k.id}>
                    <td>{adSoyad(k.ogrenci)}</td>
                    <td>{tarih(k.kayit_tarihi)}</td>
                    {yonetici && (
                      <td>
                        <AksiyonFormu
                          aksiyon={kayitSil}
                          dugme="Kaydı sil"
                          dugmeSinifi="dugme-tehlike"
                          onayMetni={`${adSoyad(k.ogrenci)} adlı öğrencinin bu dersteki kaydı silinsin mi?`}
                          satirIci
                        >
                          <input type="hidden" name="kayit_id" value={k.id} />
                        </AksiyonFormu>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p className="bos">Bu derse kayıtlı öğrenci yok.</p>
          )}
        </section>
      )}

      {dersinOgretmeni && (
        <section className="kart">
          <h2 className="kart-baslik">Ödev ekle</h2>
          <AksiyonFormu aksiyon={odevEkle} dugme="Ödevi ekle">
            <input type="hidden" name="ders_id" value={ders.id} />
            <div className="grid gap-3 sm:grid-cols-[1fr_16rem]">
              <label className="alan">
                <span>Başlık</span>
                <input name="baslik" required maxLength={200} className="girdi" />
              </label>
              <label className="alan">
                <span>Son teslim tarihi (Türkiye saati)</span>
                <input name="son_teslim" type="datetime-local" required className="girdi" />
              </label>
            </div>
            <label className="alan">
              <span>Açıklama</span>
              <textarea name="aciklama" rows={3} className="girdi" />
            </label>
          </AksiyonFormu>
        </section>
      )}

      <section className="kart overflow-x-auto">
        <h2 className="kart-baslik">
          {ogrenci && !kayitliyim ? "Teslim yaptığınız ödevler" : "Ödevler"} ({odevler?.length ?? 0})
        </h2>
        {ogrenci && !kayitliyim && (
          <p className="mesaj-bilgi mb-3">
            Bu derse kayıtlı olmadığınız için dersin ödevlerini göremezsiniz. Yalnızca daha önce
            teslim yaptığınız ödevler listelenir.
          </p>
        )}
        {profil.rol === "ogretmen" && !dersinOgretmeni && (
          <p className="mesaj-bilgi mb-3">
            Bu dersin öğretmeni olmadığınız için ödevlerini ve kayıtlarını göremezsiniz.
          </p>
        )}
        {odevler?.length ? (
          <table className="tablo">
            <thead>
              <tr>
                <th>Ödev</th>
                <th>Son teslim</th>
                <th>{ogrenci ? "Durumum" : "Teslim sayısı"}</th>
              </tr>
            </thead>
            <tbody>
              {odevler.map((o) => {
                const teslim = teslimHaritasi.get(o.id);
                return (
                  <tr key={o.id}>
                    <td>
                      <Link href={`/odevler/${o.id}`} className="baglanti">
                        {o.baslik}
                      </Link>
                      {o.aciklama && <p className="alt-yazi line-clamp-2">{o.aciklama}</p>}
                    </td>
                    <td>
                      <span className={suresiGectiMi(o.son_teslim) ? "rozet-turuncu" : "rozet"}>
                        {tarih(o.son_teslim)}
                      </span>
                    </td>
                    <td>
                      {ogrenci ? (
                        teslim ? (
                          teslim.puan !== null ? (
                            <span className="rozet-yesil">Puan: {teslim.puan}</span>
                          ) : (
                            <span className="rozet-mavi">Teslim edildi</span>
                          )
                        ) : (
                          <span className="rozet">Teslim edilmedi</span>
                        )
                      ) : (
                        <span>{o.teslimler?.[0]?.count ?? 0}</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        ) : (
          (dersinOgretmeni || yonetici || kayitliyim) && (
            <p className="bos">Bu derse henüz ödev eklenmedi.</p>
          )
        )}
      </section>
    </>
  );
}
