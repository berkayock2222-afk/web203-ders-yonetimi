-- =====================================================================
-- WEB 203 Ders Yönetim Sistemi — 3. Ödev görme kuralına rol denetimi
-- ---------------------------------------------------------------------
-- Ders kaydı ve eski teslimler yalnızca ÖĞRENCİ rolündeyken ödev görme izni
-- verir. Böylece öğretmen yapılan eski bir öğrenci, yalnızca kendi verdiği
-- derslerin ödevlerini görür.
-- =====================================================================
alter policy "odevler: gorme"
  on public.odevler
  using (
    (
      (select private.ogrenci_mi())
      and (private.derse_kayitli_mi(ders_id) or private.odeve_teslim_yapti_mi(id))
    )
    or private.dersin_ogretmeni_mi(ders_id)
    or (select private.yonetici_mi())
  );
