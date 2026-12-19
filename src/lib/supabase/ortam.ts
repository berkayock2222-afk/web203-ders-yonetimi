/**
 * Supabase proje adresi ve yayımlanabilir anahtar ortam değişkenlerinden okunur.
 * (Gizli secret / service_role anahtarı uygulamada hiç kullanılmaz.)
 *
 * NEXT_PUBLIC_ değişkenleri derleme sırasında koda gömüldüğünden
 * process.env üzerinden doğrudan (statik olarak) okunmalıdır.
 */
export function supabaseAdresi(): string {
  const deger = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!deger) {
    throw new Error("NEXT_PUBLIC_SUPABASE_URL ortam değişkeni tanımlı değil.");
  }
  return deger;
}

export function supabaseAnahtari(): string {
  const deger = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!deger) {
    throw new Error("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ortam değişkeni tanımlı değil.");
  }
  return deger;
}

export const TESLIM_BUCKET = "teslim-dosyalari";
