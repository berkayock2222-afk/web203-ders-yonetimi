import Link from "next/link";
import { oturumuGetir } from "@/lib/oturum";
import { TESLIM_BUCKET } from "@/lib/supabase/ortam";
import { yoldanDosyaAdi } from "@/lib/dosya";
import { adSoyad, gecTeslimMi, suresiGectiMi, tarih } from "@/lib/yardimcilar";
import { AksiyonFormu } from "@/components/AksiyonFormu";
import { TeslimFormu } from "@/components/TeslimFormu";
import { DosyaYenidenYukle } from "@/components/DosyaYenidenYukle";
import { puanVer } from "@/app/eylemler/teslimler";

export const metadata = { title: "Ödev · Ders Yönetim Sistemi" };

export default async function OdevSayfasi({ params }: PageProps<"/odevler/[id]">) {
  const { id } = await params;
  const { supabase, profil, kullaniciId } = await oturumuGetir();

  // RLS: öğrenci yalnızca kayıtlı olduğu dersin ya da teslim yaptığı ödevi,
  // öğretmen yalnızca kendi dersinin ödevini, yönetici her ödevi görür.
  const { data: odev } = await supabase
    .from("odevler")
    .select("id, baslik, aciklama, son_teslim, olusturulma, ders:dersler(id, kod, ad, ogretmen_id)")
    .eq("id", id)
    .maybeSingle();

  if (!odev) {
    return (
      <div className="kart">
        <h1 className="sayfa-baslik">Ödev bulunamadı</h1>
        <p className="alt-yazi mt-2">
          Ödev mevcut değil ya da bu ödevi görme yetkiniz yok (ör. derse kayıtlı değilsiniz).
        </p>
        <p className="mt-3 text-sm">
          <Link href="/panel" className="baglanti">
            ← Panele dön
          </Link>
        </p>
      </div>
    );
  }

  const ogrenci = profil.rol === "ogrenci";
  const dersinOgretmeni = profil.rol === "ogretmen" && odev.ders?.ogretmen_id === kullaniciId;
  const yonetici = profil.rol === "yonetici";
  const sureDoldu = suresiGectiMi(odev.son_teslim);

  return (
    <>
      <div>
        <Link href={`/dersler/${odev.ders?.id}`} className="alt-yazi hover:underline">
          ← {odev.ders?.kod} · {odev.ders?.ad}
        </Link>
        <h1 className="sayfa-baslik mt-1">{odev.baslik}</h1>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <span className={sureDoldu ? "rozet-turuncu" : "rozet"}>
            Son teslim: {tarih(odev.son_teslim)}
          </span>
          {sureDoldu && <span className="alt-yazi">Süre doldu — geç teslim kabul edilir.</span>}
        </div>
      </div>

      {odev.aciklama && (
        <section className="kart">
          <h2 className="kart-baslik">Açıklama</h2>
          <p className="whitespace-pre-line text-sm text-slate-700">{odev.aciklama}</p>
        </section>
      )}

      {ogrenci && (
        <OgrenciBolumu
          supabase={supabase}
          kullaniciId={kullaniciId}
          odevId={odev.id}
          dersId={odev.ders?.id ?? ""}
          sonTeslim={odev.son_teslim}
        />
      )}

      {(dersinOgretmeni || yonetici) && (
        <TeslimListesi
          supabase={supabase}
          odevId={odev.id}
          sonTeslim={odev.son_teslim}
          puanlayabilir={dersinOgretmeni}
        />
      )}
    </>
  );
}

type Istemci = Awaited<ReturnType<typeof oturumuGetir>>["supabase"];

