import Link from "next/link";
import { oturumuGetir } from "@/lib/oturum";
import { adSoyad, ROL_ADLARI, suresiGectiMi, tarih } from "@/lib/yardimcilar";

export const metadata = { title: "Panel · Ders Yönetim Sistemi" };

export default async function PanelSayfasi({ searchParams }: PageProps<"/panel">) {
  const { hata } = await searchParams;
  const { supabase, profil, eposta, kullaniciId } = await oturumuGetir();

  return (
    <>
      {hata === "yetki" && (
        <p className="mesaj-hata">Bu sayfayı görüntüleme yetkiniz yok.</p>
      )}
      <section className="kart">
        <p className="alt-yazi">Hoş geldiniz</p>
        <h1 className="sayfa-baslik">
          {profil.ad} {profil.soyad}
        </h1>
        <dl className="mt-3 grid gap-x-8 gap-y-1 text-sm sm:grid-cols-3">
          <div>
            <dt className="alt-yazi">Rol</dt>
            <dd className="font-medium">{ROL_ADLARI[profil.rol]}</dd>
          </div>
          <div>
            <dt className="alt-yazi">E-posta</dt>
            <dd className="font-medium">{eposta || "—"}</dd>
          </div>
          <div>
            <dt className="alt-yazi">Hesap açılış tarihi</dt>
            <dd className="font-medium">{tarih(profil.olusturulma)}</dd>
          </div>
        </dl>
      </section>

      {profil.rol === "ogrenci" && <OgrenciOzeti supabase={supabase} kullaniciId={kullaniciId} />}
      {profil.rol === "ogretmen" && <OgretmenOzeti supabase={supabase} kullaniciId={kullaniciId} />}
      {profil.rol === "yonetici" && <YoneticiOzeti supabase={supabase} />}
    </>
  );
}

type Istemci = Awaited<ReturnType<typeof oturumuGetir>>["supabase"];

