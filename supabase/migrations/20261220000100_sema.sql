-- =====================================================================
-- WEB 203 Ders Yönetim Sistemi — 1. Şema, kısıtlar ve tetikleyiciler
-- =====================================================================

-- Kullanıcı rolleri sabit bir küme olduğu için enum kullanıyoruz.
create type public.kullanici_rolu as enum ('ogrenci', 'ogretmen', 'yonetici');

-- RLS'te kullanılan yardımcı fonksiyonlar API'ye açık olmayan bu şemada durur.
create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

-- ---------------------------------------------------------------------
-- Tablolar
-- ---------------------------------------------------------------------

-- Her Supabase Auth hesabına karşılık gelen profil.
create table public.kullanicilar (
  id          uuid primary key references auth.users (id) on delete cascade,
  ad          text not null,
  soyad       text not null,
  rol         public.kullanici_rolu not null default 'ogrenci',
  olusturulma timestamptz not null default now(),
  constraint kullanicilar_ad_bos_olamaz    check (char_length(btrim(ad)) between 1 and 100),
  constraint kullanicilar_soyad_bos_olamaz check (char_length(btrim(soyad)) between 1 and 100)
);
comment on table public.kullanicilar is 'Her Supabase Auth hesabının profili: ad, soyad ve rol.';

-- Dersler ve derse atanmış öğretmen. (Kural 1: her dersin bir öğretmeni olmalı.)
create table public.dersler (
  id          uuid primary key default gen_random_uuid(),
  kod         text not null,
  ad          text not null,
  aciklama    text,
  ogretmen_id uuid not null references public.kullanicilar (id) on delete restrict,
  olusturulma timestamptz not null default now(),
  constraint dersler_kod_benzersiz  unique (kod),
  constraint dersler_kod_bos_olamaz check (char_length(btrim(kod)) between 1 and 20),
  constraint dersler_ad_bos_olamaz  check (char_length(btrim(ad)) between 1 and 200)
);
create index dersler_ogretmen_id_idx on public.dersler (ogretmen_id);
comment on table public.dersler is 'Dersler ve her derse atanmış öğretmen.';

-- Öğrencilerin ders kayıtları. (Kural 2: bir öğrencinin aynı derse en fazla bir kaydı.)
create table public.kayitlar (
  id           uuid primary key default gen_random_uuid(),
  ders_id      uuid not null references public.dersler (id) on delete cascade,
  ogrenci_id   uuid not null references public.kullanicilar (id) on delete cascade,
  kayit_tarihi timestamptz not null default now(),
  constraint kayitlar_ders_ogrenci_benzersiz unique (ders_id, ogrenci_id)
);
create index kayitlar_ogrenci_id_idx on public.kayitlar (ogrenci_id);
comment on table public.kayitlar is 'Öğrencilerin ders kayıtları.';

-- Derslere verilen ödevler. (Kural 3: her ödev bir derse ait; başlık ve son tarih boş olamaz.)
create table public.odevler (
  id          uuid primary key default gen_random_uuid(),
  ders_id     uuid not null references public.dersler (id) on delete restrict,
  baslik      text not null,
  aciklama    text,
  son_teslim  timestamptz not null,
  olusturulma timestamptz not null default now(),
  constraint odevler_baslik_bos_olamaz check (char_length(btrim(baslik)) between 1 and 200)
);
create index odevler_ders_id_idx on public.odevler (ders_id);
comment on table public.odevler is 'Derslere verilen ödevler.';

