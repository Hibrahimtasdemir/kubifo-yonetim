"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const navigationItems = [
  {
    href: "/",
    label: "Dashboard",
  },
  {
    href: "/ogrenciler",
    label: "Öğrenciler",
  },
  {
    href: "/siniflar",
    label: "Sınıflar",
  },
  {
  href: "/yoklama",
  label: "Yoklama",
},
  {
    href: "/ogretmenler",
    label: "Öğretmenler",
  },
  {
  href: "/odemeler",
  label: "Ödemeler",
},
];

function isActiveRoute(pathname: string, href: string) {
  if (href === "/") {
    return pathname === "/";
  }

  return pathname === href || pathname.startsWith(`${href}/`);
}

export default function AppNavigation() {
  const pathname = usePathname();

  return (
    <nav className="border-b border-slate-200 bg-white shadow-sm">
      <div className="mx-auto flex max-w-7xl flex-col gap-4 px-6 py-4 md:flex-row md:items-center md:justify-between md:px-10">
        <Link
          href="/"
          className="text-lg font-black tracking-tight text-slate-900"
        >
          KUBIFO <span className="text-blue-600">Yönetim</span>
        </Link>

        <div className="flex flex-wrap gap-2">
          {navigationItems.map((item) => {
            const active = isActiveRoute(pathname, item.href);

            return (
              <Link
                key={item.href}
                href={item.href}
                className={`rounded-xl px-4 py-2 text-sm font-semibold transition ${
                  active
                    ? "bg-blue-600 text-white shadow-sm"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </div>
      </div>
    </nav>
  );
}