async function OgrenciOzeti({ supabase, kullaniciId }: { supabase: Istemci; kullaniciId: string }) {
  const [{ data: kayitlar }, { data: teslimler }] = await Promise.all([
    supabase
      .from("kayitlar")
      .select("ders_id, ders:dersler(id, kod, ad, odevler(id, baslik, son_teslim))")
      .eq("ogrenci_id", kullaniciId),
    supabase.from("teslimler").select("odev_id, puan").eq("ogrenci_id", kullaniciId),
  ]);

  const teslimEdilen = new Set((teslimler ?? []).map((t) => t.odev_id));
  const bekleyenOdevler = (kayitlar ?? [])
    .flatMap((k) =>
      (k.ders?.odevler ?? []).map((o) => ({ ...o, dersKod: k.ders?.kod ?? "" })),
    )
    .filter((o) => !teslimEdilen.has(o.id))
    .sort((a, b) => a.son_teslim.localeCompare(b.son_teslim));

  return (
    <div className="grid gap-6 md:grid-cols-2">
      <section className="kart">
        <h2 className="kart-baslik">Kayıtlı olduğum dersler ({kayitlar?.length ?? 0})</h2>
        {kayitlar?.length ? (
          <ul className="grid gap-2">
            {kayitlar.map((k) => (
              <li key={k.ders_id}>
                <Link href={`/dersler/${k.ders_id}`} className="baglanti">
                  {k.ders?.kod} – {k.ders?.ad}
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="bos">
            Henüz bir derse kayıtlı değilsiniz.{" "}
            <Link href="/dersler" className="baglanti">
              Derslere göz atın
            </Link>
          </p>
        )}
      </section>
      <section className="kart">
        <h2 className="kart-baslik">Teslim etmediğim ödevler ({bekleyenOdevler.length})</h2>
        {bekleyenOdevler.length ? (
          <ul className="grid gap-2">
            {bekleyenOdevler.map((o) => (
              <li key={o.id} className="flex flex-wrap items-center justify-between gap-2">
                <Link href={`/odevler/${o.id}`} className="baglanti">
                  {o.dersKod} · {o.baslik}
                </Link>
                <span className={suresiGectiMi(o.son_teslim) ? "rozet-turuncu" : "rozet"}>
                  Son: {tarih(o.son_teslim)}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="bos">Bekleyen ödeviniz yok.</p>
        )}
        <p className="mt-3 text-sm">
          <Link href="/teslimlerim" className="baglanti">
            Teslimlerim ve puanlarım →
          </Link>
        </p>
      </section>
    </div>
  );
}

async function OgretmenOzeti({ supabase, kullaniciId }: { supabase: Istemci; kullaniciId: string }) {
  const { data: dersler } = await supabase
    .from("dersler")
    .select("id, kod, ad, kayitlar(count), odevler(count)")
    .eq("ogretmen_id", kullaniciId)
    .order("kod");

  return (
    <section className="kart">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="kart-baslik !mb-0">Verdiğim dersler ({dersler?.length ?? 0})</h2>
        <Link href="/dersler#ders-ac" className="dugme">
          Yeni ders aç
        </Link>
      </div>
      {dersler?.length ? (
        <table className="tablo">
          <thead>
            <tr>
              <th>Ders</th>
              <th>Kayıtlı öğrenci</th>
              <th>Ödev</th>
            </tr>
          </thead>
          <tbody>
            {dersler.map((d) => (
              <tr key={d.id}>
                <td>
                  <Link href={`/dersler/${d.id}`} className="baglanti">
                    {d.kod} – {d.ad}
                  </Link>
                </td>
                <td>{d.kayitlar?.[0]?.count ?? 0}</td>
                <td>{d.odevler?.[0]?.count ?? 0}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <p className="bos">Henüz size atanmış bir ders yok.</p>
      )}
    </section>
  );
}

async function YoneticiOzeti({ supabase }: { supabase: Istemci }) {
  const sayim = (tablo: "kullanicilar" | "dersler" | "kayitlar" | "odevler" | "teslimler") =>
    supabase.from(tablo).select("*", { count: "exact", head: true });

  const [kullanicilar, dersler, kayitlar, odevler, teslimler, sonKullanicilar] = await Promise.all([
    sayim("kullanicilar"),
    sayim("dersler"),
    sayim("kayitlar"),
    sayim("odevler"),
    sayim("teslimler"),
    supabase
      .from("kullanicilar")
      .select("id, ad, soyad, rol, olusturulma")
      .order("olusturulma", { ascending: false })
      .limit(5),
  ]);

  const kutular = [
    { ad: "Kullanıcı", sayi: kullanicilar.count, href: "/yonetim/kullanicilar" },
    { ad: "Ders", sayi: dersler.count, href: "/yonetim#dersler" },
    { ad: "Ders kaydı", sayi: kayitlar.count, href: "/yonetim#kayitlar" },
    { ad: "Ödev", sayi: odevler.count, href: "/yonetim#odevler" },
    { ad: "Teslim", sayi: teslimler.count, href: "/yonetim#teslimler" },
  ];

  return (
    <>
      <section className="grid gap-4 sm:grid-cols-3 lg:grid-cols-5">
        {kutular.map((k) => (
          <Link key={k.ad} href={k.href} className="kart transition hover:border-indigo-300">
            <div className="text-3xl font-bold text-slate-900">{k.sayi ?? 0}</div>
            <div className="alt-yazi">{k.ad}</div>
          </Link>
        ))}
      </section>
      <section className="kart">
        <h2 className="kart-baslik">Son açılan hesaplar</h2>
        <ul className="grid gap-2 text-sm">
          {(sonKullanicilar.data ?? []).map((k) => (
            <li key={k.id} className="flex flex-wrap items-center gap-2">
              <span className="font-medium">{adSoyad(k)}</span>
              <span className="rozet">{ROL_ADLARI[k.rol]}</span>
              <span className="alt-yazi">{tarih(k.olusturulma)}</span>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