-- Öğrencilerin ödev teslimleri, dosya yolu ve puan.
-- (Kural 4: aynı ödeve en fazla bir teslim. Kural 5: puan 0-100, oluşturulurken boş.)
create table public.teslimler (
  id               uuid primary key default gen_random_uuid(),
  odev_id          uuid not null references public.odevler (id) on delete restrict,
  ogrenci_id       uuid not null default auth.uid() references public.kullanicilar (id) on delete cascade,
  metin            text,
  baglanti         text,
  dosya_yolu       text,
  teslim_tarihi    timestamptz not null default now(),
  puan             numeric(5, 2),
  puanlanma_tarihi timestamptz,
  constraint teslimler_odev_ogrenci_benzersiz unique (odev_id, ogrenci_id),
  constraint teslimler_dosya_yolu_benzersiz   unique (dosya_yolu),
  constraint teslimler_puan_araligi           check (puan >= 0 and puan <= 100),
  constraint teslimler_metin_veya_baglanti    check (
    nullif(btrim(metin), '') is not null or nullif(btrim(baglanti), '') is not null
  ),
  constraint teslimler_baglanti_bicimi        check (baglanti is null or baglanti ~* '^https?://[^[:space:]]+$'),
  -- Dosya, öğrencinin kendi klasöründe ve ilgili ödevin klasöründe olmalı: <ogrenci_id>/<odev_id>/<dosya>
  constraint teslimler_dosya_yolu_bicimi      check (
    dosya_yolu is null or dosya_yolu like (ogrenci_id::text || '/' || odev_id::text || '/%')
  )
);
create index teslimler_ogrenci_id_idx on public.teslimler (ogrenci_id);
comment on table public.teslimler is 'Ödev teslimleri; dosyanın yalnızca Storage yolu ve verilen puan tutulur.';

-- ---------------------------------------------------------------------
-- Yardımcı fonksiyonlar (RLS politikalarında kullanılır).
-- SECURITY DEFINER: politikalar arası özyinelemeyi önler; search_path boş.
-- ---------------------------------------------------------------------

create function private.aktif_rol()
returns public.kullanici_rolu
language sql stable security definer set search_path = ''
as $$
  select rol from public.kullanicilar where id = (select auth.uid());
$$;

create function private.yonetici_mi()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select coalesce(private.aktif_rol() = 'yonetici', false);
$$;

create function private.ogretmen_mi()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select coalesce(private.aktif_rol() = 'ogretmen', false);
$$;

create function private.ogrenci_mi()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select coalesce(private.aktif_rol() = 'ogrenci', false);
$$;

