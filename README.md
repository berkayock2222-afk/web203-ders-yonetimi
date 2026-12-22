# WEB 203 — Ders Yönetim Sistemi

Öğrenci, öğretmen ve yönetici rollerini içeren web tabanlı üniversite ders yönetim sistemi.
Projenin odağı **veri modeli, veritabanı kısıtları ve erişim kurallarıdır**: bütün kurallar
Supabase (PostgreSQL) üzerinde kısıtlar, tetikleyiciler ve satır düzeyinde güvenlik (RLS)
politikalarıyla uygulanır. Kullanıcı arayüzü atlayıp Supabase'e doğrudan istek gönderse de
aynı kurallar geçerlidir.

- **Canlı uygulama:** https://web203-ders-yonetimi.vercel.app
- **Kaynak kod:** https://github.com/berkayock2222-afk/web203-ders-yonetimi

Canlı uygulamada her rol için hazır demo hesaplar ve örnek dersler vardır:
`demo.yonetici@example.com`, `demo.ogretmen1@example.com`, `demo.ogretmen2@example.com`,
`demo.ogrenci1@example.com`, `demo.ogrenci2@example.com`. Şifre depoda yer almaz, teslimle
birlikte ayrıca iletilir. **Kayıt ol** sayfasından yeni hesap da açılabilir; yeni hesaplar öğrenci
olarak başlar ve rolü yönetici hesabından **Kullanıcılar** sayfasında değiştirilir.

## Kullanılan araçlar

| Araç | Kullanım |
| --- | --- |
| Supabase | PostgreSQL veritabanı, Auth (hesap/oturum), Storage (teslim dosyaları), RLS politikaları |
| Next.js 16 (App Router) | Arayüz; sunucu bileşenleri ve Server Action'lar |
| `@supabase/ssr` | Çerez tabanlı oturum (sunucu + tarayıcı) |
| Vercel | Yayın ve ortam değişkenleri |
| GitHub | Kaynak kod ve sürüm geçmişi |

## İşlevler

| Madde | Nasıl karşılanıyor |
| --- | --- |
| 2.1.1 Hesap açma (ad, soyad, e-posta, şifre) | `/kayit` → `supabase.auth.signUp` (Supabase Auth), ad/soyad meta veride |
| 2.1.2 Profil otomatik oluşur (öğrenci) | `auth.users` üzerindeki `auth_kullanici_olusturuldu` tetikleyicisi; meta verideki her türlü rol yok sayılır, rol her zaman `ogrenci` |
| 2.1.3 Giriş, ad/rol gösterimi, çıkış, korumalı sayfalar | `/giris`, üst menüde ad + rol, “Çıkış yap”; `src/proxy.ts` oturumsuz istekleri `/giris`'e yönlendirir, rol sayfaları sunucuda ayrıca denetlenir |
| 2.2.1 Yönetici kullanıcıları listeler, rol değiştirir | `/yonetim/kullanicilar` |
| 2.2.2 Yönetici her şeyi görür | `/yonetim` (bütün dersler, kayıtlar, ödevler, teslimler) |
| 2.3.1 Dersler öğretmen adıyla | `/dersler` |
| 2.3.2 Öğretmen ders açar, günceller, kayıtlı öğrencileri görür | `/dersler` (ders aç), `/dersler/[id]` (güncelle + kayıtlı öğrenciler) |
| 2.3.3 Yönetici ders açar, öğretmen atar/değiştirir | `/dersler`, `/dersler/[id]` (“Öğretmen ata”) |
| 2.4.1 Öğrenci kendini kaydeder, ikinci kayıt reddedilir | “Derse kaydol”; ikinci istek `UNIQUE` kısıtıyla reddedilir ve neden gösterilir |
| 2.4.2 Yönetici öğrenci kaydeder / kaydı siler | `/dersler/[id]` ve `/yonetim` |
| 2.5.1 Öğretmen ödev ekler (başlık, açıklama, son tarih) | `/dersler/[id]` → “Ödev ekle” |
| 2.5.2 Öğrenci kayıtlı derslerin ödevlerini görür | `/derslerim`, `/dersler/[id]`, `/panel` |
| 2.5.3 Metin/bağlantı + dosya teslimi, tek teslim, geç teslim | `/odevler/[id]`; dosya private bucket'a yüklenir, tabloda yalnızca yolu tutulur |
| 2.5.4 Öğretmen teslimleri öğrenci adıyla görür, dosyayı açar | `/odevler/[id]`; dosya `/dosya?yol=…` ile kısa ömürlü imzalı bağlantıdan açılır |
| 2.6.1 Öğretmen 0–100 puan verir | `/odevler/[id]` |
| 2.6.2 Öğrenci puanını kayıt silindikten sonra da görür | `/teslimlerim` (“Ders kaydı silindi” etiketiyle) |