async function OgrenciBolumu({
  supabase,
  kullaniciId,
  odevId,
  dersId,
  sonTeslim,
}: {
  supabase: Istemci;
  kullaniciId: string;
  odevId: string;
  dersId: string;
  sonTeslim: string;
}) {
  const [{ data: teslim }, { data: kayit }] = await Promise.all([
    supabase
      .from("teslimler")
      .select("*")
      .eq("odev_id", odevId)
      .eq("ogrenci_id", kullaniciId)
      .maybeSingle(),
    supabase
      .from("kayitlar")
      .select("id")
      .eq("ders_id", dersId)
      .eq("ogrenci_id", kullaniciId)
      .maybeSingle(),
  ]);

  let dosyaVar = true;
  if (teslim?.dosya_yolu) {
    const { data } = await supabase.storage.from(TESLIM_BUCKET).exists(teslim.dosya_yolu);
    dosyaVar = Boolean(data);
  }

  return (
    <section className="kart">
      <h2 className="kart-baslik">Teslimim</h2>
      {teslim ? (
        <div className="grid gap-4">
          <dl className="grid gap-3 text-sm sm:grid-cols-3">
            <div>
              <dt className="alt-yazi">Teslim tarihi</dt>
              <dd className="font-medium">
                {tarih(teslim.teslim_tarihi)}{" "}
                {gecTeslimMi(teslim.teslim_tarihi, sonTeslim) && (
                  <span className="rozet-turuncu">Geç teslim</span>
                )}
              </dd>
            </div>
            <div>
              <dt className="alt-yazi">Puan</dt>
              <dd className="font-medium">
                {teslim.puan !== null ? (
                  <span className="rozet-yesil text-sm">{teslim.puan} / 100</span>
                ) : (
                  <span className="rozet">Henüz puanlanmadı</span>
                )}
              </dd>
            </div>
            <div>
              <dt className="alt-yazi">Puanlanma tarihi</dt>
              <dd className="font-medium">{tarih(teslim.puanlanma_tarihi)}</dd>
            </div>
          </dl>
          <TeslimIcerigi teslim={teslim} dosyaVar={dosyaVar} />
          {teslim.dosya_yolu && !dosyaVar && (
            <div className="mesaj-bilgi grid gap-2">
              <span>Teslim kaydınız var ancak dosyası yüklenmemiş. Dosyayı şimdi yükleyebilirsiniz:</span>
              <DosyaYenidenYukle dosyaYolu={teslim.dosya_yolu} />
            </div>
          )}
          <details className="rounded-lg border border-slate-200 p-3 text-sm">
            <summary className="cursor-pointer font-medium text-slate-700">
              Bu ödeve yeniden teslim yapmayı dene
            </summary>
            <p className="alt-yazi my-2">
              Aynı ödeve ikinci teslim veritabanındaki benzersizlik kısıtıyla reddedilir.
            </p>
            <TeslimFormu odevId={odevId} ogrenciId={kullaniciId} />
          </details>
        </div>
      ) : kayit ? (
        <TeslimFormu odevId={odevId} ogrenciId={kullaniciId} />
      ) : (
        <p className="mesaj-bilgi">
          Bu derse kayıtlı olmadığınız için bu ödeve teslim yapamazsınız.
        </p>
      )}
    </section>
  );
}

function TeslimIcerigi({
  teslim,
  dosyaVar = true,
}: {
  teslim: { metin: string | null; baglanti: string | null; dosya_yolu: string | null };
  dosyaVar?: boolean;
}) {
  return (
    <div className="grid gap-2 text-sm">
      {teslim.metin && (
        <p className="whitespace-pre-line rounded-lg bg-slate-50 p-3 text-slate-800">{teslim.metin}</p>
      )}
      {teslim.baglanti && (
        <p>
          Bağlantı:{" "}
          <a href={teslim.baglanti} target="_blank" rel="noopener noreferrer" className="baglanti break-all">
            {teslim.baglanti}
          </a>
        </p>
      )}
      {teslim.dosya_yolu && dosyaVar && (
        <p>
          Dosya:{" "}
          <a
            href={`/dosya?yol=${encodeURIComponent(teslim.dosya_yolu)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="baglanti"
          >
            {yoldanDosyaAdi(teslim.dosya_yolu)}
          </a>
        </p>
      )}
    </div>
  );
}

async function TeslimListesi({
  supabase,
  odevId,
  sonTeslim,
  puanlayabilir,
}: {
  supabase: Istemci;
  odevId: string;
  sonTeslim: string;
  puanlayabilir: boolean;
}) {
  const { data: teslimler } = await supabase
    .from("teslimler")
    .select("*, ogrenci:kullanicilar(ad, soyad)")
    .eq("odev_id", odevId)
    .order("teslim_tarihi");

  return (
    <section className="kart overflow-x-auto">
      <h2 className="kart-baslik">Teslimler ({teslimler?.length ?? 0})</h2>
      {teslimler?.length ? (
        <table className="tablo">
          <thead>
            <tr>
              <th>Öğrenci</th>
              <th>Teslim</th>
              <th>Tarih</th>
              <th className="w-72">Puan</th>
            </tr>
          </thead>
          <tbody>
            {teslimler.map((t) => (
              <tr key={t.id}>
                <td className="font-medium">{adSoyad(t.ogrenci)}</td>
                <td className="max-w-md">
                  <TeslimIcerigi teslim={t} />
                </td>
                <td>
                  {tarih(t.teslim_tarihi)}
                  {gecTeslimMi(t.teslim_tarihi, sonTeslim) && (
                    <div>
                      <span className="rozet-turuncu mt-1">Geç teslim</span>
                    </div>
                  )}
                </td>
                <td>
                  {puanlayabilir ? (
                    <AksiyonFormu aksiyon={puanVer} dugme="Kaydet" dugmeSinifi="dugme-ikincil" satirIci>
                      <input type="hidden" name="teslim_id" value={t.id} />
                      <input
                        name="puan"
                        type="number"
                        step="0.01"
                        min={0}
                        max={100}
                        required
                        defaultValue={t.puan ?? ""}
                        placeholder="0–100"
                        className="girdi !w-24"
                      />
                    </AksiyonFormu>
                  ) : t.puan !== null ? (
                    <span className="rozet-yesil">{t.puan}</span>
                  ) : (
                    <span className="rozet">Puanlanmadı</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <p className="bos">Bu ödeve henüz teslim yapılmadı.</p>
      )}
    </section>
  );
}
