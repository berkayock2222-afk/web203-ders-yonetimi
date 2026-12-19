// =====================================================================
// Erişim kuralları ve veritabanı kısıtları testi
// ---------------------------------------------------------------------
// Uygulamayı atlayarak Supabase'e DOĞRUDAN (yayımlanabilir anahtar + kullanıcı
// oturumu ile) istek gönderir ve proje belgesindeki her kuralın veritabanında
// uygulandığını doğrular.
//
// Ön koşul: aşağıdaki test hesapları var ve test.yonetici@example.com yönetici.
// Çalıştırma: node --env-file=.env.local --env-file=.env.test.local scripts/erisim-testi.mjs
// =====================================================================
import { createClient } from "@supabase/supabase-js";

const URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const ANAHTAR = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const SIFRE = process.env.TEST_SIFRESI;
const BUCKET = "teslim-dosyalari";
if (!URL || !ANAHTAR || !SIFRE) {
  console.error("NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ve TEST_SIFRESI gerekli.");
  process.exit(1);
}

const istemci = () =>
  createClient(URL, ANAHTAR, { auth: { persistSession: false, autoRefreshToken: false } });

let gecen = 0;
let kalan = 0;
const sonuclar = [];
function kontrol(ad, kosul, ayrinti = "") {
  if (kosul) gecen++;
  else kalan++;
  sonuclar.push(`${kosul ? "GEÇTİ " : "KALDI "} ${ad}${!kosul && ayrinti ? `  →  ${ayrinti}` : ""}`);
}
const reddedildi = (r) => Boolean(r.error) || (Array.isArray(r.data) && r.data.length === 0);
const hataKodu = (r) => r.error?.code ?? "";
const ozet = (r) => (r.error ? `${r.error.code} ${r.error.message}` : JSON.stringify(r.data)?.slice(0, 160));

async function oturumAc(eposta) {
  const s = istemci();
  const { data, error } = await s.auth.signInWithPassword({ email: eposta, password: SIFRE });
  if (error) throw new Error(`${eposta} oturum açamadı: ${error.message}`);
  return { s, id: data.user.id };
}

const benzersiz = Date.now().toString(36).toUpperCase().slice(-5);

