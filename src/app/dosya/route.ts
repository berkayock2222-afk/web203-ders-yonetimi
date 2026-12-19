import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { TESLIM_BUCKET } from "@/lib/supabase/ortam";

/**
 * Private bucket'taki bir teslim dosyasını açar: kullanıcının oturumuyla kısa
 * ömürlü imzalı bağlantı üretilir ve oraya yönlendirilir. Dosyaya erişim
 * storage.objects üzerindeki RLS politikalarıyla sınırlıdır; yetkisi olmayan
 * kullanıcı için imzalı bağlantı üretilemez.
 */
export async function GET(request: NextRequest) {
  const yol = request.nextUrl.searchParams.get("yol");
  const indir = request.nextUrl.searchParams.get("indir") === "1";

  const supabase = await createClient();
  const { data: oturum } = await supabase.auth.getClaims();
  if (!oturum?.claims?.sub) {
    return NextResponse.redirect(new URL("/giris", request.url));
  }

  if (!yol) {
    return new NextResponse("Dosya yolu belirtilmedi.", { status: 400 });
  }

  const { data, error } = await supabase.storage
    .from(TESLIM_BUCKET)
    .createSignedUrl(yol, 60, indir ? { download: true } : undefined);

  if (error || !data?.signedUrl) {
    return new NextResponse(
      "Dosya bulunamadı ya da bu dosyayı görme yetkiniz yok.",
      { status: 404, headers: { "Content-Type": "text/plain; charset=utf-8" } },
    );
  }

  return NextResponse.redirect(data.signedUrl);
}