-- Oturumdaki kullanıcı, dersin şu anda atanmış öğretmeni mi?
create function private.dersin_ogretmeni_mi(p_ders_id uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select private.ogretmen_mi() and exists (
    select 1 from public.dersler d
    where d.id = p_ders_id and d.ogretmen_id = (select auth.uid())
  );
$$;

-- Oturumdaki kullanıcı bu derse kayıtlı mı?
create function private.derse_kayitli_mi(p_ders_id uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.kayitlar k
    where k.ders_id = p_ders_id and k.ogrenci_id = (select auth.uid())
  );
$$;

create function private.odevin_dersi(p_odev_id uuid)
returns uuid
language sql stable security definer set search_path = ''
as $$
  select ders_id from public.odevler where id = p_odev_id;
$$;

-- Oturumdaki kullanıcı bu ödeve teslim yapmış mı?
create function private.odeve_teslim_yapti_mi(p_odev_id uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.teslimler t
    where t.odev_id = p_odev_id and t.ogrenci_id = (select auth.uid())
  );
$$;

-- Verilen kullanıcı, oturumdaki öğretmenin derslerinden birine kayıtlı mı
-- (ya da o derslerden birine teslim yapmış mı)?
create function private.ogretmenin_ogrencisi_mi(p_kullanici_id uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select private.ogretmen_mi() and (
    exists (
      select 1 from public.kayitlar k
      join public.dersler d on d.id = k.ders_id
      where k.ogrenci_id = p_kullanici_id and d.ogretmen_id = (select auth.uid())
    )
    or exists (
      select 1 from public.teslimler t
      join public.odevler o on o.id = t.odev_id
      join public.dersler d on d.id = o.ders_id
      where t.ogrenci_id = p_kullanici_id and d.ogretmen_id = (select auth.uid())
    )
  );
$$;

-- Storage nesnesi oturumdaki öğrencinin kendi teslimine mi ait?
create function private.kendi_teslim_dosyasi_mi(p_dosya_yolu text)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.teslimler t
    where t.dosya_yolu = p_dosya_yolu and t.ogrenci_id = (select auth.uid())
  );
$$;

-- Storage nesnesi oturumdaki öğretmenin derslerindeki bir teslime mi ait?
create function private.dosyanin_ogretmeni_mi(p_dosya_yolu text)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select private.ogretmen_mi() and exists (
    select 1 from public.teslimler t
    join public.odevler o on o.id = t.odev_id
    join public.dersler d on d.id = o.ders_id
    where t.dosya_yolu = p_dosya_yolu and d.ogretmen_id = (select auth.uid())
  );
$$;

-- ---------------------------------------------------------------------
-- Tetikleyiciler
-- ---------------------------------------------------------------------

-- 2.1.2: Auth hesabı açıldığında kullanicilar tablosunda ÖĞRENCİ rolüyle profil oluştur.
-- İstemcinin gönderdiği meta verideki herhangi bir "rol" alanı yok sayılır.
create function private.yeni_kullanici_profili()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.kullanicilar (id, ad, soyad, rol)
  values (
    new.id,
    left(coalesce(nullif(btrim(new.raw_user_meta_data ->> 'ad'), ''),
                  nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
                  'Adsız'), 100),
    left(coalesce(nullif(btrim(new.raw_user_meta_data ->> 'soyad'), ''), '-'), 100),
    'ogrenci'
  );
  return new;
end;
$$;

create trigger auth_kullanici_olusturuldu
  after insert on auth.users
  for each row execute function private.yeni_kullanici_profili();

-- Rol değişikliği kuralları:
--  * Rolü yalnızca yönetici değiştirebilir (öğrenci/öğretmen kendi rolünü değiştiremez).
--  * Sistemde en az bir yönetici kalmalı.
--  * Ders atanmış bir öğretmenin rolü, dersleri başkasına atanmadan değiştirilemez
--    (her dersin öğretmeni gerçekten öğretmen rolünde kalsın).
create function private.kullanici_guncelleme_kontrol()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if new.id is distinct from old.id then
    raise exception 'Kullanıcı kimliği değiştirilemez.' using errcode = '42501';
  end if;

  if new.rol is distinct from old.rol then
    if (select auth.uid()) is not null and not private.yonetici_mi() then
      raise exception 'Rolleri yalnızca yönetici değiştirebilir.' using errcode = '42501';
    end if;

    if old.rol = 'yonetici' and not exists (
      select 1 from public.kullanicilar where rol = 'yonetici' and id <> old.id
    ) then
      raise exception 'Sistemde en az bir yönetici kalmalıdır.' using errcode = '23514';
    end if;

    if old.rol = 'ogretmen' and exists (
      select 1 from public.dersler where ogretmen_id = old.id
    ) then
      raise exception 'Bu kullanıcı en az bir dersin öğretmeni. Rolünü değiştirmeden önce derslerini başka bir öğretmene atayın.'
        using errcode = '23514';
    end if;
  end if;

  return new;
end;
$$;

create trigger kullanicilar_guncelleme_kontrol
  before update on public.kullanicilar
  for each row execute function private.kullanici_guncelleme_kontrol();

-- Ders kuralları:
--  * Derse yalnızca öğretmen rolündeki bir kullanıcı atanabilir.
--  * Dersin öğretmenini yalnızca yönetici değiştirebilir.
create function private.ders_kontrol()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' then
    if new.id is distinct from old.id then
      raise exception 'Ders kimliği değiştirilemez.' using errcode = '42501';
    end if;
    if new.ogretmen_id is distinct from old.ogretmen_id
       and (select auth.uid()) is not null
       and not private.yonetici_mi() then
      raise exception 'Dersin öğretmenini yalnızca yönetici değiştirebilir.' using errcode = '42501';
    end if;
  end if;

  if tg_op = 'INSERT' or new.ogretmen_id is distinct from old.ogretmen_id then
    if not exists (
      select 1 from public.kullanicilar where id = new.ogretmen_id and rol = 'ogretmen'
    ) then
      raise exception 'Derse yalnızca öğretmen rolündeki bir kullanıcı atanabilir.' using errcode = '23514';
    end if;
  end if;

  return new;
end;
$$;

create trigger dersler_kontrol
  before insert or update on public.dersler
  for each row execute function private.ders_kontrol();

-- Kayıt kuralları: derse yalnızca öğrenci rolündeki kullanıcı kaydedilebilir.
create function private.kayit_kontrol()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.kullanicilar where id = new.ogrenci_id and rol = 'ogrenci'
  ) then
    raise exception 'Derse yalnızca öğrenci rolündeki bir kullanıcı kaydedilebilir.' using errcode = '23514';
  end if;
  new.kayit_tarihi := now();
  return new;
