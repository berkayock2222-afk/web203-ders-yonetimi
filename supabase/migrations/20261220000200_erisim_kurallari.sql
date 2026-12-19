-- =====================================================================
-- WEB 203 Ders Yönetim Sistemi — 2. Erişim kuralları (RLS, yetkiler, Storage)
-- =====================================================================

-- ---------------------------------------------------------------------
-- Tablo yetkileri: oturum açmamış (anon) kullanıcı hiçbir şeye erişemez.
-- Oturum açmış kullanıcıya yalnızca gereken işlemler ve sütunlar verilir;
-- hangi satırlara erişeceğini RLS belirler.
-- ---------------------------------------------------------------------
revoke all on public.kullanicilar, public.dersler, public.kayitlar, public.odevler, public.teslimler
  from anon, authenticated;

grant select                                     on public.kullanicilar to authenticated;
grant update (rol)                               on public.kullanicilar to authenticated;

grant select                                     on public.dersler to authenticated;
grant insert (kod, ad, aciklama, ogretmen_id)    on public.dersler to authenticated;
grant update (kod, ad, aciklama, ogretmen_id)    on public.dersler to authenticated;

grant select, delete                             on public.kayitlar to authenticated;
grant insert (ders_id, ogrenci_id)               on public.kayitlar to authenticated;

grant select                                     on public.odevler to authenticated;
grant insert (ders_id, baslik, aciklama, son_teslim) on public.odevler to authenticated;

grant select                                     on public.teslimler to authenticated;
grant insert (odev_id, ogrenci_id, metin, baglanti, dosya_yolu, puan) on public.teslimler to authenticated;
grant update (puan)                              on public.teslimler to authenticated;

-- ---------------------------------------------------------------------
-- RLS: bütün uygulama tablolarında etkin.
-- ---------------------------------------------------------------------
alter table public.kullanicilar enable row level security;
alter table public.dersler      enable row level security;
alter table public.kayitlar     enable row level security;
alter table public.odevler      enable row level security;
alter table public.teslimler    enable row level security;

-- ---------------------------------------------------------------------
-- kullanicilar
--  Öğrenci:   kendi profili + öğretmenlerin ad ve rolleri
--  Öğretmen:  kendi profili + bütün öğretmenler + kendi derslerine kayıtlı öğrenciler
--  Yönetici:  bütün profiller; rolleri değiştirir
-- ---------------------------------------------------------------------
create policy "kullanicilar: profilleri gorme"
  on public.kullanicilar for select to authenticated
  using (
    id = (select auth.uid())
    or rol = 'ogretmen'
    or (select private.yonetici_mi())
    or private.ogretmenin_ogrencisi_mi(id)
  );

create policy "kullanicilar: yonetici rolleri degistirir"
  on public.kullanicilar for update to authenticated
  using ((select private.yonetici_mi()))
  with check ((select private.yonetici_mi()));

-- ---------------------------------------------------------------------
-- dersler
--  Herkes (oturum açmış) bütün dersleri görür.
--  Öğretmen kendi adına ders açar, kendi dersini günceller (öğretmeni değiştiremez).
--  Yönetici ders açar ve öğretmen atar/değiştirir.
-- ---------------------------------------------------------------------
create policy "dersler: herkes gorur"
  on public.dersler for select to authenticated
  using (true);

create policy "dersler: ogretmen kendi adina ders acar"
  on public.dersler for insert to authenticated
  with check ((select private.ogretmen_mi()) and ogretmen_id = (select auth.uid()));

create policy "dersler: yonetici ders acar"
  on public.dersler for insert to authenticated
  with check ((select private.yonetici_mi()));

create policy "dersler: ogretmen kendi dersini gunceller"
  on public.dersler for update to authenticated
  using ((select private.ogretmen_mi()) and ogretmen_id = (select auth.uid()))
  with check (ogretmen_id = (select auth.uid()));

create policy "dersler: yonetici dersleri gunceller"
  on public.dersler for update to authenticated
  using ((select private.yonetici_mi()))
  with check ((select private.yonetici_mi()));

