"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import SignOutButton from "@/components/SignOutButton";

type AppUserRole = "admin" | "finance" | "teacher" | "pending";

type NavigationUser = {
  fullName: string;
  email: string;
  role: AppUserRole;
  roleLabel: string;
};

type NavigationItem = {
  href: string;
  label: string;
};

type AppNavigationProps = {
  user: NavigationUser | null;
};

function getNavigationItems(role: AppUserRole): NavigationItem[] {
  if (role === "admin") {
    return [
      { href: "/dashboard", label: "Dashboard" },
      { href: "/yonetim-kurulu", label: "Yönetim Kurulu" },
      { href: "/uyeler", label: "Üyeler" },
      { href: "/bagiscilar", label: "Bağışçılar" },
      { href: "/ogretmenler", label: "Öğretmenler" },
      { href: "/siniflar", label: "Sınıflar" },
      { href: "/ogrenciler", label: "Öğrenciler" },
      { href: "/yoklama", label: "Yoklama" },
      { href: "/kullanicilar", label: "Kullanıcılar" },
      { href: "/mekan-kullanimi", label: "Mekânlar" },
      { href: "/odemeler", label: "Ödemeler" },
      { href: "/giderler", label: "Giderler" },
      { href: "/giderler/kategoriler", label: "Gider Kategorileri" },
      { href: "/kasa-banka", label: "Kasa & Banka" },
      { href: "/finans-raporlari", label: "Finans Raporu" },
      { href: "/islem-gecmisi", label: "İşlem Geçmişi" },
    ];
  }

  if (role === "finance") {
    return [
      { href: "/dashboard", label: "Dashboard" },
      { href: "/ogrenciler", label: "Öğrenciler" },
      { href: "/uyeler", label: "Üyeler" },
      { href: "/bagiscilar", label: "Bağışçılar" },
      { href: "/siniflar", label: "Sınıflar" },
      { href: "/odemeler", label: "Ödemeler" },
      { href: "/giderler", label: "Giderler" },
      { href: "/kasa-banka", label: "Kasa & Banka" },
      { href: "/finans-raporlari", label: "Finans Raporu" },
    ];
  }

  if (role === "teacher") {
    return [{ href: "/siniflar", label: "Sınıflarım" }];
  }

  return [];
}

function isActiveRoute(pathname: string, href: string) {
  if (href === "/") {
    return pathname === "/";
  }

  return pathname === href || pathname.startsWith(`${href}/`);
}

function getInitials(name: string, email: string) {
  const usableName = name.trim() || email.split("@")[0];

  return usableName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join("");
}

export default function AppNavigation({ user }: AppNavigationProps) {
  const pathname = usePathname();

  const hiddenRoutes = ["/giris", "/beklemede", "/yetkisiz"];

  const shouldHideNavigation = hiddenRoutes.some(
    (route) => pathname === route || pathname.startsWith(`${route}/`)
  );

  if (!user || shouldHideNavigation) {
    return null;
  }

  const navigationItems = getNavigationItems(user.role);

  const displayName = user.fullName.trim() || user.email;
  const initials = getInitials(user.fullName, user.email);

  return (
    <nav className="border-b border-slate-200 bg-white shadow-sm">
      <div className="mx-auto max-w-7xl px-6 py-4 md:px-10">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <Link href="/" className="flex w-fit items-center gap-3">
            <Image
              src="/kubifo-logo.jpg"
              alt="Kubifo Logo"
              width={52}
              height={52}
              className="rounded-xl"
              priority
            />

            <span className="flex flex-col leading-tight">
              <span className="text-xl font-black tracking-[0.08em] text-[#264253]">
                KUBIF<span className="text-[#D9695D]">O</span>
              </span>

              <span className="mt-1 text-xs font-medium text-slate-500">
                Wahre Kunst bleibt unvergänglich.
              </span>
            </span>
          </Link>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-3 rounded-2xl bg-slate-50 px-3 py-2">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-violet-100 text-sm font-black text-violet-700">
                {initials}
              </div>

              <div className="leading-tight">
                <p className="max-w-44 truncate text-sm font-bold text-slate-800">
                  {displayName}
                </p>

                <span className="mt-1 inline-block rounded-full bg-violet-100 px-2 py-0.5 text-xs font-bold text-violet-700">
                  {user.roleLabel}
                </span>
              </div>
            </div>

            <SignOutButton
              label="Çıkış"
              className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm font-bold text-red-700 transition hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-60"
            />
          </div>
        </div>

        <div className="mt-5 border-t border-slate-100 pt-4">
          <div className="flex gap-2 overflow-x-auto pb-1">
            {navigationItems.map((item) => {
              const active = isActiveRoute(pathname, item.href);

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`shrink-0 rounded-xl px-4 py-2.5 text-sm font-bold transition ${
                    active
                      ? "bg-[#264253] text-white shadow-sm"
                      : "text-slate-600 hover:bg-slate-100 hover:text-[#264253]"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </div>
        </div>
      </div>
    </nav>
  );
}