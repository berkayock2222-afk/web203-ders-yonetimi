import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import type { Database } from "@/lib/database.types";

// Oturum açmadan erişilebilen sayfalar.
const ACIK_SAYFALAR = ["/", "/giris", "/kayit"];

/**
 * Her istekte Supabase oturumunu yeniler ve korumalı sayfalara yalnızca
 * oturum açmış kullanıcıların erişmesini sağlar.
 */
export async function proxy(request: NextRequest) {
  let yanit = NextResponse.next({ request });

  const supabase = createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cerezler, basliklar) {
          cerezler.forEach(({ name, value }) => request.cookies.set(name, value));
          yanit = NextResponse.next({ request });
          cerezler.forEach(({ name, value, options }) =>
            yanit.cookies.set(name, value, options),
          );
          Object.entries(basliklar ?? {}).forEach(([anahtar, deger]) =>
            yanit.headers.set(anahtar, deger),
          );
        },
      },
    },
  );

  // getClaims, JWT'yi doğrular ve gerekirse oturumu yeniler.
  const { data } = await supabase.auth.getClaims();
  const oturumVar = Boolean(data?.claims?.sub);
  const yol = request.nextUrl.pathname;

  if (!oturumVar && !ACIK_SAYFALAR.includes(yol)) {
    const url = request.nextUrl.clone();
    url.pathname = "/giris";
    url.search = "";
    return yonlendir(url, yanit);
  }

  if (oturumVar && (yol === "/giris" || yol === "/kayit")) {
    const url = request.nextUrl.clone();
    url.pathname = "/panel";
    url.search = "";
    return yonlendir(url, yanit);
  }

  return yanit;
}

// Yönlendirirken yenilenmiş oturum çerezlerini kaybetmemek için kopyalarız.
function yonlendir(url: URL, kaynak: NextResponse) {
  const yonlendirme = NextResponse.redirect(url);
  kaynak.cookies.getAll().forEach((cerez) => yonlendirme.cookies.set(cerez));
  return yonlendirme;
}

export const config = {
  matcher: [
    // Statik dosyalar ve görseller hariç bütün yollar.
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