async function main() {
  const anon = istemci();
  const o1 = await oturumAc("test.ogrenci1@example.com");
  const o2 = await oturumAc("test.ogrenci2@example.com");
  const o3 = await oturumAc("test.ogrenci3@example.com");
  const t1 = await oturumAc("test.ogretmen1@example.com");
  const t2 = await oturumAc("test.ogretmen2@example.com");
  const y = await oturumAc("test.yonetici@example.com");

  // ---------------------------------------------------------------- 2.1 / profil
  {
    const r = await o1.s.from("kullanicilar").select("rol").eq("id", o1.id).single();
    kontrol("2.1.2 Yeni hesap kullanicilar tablosunda 'ogrenci' rolüyle oluşturulmuş", r.data?.rol === "ogrenci", ozet(r));
  }

  // ---------------------------------------------------------------- Oturumsuz erişim
  for (const tablo of ["kullanicilar", "dersler", "kayitlar", "odevler", "teslimler"]) {
    const r = await anon.from(tablo).select("*");
    kontrol(`Oturumsuz kullanıcı ${tablo} tablosunu okuyamaz`, reddedildi(r), ozet(r));
  }
  {
    const r = await anon.from("dersler").insert({ kod: "X", ad: "X", ogretmen_id: t1.id });
    kontrol("Oturumsuz kullanıcı ders ekleyemez", Boolean(r.error), ozet(r));
  }

  // ---------------------------------------------------------------- Rol değişikliği
  {
    const r = await o1.s.from("kullanicilar").update({ rol: "yonetici" }).eq("id", o1.id).select();
    kontrol("Öğrenci kendi rolünü değiştiremez", reddedildi(r), ozet(r));
  }
  {
    const r1 = await y.s.from("kullanicilar").update({ rol: "ogretmen" }).eq("id", t1.id).select();
    const r2 = await y.s.from("kullanicilar").update({ rol: "ogretmen" }).eq("id", t2.id).select();
    kontrol("2.2.1 Yönetici kullanıcı rolünü değiştirebilir (öğretmen ataması)", !r1.error && r1.data?.length === 1 && !r2.error && r2.data?.length === 1, ozet(r1) + ozet(r2));
  }
  {
    const r = await t1.s.from("kullanicilar").update({ rol: "yonetici" }).eq("id", t1.id).select();
    kontrol("Öğretmen kendi rolünü değiştiremez", reddedildi(r), ozet(r));
  }
  {
    const r = await t1.s.from("kullanicilar").update({ ad: "Hack" }).eq("id", t1.id).select();
    kontrol("Kullanıcı rol dışındaki profil alanını değiştiremez (yalnızca rol güncellenebilir)", reddedildi(r), ozet(r));
  }
  {
    const r = await y.s.from("kullanicilar").update({ rol: "ogrenci" }).eq("id", y.id).select();
    kontrol("Son yönetici kendi yöneticiliğini kaldıramaz", reddedildi(r), ozet(r));
  }

  // ---------------------------------------------------------------- Dersler
  let d1, d2, d3;
  {
    const r = await t1.s.from("dersler").insert({ kod: `T1-${benzersiz}`, ad: "Test Dersi 1", ogretmen_id: t1.id }).select().single();
    d1 = r.data;
    kontrol("2.3.2 Öğretmen kendi adına ders açabilir", !r.error && d1?.ogretmen_id === t1.id, ozet(r));
  }
  {
    const r = await t1.s.from("dersler").insert({ kod: `X1-${benzersiz}`, ad: "Başkası adına", ogretmen_id: t2.id }).select();
    kontrol("Öğretmen başka öğretmen adına ders açamaz", reddedildi(r), ozet(r));
  }
  {
    const r = await o1.s.from("dersler").insert({ kod: `X2-${benzersiz}`, ad: "Öğrenci dersi", ogretmen_id: o1.id }).select();
    kontrol("Öğrenci ders açamaz", reddedildi(r), ozet(r));
  }
  {
    const r = await y.s.from("dersler").insert({ kod: `T2-${benzersiz}`, ad: "Test Dersi 2", ogretmen_id: t2.id }).select().single();
    d2 = r.data;
    kontrol("2.3.3 Yönetici ders açıp öğretmen rolündeki kullanıcıyı atayabilir", !r.error && d2?.ogretmen_id === t2.id, ozet(r));
  }
  {
    const r = await y.s.from("dersler").insert({ kod: `X3-${benzersiz}`, ad: "Öğrenci öğretmen", ogretmen_id: o1.id }).select();
    kontrol("Derse öğretmen rolünde olmayan kullanıcı atanamaz", reddedildi(r), ozet(r));
  }
  {
    const r = await y.s.from("dersler").insert({ kod: `X4-${benzersiz}`, ad: "Öğretmensiz" }).select();
    kontrol("Kısıt 1: Her dersin bir öğretmeni olmalı (öğretmensiz ders reddedilir)", reddedildi(r), ozet(r));
  }
  {
    const r = await y.s.from("dersler").insert({ kod: `T3-${benzersiz}`, ad: "Test Dersi 3 (geç teslim)", ogretmen_id: t1.id }).select().single();
    d3 = r.data;
  }
  {
    const r = await o1.s.from("dersler").select("id, kod, ogretmen:kullanicilar(ad, soyad)").in("id", [d1.id, d2.id, d3.id]);
    kontrol("2.3.1 Öğrenci bütün dersleri öğretmen adıyla görür", r.data?.length === 3 && r.data.every((d) => d.ogretmen?.ad), ozet(r));
  }
  {
    const r = await t1.s.from("dersler").update({ ad: "Test Dersi 1 (güncel)" }).eq("id", d1.id).select();
    kontrol("2.3.2 Öğretmen kendi dersinin bilgilerini günceller", !r.error && r.data?.length === 1, ozet(r));
  }
  {
    const r = await t1.s.from("dersler").update({ ogretmen_id: t2.id }).eq("id", d1.id).select();
    kontrol("Öğretmen kendi dersinin öğretmenini değiştiremez", reddedildi(r), ozet(r));
  }
  {
    const r = await t2.s.from("dersler").update({ ad: "Ele geçirildi" }).eq("id", d1.id).select();
    kontrol("Öğretmen başkasının dersini güncelleyemez", reddedildi(r), ozet(r));
  }
  {
    const r = await o1.s.from("dersler").update({ ad: "Öğrenci" }).eq("id", d1.id).select();
    kontrol("Öğrenci dersi güncelleyemez", reddedildi(r), ozet(r));
  }
  {
    const r = await y.s.from("dersler").delete().eq("id", d1.id).select();
    kontrol("Tabloda izin verilmeyen işlem (ders silme) reddedilir", reddedildi(r), ozet(r));
  }
  {
    // Öğretmen değişikliği: yetkiler o anda atanmış öğretmene geçer.
    const r1 = await y.s.from("dersler").update({ ogretmen_id: t2.id }).eq("id", d1.id).select();
    const r2 = await t1.s.from("dersler").update({ aciklama: "eski öğretmen" }).eq("id", d1.id).select();
    const r3 = await t2.s.from("dersler").update({ aciklama: "yeni öğretmen" }).eq("id", d1.id).select();
    const r4 = await y.s.from("dersler").update({ ogretmen_id: t1.id, aciklama: null }).eq("id", d1.id).select();
    kontrol("2.3.3 Yönetici dersin öğretmenini değiştirir", !r1.error && r1.data?.length === 1, ozet(r1));
    kontrol("2.3.3 Öğretmen yetkileri o anda atanmış öğretmene aittir", reddedildi(r2) && r3.data?.length === 1, ozet(r2) + ozet(r3));
    kontrol("Yönetici öğretmeni geri atar", r4.data?.length === 1, ozet(r4));
  }
  {
    const r = await y.s.from("kullanicilar").update({ rol: "ogrenci" }).eq("id", t1.id).select();
    kontrol("Dersi olan öğretmenin rolü, dersleri devredilmeden değiştirilemez", reddedildi(r), ozet(r));
  }

  // ---------------------------------------------------------------- Kayıtlar
  {
    const r = await o1.s.from("kayitlar").insert({ ders_id: d1.id, ogrenci_id: o1.id }).select();
    kontrol("2.4.1 Öğrenci kendisini derse kaydeder", !r.error && r.data?.length === 1, ozet(r));
  }
  {
    const r = await o1.s.from("kayitlar").insert({ ders_id: d1.id, ogrenci_id: o1.id }).select();
    kontrol("Kısıt 2: Aynı derse ikinci kayıt reddedilir (23505)", hataKodu(r) === "23505", ozet(r));
  }
  {
    const r = await o1.s.from("kayitlar").insert({ ders_id: d2.id, ogrenci_id: o2.id }).select();
    kontrol("Öğrenci başka öğrenciyi kaydedemez", reddedildi(r), ozet(r));
  }
  {
    const r = await t1.s.from("kayitlar").insert({ ders_id: d1.id, ogrenci_id: o3.id }).select();
    kontrol("Öğretmen öğrenci kaydedemez", reddedildi(r), ozet(r));
  }
  {
    const r = await y.s.from("kayitlar").insert({ ders_id: d1.id, ogrenci_id: o2.id }).select();
    kontrol("2.4.2 Yönetici öğrenciyi derse kaydeder", !r.error && r.data?.length === 1, ozet(r));
  }
  {
    const r = await y.s.from("kayitlar").insert({ ders_id: d1.id, ogrenci_id: t2.id }).select();
    kontrol("Derse yalnızca öğrenci rolündeki kullanıcı kaydedilebilir", reddedildi(r), ozet(r));
  }
  await o1.s.from("kayitlar").insert({ ders_id: d3.id, ogrenci_id: o1.id });
  await o2.s.from("kayitlar").insert({ ders_id: d2.id, ogrenci_id: o2.id });
  {
    const r = await o1.s.from("kayitlar").select("ders_id, ogrenci_id");
    kontrol("Öğrenci yalnızca kendi kayıtlarını görür", r.data?.length > 0 && r.data.every((k) => k.ogrenci_id === o1.id), ozet(r));
  }
  {
    const r = await t1.s.from("kayitlar").select("ders_id").in("ders_id", [d1.id, d2.id]);
    kontrol("Öğretmen yalnızca kendi derslerinin kayıtlarını görür", r.data?.length === 2 && r.data.every((k) => k.ders_id === d1.id), ozet(r));
  }
  {
    const r = await y.s.from("kayitlar").select("id").in("ders_id", [d1.id, d2.id, d3.id]);
    kontrol("Yönetici bütün kayıtları görür", r.data?.length === 4, ozet(r));
  }
  {
    const r = await o1.s.from("kayitlar").delete().eq("ders_id", d1.id).select();
    kontrol("Öğrenci kendi kaydını silemez (yalnızca yönetici siler)", reddedildi(r), ozet(r));
  }

  // ---------------------------------------------------------------- kullanicilar görünürlüğü
  {
    const r = await o1.s.from("kullanicilar").select("id, rol");
    const idler = new Set(r.data?.map((k) => k.id));
    const uygun = r.data?.every((k) => k.id === o1.id || k.rol === "ogretmen");
    kontrol("Öğrenci yalnızca kendi profilini ve öğretmenleri görür", uygun && idler.has(t1.id) && idler.has(t2.id) && !idler.has(o2.id) && !idler.has(y.id), ozet(r));
  }
  {
    const r = await t1.s.from("kullanicilar").select("id, rol");
    const idler = new Set(r.data?.map((k) => k.id));
    kontrol(
      "Öğretmen kendini, bütün öğretmenleri ve kendi dersine kayıtlı öğrencileri görür",
      idler.has(t1.id) && idler.has(t2.id) && idler.has(o1.id) && idler.has(o2.id) && !idler.has(o3.id) && !idler.has(y.id),
      ozet(r),
    );
  }
  {
    const r = await y.s.from("kullanicilar").select("id");
    const idler = new Set(r.data?.map((k) => k.id));
    kontrol("2.2.1 Yönetici bütün profilleri görür", [o1, o2, o3, t1, t2, y].every((k) => idler.has(k.id)), ozet(r));
  }

  // ---------------------------------------------------------------- Ödevler
  const gelecek = new Date(Date.now() + 7 * 864e5).toISOString();
  const gecmis = new Date(Date.now() - 864e5).toISOString();
  let od1, od2, od3, odGec;
  {
    const r = await t1.s.from("odevler").insert({ ders_id: d1.id, baslik: "Ödev 1", aciklama: "Açıklama", son_teslim: gelecek }).select().single();
    od1 = r.data;
    kontrol("2.5.1 Öğretmen kendi dersine başlık, açıklama ve son tarihle ödev ekler", !r.error && od1?.id, ozet(r));
    od2 = (await t1.s.from("odevler").insert({ ders_id: d1.id, baslik: "Ödev 2 (dosyalı)", son_teslim: gelecek }).select().single()).data;
    od3 = (await t1.s.from("odevler").insert({ ders_id: d1.id, baslik: "Ödev 3 (teslim edilmeyecek)", son_teslim: gelecek }).select().single()).data;
    odGec = (await t1.s.from("odevler").insert({ ders_id: d3.id, baslik: "Süresi geçmiş ödev", son_teslim: gecmis }).select().single()).data;
  }
  {
    const r = await t1.s.from("odevler").insert({ ders_id: d2.id, baslik: "Başkasının dersi", son_teslim: gelecek }).select();
    kontrol("Öğretmen başkasının dersine ödev ekleyemez", reddedildi(r), ozet(r));
  }
  {
    const r1 = await o1.s.from("odevler").insert({ ders_id: d1.id, baslik: "Öğrenci", son_teslim: gelecek }).select();
    const r2 = await y.s.from("odevler").insert({ ders_id: d1.id, baslik: "Yönetici", son_teslim: gelecek }).select();
    kontrol("Öğrenci ve yönetici ödev ekleyemez (tabloda izin yok)", reddedildi(r1) && reddedildi(r2), ozet(r1) + ozet(r2));
  }
  {
    const r1 = await t1.s.from("odevler").insert({ ders_id: d1.id, son_teslim: gelecek }).select();
    const r2 = await t1.s.from("odevler").insert({ ders_id: d1.id, baslik: "   ", son_teslim: gelecek }).select();
    const r3 = await t1.s.from("odevler").insert({ ders_id: d1.id, baslik: "Tarihsiz" }).select();
    const r4 = await t1.s.from("odevler").insert({ baslik: "Derssiz", son_teslim: gelecek }).select();
    kontrol("Kısıt 3: Ödev başlığı boş olamaz", Boolean(r1.error) && Boolean(r2.error), ozet(r1) + ozet(r2));
    kontrol("Kısıt 3: Son teslim tarihi boş olamaz", Boolean(r3.error), ozet(r3));
    kontrol("Kısıt 3: Her ödev bir derse ait olmalı", Boolean(r4.error), ozet(r4));
  }
  {
    const r = await o1.s.from("odevler").select("id").eq("ders_id", d1.id);
    kontrol("2.5.2 Öğrenci kayıtlı olduğu dersin ödevlerini görür", r.data?.length === 3, ozet(r));
  }
  {
    const r = await o3.s.from("odevler").select("id").eq("ders_id", d1.id);
    kontrol("Kayıtlı olmayan öğrenci dersin ödevlerini göremez", r.data?.length === 0, ozet(r));
  }
  {
    const r = await t2.s.from("odevler").select("id").eq("ders_id", d1.id);
    kontrol("Öğretmen başkasının dersinin ödevlerini göremez", r.data?.length === 0, ozet(r));
  }
  {
    const r = await y.s.from("odevler").select("id").in("ders_id", [d1.id, d3.id]);
    kontrol("2.2.2 Yönetici bütün ödevleri görür", r.data?.length === 4, ozet(r));
  }

  // ---------------------------------------------------------------- Teslimler
  let ts1;
  {
    const r = await o1.s.from("teslimler").insert({ odev_id: od1.id, ogrenci_id: o1.id, metin: "Cevabım" }).select().single();
    ts1 = r.data;
    kontrol("2.5.3 Öğrenci metinle teslim yapar", !r.error && ts1?.id, ozet(r));
    kontrol("Kısıt 5: Teslim oluşturulduğunda puan boş", ts1?.puan === null, ozet(r));
  }
  {
    const r = await o1.s.from("teslimler").insert({ odev_id: od1.id, ogrenci_id: o1.id, baglanti: "https://ornek.com" }).select();
    kontrol("Kısıt 4: Aynı ödeve ikinci teslim reddedilir (23505)", hataKodu(r) === "23505", ozet(r));
  }
  {
    const r = await o2.s.from("teslimler").insert({ odev_id: od1.id, ogrenci_id: o2.id, baglanti: "https://github.com/ornek/odev", puan: 100 }).select();
    kontrol("Öğrenci puanlı teslim ekleyemez", reddedildi(r), ozet(r));
  }
  {
    const r = await o2.s.from("teslimler").insert({ odev_id: od1.id, ogrenci_id: o1.id, metin: "başkası adına" }).select();
    kontrol("Öğrenci başkası adına teslim ekleyemez", reddedildi(r), ozet(r));
  }
  {
    const r = await o2.s.from("teslimler").insert({ odev_id: od1.id, ogrenci_id: o2.id }).select();
    kontrol("Metin veya bağlantı içermeyen teslim reddedilir", reddedildi(r), ozet(r));
  }
  {
    const r = await o2.s.from("teslimler").insert({ odev_id: od1.id, ogrenci_id: o2.id, baglanti: "https://github.com/ornek/odev" }).select().single();
    kontrol("2.5.3 Öğrenci bağlantıyla teslim yapar", !r.error, ozet(r));
  }
  {
    const r = await o3.s.from("teslimler").insert({ odev_id: od1.id, ogrenci_id: o3.id, metin: "kayıtsız" }).select();
    kontrol("Kayıtlı olmadığı dersin ödevine teslim yapılamaz", reddedildi(r), ozet(r));
  }
  {
    const r = await t1.s.from("teslimler").insert({ odev_id: od1.id, ogrenci_id: t1.id, metin: "öğretmen" }).select();
    kontrol("Öğretmen teslim ekleyemez", reddedildi(r), ozet(r));
  }
  {
    const r = await o1.s.from("teslimler").insert({ odev_id: odGec.id, ogrenci_id: o1.id, metin: "geç teslim" }).select().single();
    kontrol("2.5.3 Geç teslim kabul edilir", !r.error && new Date(r.data?.teslim_tarihi) > new Date(odGec.son_teslim), ozet(r));
  }

  // ---------------------------------------------------------------- Storage
  const dosyaYolu = `${o1.id}/${od2.id}/${Date.now()}-rapor.pdf`;
  const pdf = new Blob(["%PDF-1.4\n% test dosyasi\n"], { type: "application/pdf" });
  {
    const r = await o1.s.from("teslimler").insert({ odev_id: od2.id, ogrenci_id: o1.id, metin: "Dosyalı teslim", dosya_yolu: dosyaYolu }).select().single();
    kontrol("Dosya yolu tabloda saklanarak teslim oluşturulur", !r.error && r.data?.dosya_yolu === dosyaYolu, ozet(r));
    const u = await o1.s.storage.from(BUCKET).upload(dosyaYolu, pdf, { contentType: "application/pdf" });
    kontrol("2.5.3 Öğrenci kendi teslimine dosya (PDF) yükler", !u.error, u.error?.message);
  }
  {
    const r = await o1.s.from("teslimler").insert({ odev_id: od3.id, ogrenci_id: o1.id, metin: "x", dosya_yolu: `${o2.id}/${od3.id}/baskasi.pdf` }).select();
    kontrol("Teslimde başka öğrencinin klasörüne dosya yolu yazılamaz", reddedildi(r), ozet(r));
  }
  {
    const u1 = await o1.s.storage.from(BUCKET).upload(`${o1.id}/${od3.id}/teslimsiz.pdf`, pdf, { contentType: "application/pdf" });
    const u2 = await o1.s.storage.from(BUCKET).upload(`${o2.id}/${od1.id}/baskasi.pdf`, pdf, { contentType: "application/pdf" });
    const u3 = await t1.s.storage.from(BUCKET).upload(`${t1.id}/${od1.id}/ogretmen.pdf`, pdf, { contentType: "application/pdf" });
    const u4 = await anon.storage.from(BUCKET).upload(`anon/${od1.id}/anon.pdf`, pdf, { contentType: "application/pdf" });
    kontrol("Öğrenci teslimine ait olmayan yola dosya yükleyemez", Boolean(u1.error), "yüklendi");
    kontrol("Öğrenci başkasının klasörüne dosya yükleyemez", Boolean(u2.error), "yüklendi");
    kontrol("Öğretmen ve oturumsuz kullanıcı dosya yükleyemez", Boolean(u3.error) && Boolean(u4.error), "yüklendi");
  }
  {
    const indir = async (k) => (await k.storage.from(BUCKET).download(dosyaYolu));
    const [a, b, c, d, e, f] = await Promise.all([indir(o1.s), indir(o2.s), indir(t1.s), indir(t2.s), indir(y.s), indir(anon)]);
    kontrol("Öğrenci kendi dosyasını görür", !a.error && a.data?.size > 0, a.error?.message);
    kontrol("Öğrenci başkasının dosyasını göremez", Boolean(b.error), "erişildi");
    kontrol("2.5.4 Öğretmen kendi dersindeki teslim dosyasını açar", !c.error && c.data?.size > 0, c.error?.message);
    kontrol("Öğretmen başka dersin teslim dosyasını göremez", Boolean(d.error), "erişildi");
    kontrol("Yönetici bütün dosyaları görür", !e.error && e.data?.size > 0, e.error?.message);
    kontrol("Oturumsuz kullanıcı dosyaya erişemez", Boolean(f.error), "erişildi");
    const imzali = await t1.s.storage.from(BUCKET).createSignedUrl(dosyaYolu, 60);
    const imzasiz = await t2.s.storage.from(BUCKET).createSignedUrl(dosyaYolu, 60);
    kontrol("Öğretmen dosya için imzalı bağlantı alır; yetkisiz öğretmen alamaz", Boolean(imzali.data?.signedUrl) && Boolean(imzasiz.error), ozet(imzali) + ozet(imzasiz));
    const genel = await fetch(`${URL}/storage/v1/object/public/${BUCKET}/${dosyaYolu}`);
    kontrol("Bucket herkese açık değil (public URL çalışmaz)", !genel.ok, String(genel.status));
  }
  {
    const r = await o1.s.storage.from(BUCKET).remove([dosyaYolu]);
    const hala = await y.s.storage.from(BUCKET).download(dosyaYolu);
    kontrol("Öğrenci yüklediği dosyayı silemez/değiştiremez", !hala.error, ozet(r));
  }

  // ---------------------------------------------------------------- Teslim görünürlüğü ve puanlama
  {
    const r = await t1.s.from("teslimler").select("id, ogrenci:kullanicilar(ad, soyad)").eq("odev_id", od1.id);
    kontrol("2.5.4 Öğretmen kendi dersindeki teslimleri öğrenci adıyla görür", r.data?.length === 2 && r.data.every((t) => t.ogrenci?.ad), ozet(r));
  }
  {
    const r = await t2.s.from("teslimler").select("id").eq("odev_id", od1.id);
    kontrol("Öğretmen başka dersin teslimlerini göremez", r.data?.length === 0, ozet(r));
  }
  {
    const r = await o2.s.from("teslimler").select("ogrenci_id");
    kontrol("Öğrenci yalnızca kendi teslimlerini görür", r.data?.length === 1 && r.data[0].ogrenci_id === o2.id, ozet(r));
  }
  {
    const r = await y.s.from("teslimler").select("id").in("odev_id", [od1.id, od2.id, odGec.id]);
    kontrol("2.2.2 Yönetici bütün teslimleri görür", r.data?.length === 4, ozet(r));
  }
  {
    const r = await t1.s.from("teslimler").update({ puan: 85 }).eq("id", ts1.id).select();
    kontrol("2.6.1 Öğretmen kendi dersindeki teslime puan verir", !r.error && r.data?.[0]?.puan === 85, ozet(r));
    const r0 = await t1.s.from("teslimler").update({ puan: 0 }).eq("id", ts1.id).select();
    const r100 = await t1.s.from("teslimler").update({ puan: 100 }).eq("id", ts1.id).select();
    kontrol("Kısıt 5: 0 ve 100 puanları kabul edilir", r0.data?.[0]?.puan === 0 && r100.data?.[0]?.puan === 100, ozet(r0) + ozet(r100));
    const r101 = await t1.s.from("teslimler").update({ puan: 101 }).eq("id", ts1.id).select();
    const rEksi = await t1.s.from("teslimler").update({ puan: -1 }).eq("id", ts1.id).select();
    kontrol("Kısıt 5: 0–100 dışındaki puan reddedilir", hataKodu(r101) === "23514" && hataKodu(rEksi) === "23514", ozet(r101) + ozet(rEksi));
    await t1.s.from("teslimler").update({ puan: 85 }).eq("id", ts1.id);
  }
  {
    const r = await t1.s.from("teslimler").update({ metin: "değiştirildi" }).eq("id", ts1.id).select();
    kontrol("Öğretmen teslim içeriğini değiştiremez (yalnızca puan)", reddedildi(r), ozet(r));
  }
  {
    const r1 = await t2.s.from("teslimler").update({ puan: 10 }).eq("id", ts1.id).select();
    const r2 = await o1.s.from("teslimler").update({ puan: 100 }).eq("id", ts1.id).select();
    const r3 = await y.s.from("teslimler").update({ puan: 50 }).eq("id", ts1.id).select();
    kontrol("Başka öğretmen, öğrenci ve yönetici puan veremez", reddedildi(r1) && reddedildi(r2) && reddedildi(r3), ozet(r1) + ozet(r2) + ozet(r3));
  }

  // ---------------------------------------------------------------- Kayıt silme sonrası
  {
    const k = await y.s.from("kayitlar").select("id").eq("ders_id", d1.id).eq("ogrenci_id", o1.id).single();
    const r = await y.s.from("kayitlar").delete().eq("id", k.data.id).select();
    kontrol("2.4.2 Yönetici öğrencinin ders kaydını siler", !r.error && r.data?.length === 1, ozet(r));
  }
  {
    const r = await o1.s.from("kayitlar").select("ders_id").eq("ders_id", d1.id);
    kontrol("Kayıt silinince ders öğrencinin kayıtlı dersleri listesinden çıkar", r.data?.length === 0, ozet(r));
  }
  {
    const r = await o1.s.from("odevler").select("id").eq("ders_id", d1.id);
    const idler = new Set(r.data?.map((o) => o.id));
    kontrol("Kayıt silinince öğrenci o dersin (teslim etmediği) ödevlerine erişemez", !idler.has(od3.id), ozet(r));
  }
  {
    const r = await o1.s.from("teslimler").insert({ odev_id: od3.id, ogrenci_id: o1.id, metin: "kayıt silindikten sonra" }).select();
    kontrol("Kayıt silinince öğrenci o derse teslim yapamaz", reddedildi(r), ozet(r));
  }
  {
    const r = await o1.s.from("teslimler").select("puan, odev:odevler(baslik)").eq("id", ts1.id).single();
    kontrol("2.6.2 Öğrenci kaydı silindikten sonra da teslimini ve puanını görür", r.data?.puan === 85 && r.data?.odev?.baslik === "Ödev 1", ozet(r));
  }
  {
    const r = await o1.s.storage.from(BUCKET).download(dosyaYolu);
    kontrol("Öğrenci kaydı silindikten sonra da kendi dosyasını görür", !r.error, r.error?.message);
  }

  console.log(sonuclar.join("\n"));
  console.log(`\nToplam: ${gecen + kalan}  ·  Geçen: ${gecen}  ·  Kalan: ${kalan}`);
  console.log(`Test dersleri: ${[d1, d2, d3].map((d) => d?.kod).join(", ")}`);
  process.exit(kalan ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