## Veri modeli

`supabase/migrations/` klasöründeki üç göç dosyası (sırayla) veritabanının tamamını kurar.

```
auth.users 1──1 kullanicilar 1──* dersler (ogretmen_id)
                     │              │
                     │              ├──* kayitlar *──1 kullanicilar (ogrenci_id)
                     │              └──* odevler 1──* teslimler *──1 kullanicilar (ogrenci_id)
```

| Tablo | Sütunlar | Silme davranışı |
| --- | --- | --- |
| `kullanicilar` | `id` (PK, `auth.users.id`), `ad`, `soyad`, `rol` (`ogrenci`/`ogretmen`/`yonetici` enum), `olusturulma` | Auth hesabı silinirse profil de silinir (`CASCADE`) |
| `dersler` | `id`, `kod` (benzersiz), `ad`, `aciklama`, `ogretmen_id` (NOT NULL FK), `olusturulma` | Dersi olan öğretmen silinemez (`RESTRICT`) |
| `kayitlar` | `id`, `ders_id`, `ogrenci_id`, `kayit_tarihi`; `UNIQUE (ders_id, ogrenci_id)` | Ders/öğrenci silinirse kayıt silinir (`CASCADE`) |
| `odevler` | `id`, `ders_id` (NOT NULL FK), `baslik` (NOT NULL, boş olamaz), `aciklama`, `son_teslim` (NOT NULL), `olusturulma` | Ödevi olan ders silinemez (`RESTRICT`) |
| `teslimler` | `id`, `odev_id`, `ogrenci_id`, `metin`, `baglanti`, `dosya_yolu`, `teslim_tarihi`, `puan` `numeric(5,2)`, `puanlanma_tarihi`; `UNIQUE (odev_id, ogrenci_id)` | Teslimi olan ödev silinemez (`RESTRICT`); puanlar korunur |

Teslim kaydı ders kaydına değil ödeve ve öğrenciye bağlıdır; bu yüzden **ders kaydı silindiğinde
teslimler ve puanlar silinmez**.

### Veritabanı kısıtları (Bölüm 3)

| Kural | Uygulama |
| --- | --- |
| 1. Her dersin bir öğretmeni olmalı | `dersler.ogretmen_id NOT NULL REFERENCES kullanicilar`; `dersler_kontrol` tetikleyicisi atanan kullanıcının `ogretmen` rolünde olmasını şart koşar; dersi olan öğretmenin rolü değiştirilemez |
| 2. Öğrencinin aynı derse en fazla bir kaydı | `kayitlar_ders_ogrenci_benzersiz UNIQUE (ders_id, ogrenci_id)` |
| 3. Ödev bir derse ait; başlık ve son tarih boş olamaz | `odevler.ders_id NOT NULL FK`, `baslik NOT NULL` + `CHECK (btrim(baslik) <> '')`, `son_teslim NOT NULL` |
| 4. Öğrencinin aynı ödeve en fazla bir teslimi | `teslimler_odev_ogrenci_benzersiz UNIQUE (odev_id, ogrenci_id)` |
| 5. Teslim oluşturulurken puan boş; puan 0–100 | `teslimler_ekleme_kontrol` tetikleyicisi puanlı eklemeyi reddeder; `CHECK (puan >= 0 AND puan <= 100)` |

Ek kısıtlar: teslim metin veya bağlantı içermeli; bağlantı `http(s)://` ile başlamalı; dosya yolu
`<ogrenci_id>/<odev_id>/…` biçiminde olmalı; teslim tarihi sunucu saatiyle yazılır (geç teslim kabul
edilir, son tarih kontrolü yoktur); teslimde yalnızca puan güncellenebilir; sistemde en az bir
yönetici kalmalıdır.

## Erişim kuralları (Bölüm 4)

Bütün uygulama tablolarında RLS etkindir. Oturum açmamış (`anon`) rolün tablolarda hiçbir yetkisi
yoktur. Oturum açmış (`authenticated`) role yalnızca gereken işlemler ve sütunlar verilmiştir
(ör. `kullanicilar` için yalnızca `UPDATE (rol)`, `teslimler` için yalnızca `UPDATE (puan)`); hangi
satırlara erişileceğini politikalar belirler. Politikalarda kullanılan yardımcı fonksiyonlar
(`private.yonetici_mi()`, `private.dersin_ogretmeni_mi(ders_id)` …) API'ye açık olmayan `private`
şemasındadır.

