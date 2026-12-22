import { rolGerekli } from "@/lib/oturum";
import { adSoyad, ROL_ADLARI, ROLLER, tarih } from "@/lib/yardimcilar";
import { AksiyonFormu } from "@/components/AksiyonFormu";
import { rolDegistir } from "@/app/eylemler/kullanicilar";

export const metadata = { title: "Kullanıcılar · Ders Yönetim Sistemi" };

export default async function KullanicilarSayfasi() {
  const { supabase, kullaniciId } = await rolGerekli("yonetici");

  const { data: kullanicilar, error } = await supabase
    .from("kullanicilar")
    .select("id, ad, soyad, rol, olusturulma")
    .order("rol")
    .order("ad");

  return (
    <>
      <div>
        <h1 className="sayfa-baslik">Kullanıcılar</h1>
        <p className="alt-yazi">
          Bütün kullanıcılar adları ve rolleriyle. Rol değişikliği veritabanında yalnızca yöneticiye
          izin verilen bir işlemdir.
        </p>
      </div>
      <section className="kart overflow-x-auto">
        {error && <p className="mesaj-hata">Kullanıcılar yüklenemedi: {error.message}</p>}
        <table className="tablo">
          <thead>
            <tr>
              <th>Ad soyad</th>
              <th>Rol</th>
              <th>Hesap açılışı</th>
              <th className="w-96">Rolü değiştir</th>
            </tr>
          </thead>
          <tbody>
            {(kullanicilar ?? []).map((k) => (
              <tr key={k.id}>
                <td className="font-medium">
                  {adSoyad(k)}
                  {k.id === kullaniciId && <span className="rozet ml-2">Siz</span>}
                </td>
                <td>
                  <span className={k.rol === "yonetici" ? "rozet-mavi" : k.rol === "ogretmen" ? "rozet-yesil" : "rozet"}>
                    {ROL_ADLARI[k.rol]}
                  </span>
                </td>
                <td>{tarih(k.olusturulma)}</td>
                <td>
                  <AksiyonFormu aksiyon={rolDegistir} dugme="Kaydet" dugmeSinifi="dugme-ikincil" satirIci>
                    <input type="hidden" name="kullanici_id" value={k.id} />
                    {/* key: rol değişince kutu yeniden kurulur; yoksa form sıfırlanınca eski role döner. */}
                    <select key={k.rol} name="rol" defaultValue={k.rol} className="girdi !w-auto">
                      {ROLLER.map((r) => (
                        <option key={r} value={r}>
                          {ROL_ADLARI[r]}
                        </option>
                      ))}
                    </select>
                  </AksiyonFormu>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </>
  );
}