end;
$$;

create trigger kayitlar_kontrol
  before insert on public.kayitlar
  for each row execute function private.kayit_kontrol();

-- Teslim kuralları:
--  * Teslim oluşturulduğunda puan boş olmalı (Kural 5).
--  * Teslim tarihi sunucu saatiyle yazılır; geç teslim kabul edilir (son tarih kontrolü yok).
--  * Güncellemede yalnızca puan değişebilir; puanlanma tarihi otomatik tutulur.
create function private.teslim_ekleme_kontrol()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if new.puan is not null then
    raise exception 'Teslim oluşturulurken puan boş olmalıdır.' using errcode = '23514';
  end if;
  new.teslim_tarihi    := now();
  new.puanlanma_tarihi := null;
  return new;
end;
$$;

create trigger teslimler_ekleme_kontrol
  before insert on public.teslimler
  for each row execute function private.teslim_ekleme_kontrol();

create function private.teslim_guncelleme_kontrol()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if (select auth.uid()) is not null and (
       new.id            is distinct from old.id
    or new.odev_id       is distinct from old.odev_id
    or new.ogrenci_id    is distinct from old.ogrenci_id
    or new.metin         is distinct from old.metin
    or new.baglanti      is distinct from old.baglanti
    or new.dosya_yolu    is distinct from old.dosya_yolu
    or new.teslim_tarihi is distinct from old.teslim_tarihi
  ) then
    raise exception 'Teslim içeriği değiştirilemez; yalnızca puan verilebilir.' using errcode = '42501';
  end if;

  if new.puan is distinct from old.puan then
    new.puanlanma_tarihi := case when new.puan is null then null else now() end;
  else
    new.puanlanma_tarihi := old.puanlanma_tarihi;
  end if;
  return new;
end;
$$;

create trigger teslimler_guncelleme_kontrol
  before update on public.teslimler
  for each row execute function private.teslim_guncelleme_kontrol();

-- ---------------------------------------------------------------------
-- Fonksiyon yetkileri
-- ---------------------------------------------------------------------
revoke all on all functions in schema private from public, anon;
grant execute on function
  private.aktif_rol(),
  private.yonetici_mi(),
  private.ogretmen_mi(),
  private.ogrenci_mi(),
  private.dersin_ogretmeni_mi(uuid),
  private.derse_kayitli_mi(uuid),
  private.odevin_dersi(uuid),
  private.odeve_teslim_yapti_mi(uuid),
  private.ogretmenin_ogrencisi_mi(uuid),
  private.kendi_teslim_dosyasi_mi(text),
  private.dosyanin_ogretmeni_mi(text)
to authenticated;

-- Auth servisi yeni kullanıcı eklerken tetikleyici fonksiyonunu çalıştırabilsin.
grant usage on schema private to supabase_auth_admin;
grant execute on function private.yeni_kullanici_profili() to supabase_auth_admin;