| Tablo | Öğrenci | Öğretmen | Yönetici |
| --- | --- | --- | --- |
| `kullanicilar` | Kendi profili + öğretmenler | Kendi profili + bütün öğretmenler + kendi derslerine kayıtlı (veya teslim yapmış) öğrenciler | Hepsi; rolleri değiştirir |
| `dersler` | Hepsini görür | Hepsini görür; kendi adına açar; kendi dersini günceller, öğretmenini değiştiremez | Hepsini görür; açar, öğretmen atar |
| `kayitlar` | Kendi kayıtları; yalnızca kendini kaydeder | Kendi derslerinin kayıtları | Hepsi; kaydeder, siler |
| `odevler` | Kayıtlı derslerin ödevleri + teslim yaptığı ödevler | Kendi derslerinin ödevleri; ödev ekler | Hepsi |
| `teslimler` | Kendi teslimleri; yalnızca kayıtlı derslerin ödevlerine, kendi adına, puansız ekler | Kendi derslerindeki teslimler; puanlar | Hepsi |
| Dosyalar (`storage.objects`) | Kendi teslimine yükler, kendi dosyalarını görür | Kendi derslerindeki teslimlerin dosyaları | Hepsi |

Öğrenci ve öğretmen kendi rolünü değiştiremez (`kullanicilar_guncelleme_kontrol` tetikleyicisi +
yalnızca yöneticiye açık `UPDATE` politikası). Ders üzerindeki öğretmen yetkileri, politikalar her
istekte `dersler.ogretmen_id` değerine baktığı için o anda atanmış öğretmene aittir.

**Storage:** dosyalar `teslim-dosyalari` adlı **private** bucket'ta (10 MB sınırı) tutulur. Öğrenci
önce teslim satırını dosya yoluyla ekler, sonra dosyayı tam o yola yükler; yükleme politikası
yalnızca öğrencinin **kendi teslim kaydında yazılı** yola izin verir. Dosyalar herkese açık URL ile
açılamaz; yetkili kullanıcıya 60 saniyelik imzalı bağlantı üretilir.

## Kurulum (yerel geliştirme)

```bash
npm install
cp .env.example .env.local   # Supabase proje adresi ve yayımlanabilir anahtarı girin
npm run dev
```

Ortam değişkenleri:

| Değişken | Açıklama |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase proje adresi |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Yayımlanabilir (`sb_publishable_…`) anahtar |

`.env.local` depoya eklenmez (`.gitignore`). Gizli `secret` / `service_role` anahtarı uygulamada hiç
kullanılmaz.

Veritabanını kurmak için `supabase/migrations/` altındaki SQL dosyalarını sırayla Supabase SQL
Editor'da çalıştırın (veya `supabase db push`). Auth ayarlarında **Confirm email** kapalı olmalıdır;
böylece hesap açan kullanıcı doğrudan oturum açar.

### İlk yönetici

Yeni hesaplar her zaman öğrenci olarak açılır. İlk yönetici Supabase panelinden atanır
(Table Editor → `kullanicilar` → ilgili satırın `rol` değeri `yonetici`) ya da SQL Editor'da:

```sql
update public.kullanicilar set rol = 'yonetici'
where id = (select id from auth.users where email = 'yonetici@ornek.edu.tr');
```

Sonraki rol değişikliklerini yönetici uygulamadaki **Kullanıcılar** sayfasından yapar.

## Erişim kuralları testi

`scripts/erisim-testi.mjs`, arayüzü atlayarak Supabase'e doğrudan istek gönderir ve proje
belgesindeki işlevleri, kısıtları ve erişim kurallarını (91 kontrol) doğrular: oturumsuz erişim,
rol değişikliği, ders/kayıt/ödev/teslim izinleri, 0–100 puan aralığı, mükerrer kayıt/teslim,
Storage yükleme/görme izinleri ve kayıt silindikten sonraki davranış.

```bash
# Ön koşul: test.ogrenci1..3@example.com, test.ogretmen1..2@example.com ve
# test.yonetici@example.com hesapları (yönetici rolüyle) ve .env.test.local içinde TEST_SIFRESI
node --env-file=.env.local --env-file=.env.test.local scripts/erisim-testi.mjs
```

Test kendi T1/T2/T3 derslerini, kayıtlarını, ödevlerini ve teslimlerini oluşturur; bu yüzden canlı
veritabanında değil, ayrı bir test projesinde çalıştırılması önerilir. (Teslim öncesinde canlı
projede çalıştırılmış ve 91/91 kontrol geçmiştir; test verileri ardından temizlenmiştir.)

## Proje yapısı

```
supabase/migrations/     Şema, kısıtlar, tetikleyiciler, RLS ve Storage politikaları
scripts/erisim-testi.mjs Doğrudan API ile erişim kuralları testi
src/proxy.ts             Oturum yenileme ve korumalı sayfa yönlendirmesi
src/lib/                 Supabase istemcileri, oturum yardımcıları, ortak fonksiyonlar
src/app/eylemler/        Server Action'lar (kullanıcının oturumuyla, RLS'e tabi)
src/app/(uygulama)/      Oturum gerektiren sayfalar
src/app/dosya/route.ts   Teslim dosyası için imzalı bağlantı
```
