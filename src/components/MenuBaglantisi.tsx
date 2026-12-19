"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export function MenuBaglantisi({ href, children }: { href: string; children: React.ReactNode }) {
  const yol = usePathname();
  const aktif = yol === href || (href !== "/yonetim" && yol.startsWith(`${href}/`));
  return (
    <Link
      href={href}
      className={`rounded-md px-3 py-1.5 text-sm font-medium transition ${
        aktif ? "bg-indigo-50 text-indigo-700" : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
      }`}
    >
      {children}
    </Link>
  );
}