-- ---------------------------------------------------------------------
-- kayitlar
--  Öğrenci kendi kayıtlarını görür, yalnızca kendisini kaydeder.
--  Öğretmen kendi derslerinin kayıtlarını görür.
--  Yönetici bütün kayıtları görür, öğrenci kaydeder, kayıt siler.
-- ---------------------------------------------------------------------
create policy "kayitlar: gorme"
  on public.kayitlar for select to authenticated
  using (
    ogrenci_id = (select auth.uid())
    or private.dersin_ogretmeni_mi(ders_id)
    or (select private.yonetici_mi())
  );

create policy "kayitlar: ogrenci kendini kaydeder"
  on public.kayitlar for insert to authenticated
  with check ((select private.ogrenci_mi()) and ogrenci_id = (select auth.uid()));

create policy "kayitlar: yonetici ogrenci kaydeder"
  on public.kayitlar for insert to authenticated
  with check ((select private.yonetici_mi()));

create policy "kayitlar: yonetici kayit siler"
  on public.kayitlar for delete to authenticated
  using ((select private.yonetici_mi()));

-- ---------------------------------------------------------------------
-- odevler
--  Öğrenci kayıtlı olduğu derslerin ödevlerini ve teslim yaptığı ödevleri görür.
--  Öğretmen kendi derslerinin ödevlerini görür ve ödev ekler.
--  Yönetici bütün ödevleri görür.
-- ---------------------------------------------------------------------
create policy "odevler: gorme"
  on public.odevler for select to authenticated
  using (
    private.derse_kayitli_mi(ders_id)
    or private.odeve_teslim_yapti_mi(id)
    or private.dersin_ogretmeni_mi(ders_id)
    or (select private.yonetici_mi())
  );

create policy "odevler: ogretmen kendi dersine odev ekler"
  on public.odevler for insert to authenticated
  with check (private.dersin_ogretmeni_mi(ders_id));

-- ---------------------------------------------------------------------
-- teslimler
--  Öğrenci kendi teslimlerini görür (kaydı silinse de); yalnızca kayıtlı olduğu
--  derslerin ödevlerine, kendi adına ve puanı boş olarak teslim ekler.
--  Öğretmen kendi derslerindeki teslimleri görür ve puanlar.
--  Yönetici bütün teslimleri görür.
-- ---------------------------------------------------------------------
create policy "teslimler: gorme"
  on public.teslimler for select to authenticated
  using (
    ogrenci_id = (select auth.uid())
    or private.dersin_ogretmeni_mi(private.odevin_dersi(odev_id))
    or (select private.yonetici_mi())
  );

create policy "teslimler: ogrenci kendi adina teslim ekler"
  on public.teslimler for insert to authenticated
  with check (
    (select private.ogrenci_mi())
    and ogrenci_id = (select auth.uid())
    and puan is null
    and private.derse_kayitli_mi(private.odevin_dersi(odev_id))
  );

create policy "teslimler: ogretmen kendi dersindeki teslimi puanlar"
  on public.teslimler for update to authenticated
  using (private.dersin_ogretmeni_mi(private.odevin_dersi(odev_id)))
  with check (private.dersin_ogretmeni_mi(private.odevin_dersi(odev_id)));

-- ---------------------------------------------------------------------
-- Storage: teslim dosyaları herkese açık olmayan bir bucket'ta.
-- Yol biçimi: <ogrenci_id>/<odev_id>/<dosya_adi>; tabloda yalnızca bu yol saklanır.
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'teslim-dosyalari',
  'teslim-dosyalari',
  false,
  10485760, -- 10 MB
  array[
    'application/pdf',
    'image/png', 'image/jpeg', 'image/gif', 'image/webp',
    'text/plain',
    'application/zip', 'application/x-zip-compressed',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-powerpoint',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  ]
)
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Öğrenci: yalnızca kendi teslimine (teslim kaydında yazılı yola) ve kendi klasörüne dosya yükler.
create policy "teslim dosyalari: ogrenci kendi teslimine yukler"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'teslim-dosyalari'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and (select private.ogrenci_mi())
    and private.kendi_teslim_dosyasi_mi(name)
  );

-- Öğrenci kendi dosyalarını, öğretmen kendi derslerindeki teslimlerin dosyalarını,
-- yönetici bütün dosyaları görür.
create policy "teslim dosyalari: gorme"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'teslim-dosyalari'
    and (
      (storage.foldername(name))[1] = (select auth.uid())::text
      or private.dosyanin_ogretmeni_mi(name)
      or (select private.yonetici_mi())
    )
  );
