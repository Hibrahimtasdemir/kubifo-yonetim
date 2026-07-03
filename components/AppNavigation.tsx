"use client";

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
      { href: "/", label: "Dashboard" },
      { href: "/ogrenciler", label: "Öğrenciler" },
      { href: "/siniflar", label: "Sınıflar" },
      { href: "/yoklama", label: "Yoklama" },
      { href: "/ogretmenler", label: "Öğretmenler" },
      { href: "/odemeler", label: "Ödemeler" },
    ];
  }

  if (role === "finance") {
    return [
      { href: "/", label: "Dashboard" },
      { href: "/ogrenciler", label: "Öğrenciler" },
      { href: "/odemeler", label: "Ödemeler" },
    ];
  }

  if (role === "teacher") {
    return [
      { href: "/siniflar", label: "Sınıflarım" },
      { href: "/yoklama", label: "Yoklama" },
    ];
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

  const hiddenRoutes = [
    "/giris",
    "/beklemede",
    "/yetkisiz",
  ];

  const shouldHideNavigation = hiddenRoutes.some(
    (route) => pathname === route || pathname.startsWith(`${route}/`)
  );

  if (!user || shouldHideNavigation) {
    return null;
  }

  const navigationItems = getNavigationItems(user.role);
  const homeHref = navigationItems[0]?.href ?? "/";
  const displayName = user.fullName.trim() || user.email;
  const initials = getInitials(user.fullName, user.email);

  return (
    <nav className="border-b border-slate-200 bg-white shadow-sm">
      <div className="mx-auto flex max-w-7xl flex-col gap-4 px-6 py-4 md:px-10">
        <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
          <Link
            href={homeHref}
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

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-3 rounded-2xl bg-slate-50 px-3 py-2">
              <div className="flex h-9 w-9 items-center justify-center rounded-full bg-violet-100 text-sm font-black text-violet-700">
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
              className="rounded-xl border border-red-200 bg-red-50 px-4 py-2 text-sm font-bold text-red-700 transition hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-60"
            />
          </div>
        </div>
      </div>
    </nav>
  );
}