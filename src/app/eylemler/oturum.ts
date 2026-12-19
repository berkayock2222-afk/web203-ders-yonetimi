"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { hata, metinAl, type FormDurumu, basari } from "@/lib/yardimcilar";

function authHataMesaji(err: { code?: string; message: string }): string {
  switch (err.code) {
    case "invalid_credentials":
      return "E-posta adresi veya şifre hatalı.";
    case "email_not_confirmed":
      return "E-posta adresiniz henüz doğrulanmamış.";
    case "user_already_exists":
    case "email_exists":
      return "Bu e-posta adresiyle zaten bir hesap var. Giriş yapmayı deneyin.";
    case "weak_password":
      return "Şifre çok zayıf. En az 6 karakterli daha güçlü bir şifre seçin.";
    case "email_address_invalid":
    case "validation_failed":
      return "Geçerli bir e-posta adresi girin.";
    case "over_request_rate_limit":
    case "over_email_send_rate_limit":
      return "Çok fazla deneme yapıldı. Lütfen biraz sonra tekrar deneyin.";
    case "signup_disabled":
      return "Yeni hesap açma şu anda kapalı.";
    default:
      if (/already registered/i.test(err.message)) {
        return "Bu e-posta adresiyle zaten bir hesap var. Giriş yapmayı deneyin.";
      }
      return err.message || "Beklenmeyen bir hata oluştu.";
  }
}

export async function girisYap(_onceki: FormDurumu, formData: FormData): Promise<FormDurumu> {
  const eposta = metinAl(formData, "eposta");
  const sifre = formData.get("sifre");

  if (!eposta || typeof sifre !== "string" || sifre === "") {
    return hata("E-posta adresi ve şifre zorunludur.");
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email: eposta, password: sifre });
  if (error) return hata(authHataMesaji(error));

  revalidatePath("/", "layout");
  redirect("/panel");
}

export async function hesapAc(_onceki: FormDurumu, formData: FormData): Promise<FormDurumu> {
  const ad = metinAl(formData, "ad");
  const soyad = metinAl(formData, "soyad");
  const eposta = metinAl(formData, "eposta");
  const sifre = formData.get("sifre");
  const sifreTekrar = formData.get("sifreTekrar");

  if (!ad || !soyad || !eposta || typeof sifre !== "string" || sifre === "") {
    return hata("Ad, soyad, e-posta ve şifre alanlarının hepsi zorunludur.");
  }
  if (ad.length > 100 || soyad.length > 100) {
    return hata("Ad ve soyad en fazla 100 karakter olabilir.");
  }
  if (sifre.length < 6) {
    return hata("Şifre en az 6 karakter olmalıdır.");
  }
  if (sifre !== sifreTekrar) {
    return hata("Şifreler birbiriyle eşleşmiyor.");
  }

  const supabase = await createClient();
  // Profil, veritabanındaki tetikleyiciyle ÖĞRENCİ rolüyle otomatik oluşturulur.
  const { data, error } = await supabase.auth.signUp({
    email: eposta,
    password: sifre,
    options: { data: { ad, soyad } },
  });
  if (error) return hata(authHataMesaji(error));

  if (!data.session) {
    return basari(
      "Hesabınız oluşturuldu. E-posta adresinize gelen bağlantıyla hesabınızı doğruladıktan sonra giriş yapabilirsiniz.",
    );
  }

  revalidatePath("/", "layout");
  redirect("/panel");
}

export async function cikisYap() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  revalidatePath("/", "layout");
  redirect("/giris");
}
