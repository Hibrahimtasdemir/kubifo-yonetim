"use client";

import { useEffect, useRef, useState } from "react";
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
  description?: string;
};

type NavigationGroup = {
  title: string;
  description: string;
  items: NavigationItem[];
};

type AppNavigationProps = {
  user: NavigationUser | null;
};

function getDirectNavigationItems(role: AppUserRole): NavigationItem[] {
  if (role === "admin" || role === "finance") {
    return [{ href: "/dashboard", label: "DASHBOARD" }];
  }

  return [];
}

function getNavigationGroups(role: AppUserRole): NavigationGroup[] {
  if (role === "admin") {
    return [
      {
        title: "EĞİTİM",
        description: "Öğrenci, sınıf ve yoklama",
        items: [
          {
            href: "/ogretmenler",
            label: "Öğretmenler",
            description: "Öğretmen kayıtları",
          },
          {
            href: "/ogrenciler",
            label: "Öğrenciler",
            description: "Öğrenci kayıtları ve profiller",
          },
          {
            href: "/siniflar",
            label: "Sınıflar",
            description: "Sınıf ve ders planları",
          },
          {
            href: "/donem-yonetimi",
            label: "Dönem Yönetimi",
            description: "Dönem başlangıç ve bitiş tarihleri",},
          
          {
            href: "/yoklama",
            label: "Yoklama",
            description: "Haftalık yoklama işlemleri",
          },
        ],
      },
      {
        title: "FİNANS",
        description: "Gelir, gider ve raporlar",
        items: [
          {
            href: "/odemeler",
            label: "Ödemeler",
            description: "Aidat, bağış ve diğer gelirler",
          },
          {
            href: "/giderler",
            label: "Giderler",
            description: "Dernek gider kayıtları",
          },
          {
            href: "/giderler/kategoriler",
            label: "Gider Kategorileri",
            description: "Gider sınıflandırmaları",
          },
          {
            href: "/kasa-banka",
            label: "Kasa & Banka",
            description: "Kasa ve banka bakiyesi",
          },
          {
  href: "/aidat-takip",
  label: "Aidat Takip",
  description: "Üye aidatlarının takibi",
},
          {
            href: "/finans-raporlari",
            label: "Finans Raporu",
            description: "Aylık rapor ve Excel çıktısı",
          },
        ],
      },
      {
        title: "DERNEK",
        description: "Üye, bağışçı ve kurul",
        items: [
          {
            href: "/yonetim-kurulu",
            label: "Yönetim Kurulu",
            description: "Kurul üyeleri ve görevleri",
          },
          {
            href: "/uyeler",
            label: "Üyeler",
            description: "Dernek üyeleri ve aidatları",
          },
          {
            href: "/bagiscilar",
            label: "Bağışçılar",
            description: "Bağışçı kayıtları",
          },
          
        ],
      },
      {
        title: "MEKÂN",
        description: "Rezervasyon ve kullanım",
        items: [
          {
            href: "/mekan-kullanimi",
            label: "Mekânlar",
            description: "Mekân kullanımı ve rezervasyonlar",
          },
        ],
      },
      {
        title: "SİSTEM",
        description: "Yetki ve denetim",
        items: [
          {
            href: "/kullanicilar",
            label: "Kullanıcılar",
            description: "Kullanıcı ve rol yönetimi",
          },
          {
            href: "/islem-gecmisi",
            label: "İşlem Geçmişi",
            description: "Audit log ve denetim kayıtları",
          },
        ],
      },
    ];
  }

  if (role === "finance") {
    return [
      {
        title: "Eğitim",
        description: "Öğrenci ve sınıf bilgileri",
        items: [
          {
            href: "/ogrenciler",
            label: "Öğrenciler",
            description: "Öğrenci kayıtları",
          },
          {
            href: "/siniflar",
            label: "Sınıflar",
            description: "Sınıf bilgileri",
          },
        ],
      },
      {
        title: "Finans",
        description: "Gelir, gider ve raporlar",
        items: [
          {
            href: "/odemeler",
            label: "Ödemeler",
            description: "Gelir ve makbuz kayıtları",
          },
          {
            href: "/giderler",
            label: "Giderler",
            description: "Gider kayıtları",
          },
          {
            href: "/kasa-banka",
            label: "Kasa & Banka",
            description: "Kasa ve banka bakiyesi",
          },
          {
            href: "/finans-raporlari",
            label: "Finans Raporu",
            description: "Aylık finans özeti",
          },
        ],
      },
      {
        title: "Dernek",
        description: "Üye ve bağışçı takibi",
        items: [
          {
            href: "/uyeler",
            label: "Üyeler",
            description: "Üyelik aidatı takibi",
          },
          {
            href: "/bagiscilar",
            label: "Bağışçılar",
            description: "Bağışçı kayıtları",
          },
        ],
      },
    ];
  }

  if (role === "teacher") {
    return [
      {
        title: "Eğitim",
        description: "Sınıf ve yoklama işlemleri",
        items: [
          {
            href: "/siniflar",
            label: "Sınıflarım",
            description: "Sorumlu olunan sınıflar",
          },
        ],
      },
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

function isGroupActive(pathname: string, group: NavigationGroup) {
  return group.items.some((item) => isActiveRoute(pathname, item.href));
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
  const navigationRef = useRef<HTMLElement | null>(null);
  const [openGroupTitle, setOpenGroupTitle] = useState<string | null>(null);

  const hiddenRoutes = ["/giris", "/beklemede", "/yetkisiz"];

  const shouldHideNavigation = hiddenRoutes.some(
    (route) => pathname === route || pathname.startsWith(`${route}/`),
  );

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        navigationRef.current &&
        event.target instanceof Node &&
        !navigationRef.current.contains(event.target)
      ) {
        setOpenGroupTitle(null);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  if (!user || shouldHideNavigation) {
    return null;
  }

  const directNavigationItems = getDirectNavigationItems(user.role);
  const navigationGroups = getNavigationGroups(user.role);

  const displayName = user.fullName.trim() || user.email;
  const initials = getInitials(user.fullName, user.email);

  return (
    <nav
      ref={navigationRef}
      className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 shadow-sm backdrop-blur"
    >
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
  className="group inline-flex h-11 items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-red-600 to-rose-600 px-3 pr-4 text-sm font-black text-white shadow-sm transition duration-200 hover:-translate-y-0.5 hover:from-red-700 hover:to-rose-700 hover:shadow-md disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:translate-y-0"
/>
          </div>
        </div>

        <div className="mt-5 border-t border-slate-100 pt-4">
          <div className="flex flex-wrap items-stretch gap-2">
         {directNavigationItems.map((item) => {
  const active =
    openGroupTitle === null &&
    isActiveRoute(pathname, item.href);

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setOpenGroupTitle(null)}
                  className={`flex min-w-[9rem] flex-1 items-center justify-center rounded-xl px-4 py-2.5 text-sm font-black tracking-wide transition ${
                    active
                      ? "bg-[#264253] text-white shadow-sm"
                      : "bg-slate-50 text-slate-700 hover:bg-slate-100 hover:text-[#264253]"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}

            {navigationGroups.map((group) => {
  const routeActive = isGroupActive(pathname, group);
  const open = openGroupTitle === group.title;

  const active =
    open || (openGroupTitle === null && routeActive);

              return (
                <div
  key={group.title}
  className="relative min-w-[9rem] flex-1"
>
               <button
  type="button"
  onClick={() => setOpenGroupTitle(open ? null : group.title)}
  className={`flex w-full items-center justify-between gap-3 rounded-xl border px-4 py-2.5 text-sm font-bold transition ${
  active
    ? "border-[#264253] bg-[#264253] text-white shadow-sm"
    : "border-transparent bg-slate-50 text-slate-700 hover:bg-slate-100 hover:text-[#264253]"
}`}
  aria-expanded={open}
>
                    <span>{group.title}</span>

                    <span
                      className={`text-xs transition ${
                        open ? "rotate-180" : ""
                      }`}
                    >
                      ▼
                    </span>
                  </button>

                  {open && (
                    <div className="mt-2 w-full rounded-2xl border border-slate-200 bg-white p-2 shadow-xl xl:absolute xl:left-0 xl:w-80">
                      <div className="border-b border-slate-100 px-3 py-2">
                        <p className="text-sm font-black text-slate-900">
                          {group.title}
                        </p>

                        <p className="mt-1 text-xs text-slate-500">
                          {group.description}
                        </p>
                      </div>

                      <div className="mt-2 space-y-1">
                        {group.items.map((item) => {
                          const itemActive = isActiveRoute(pathname, item.href);

                          return (
                            <Link
                              key={item.href}
                              href={item.href}
                              onClick={() => setOpenGroupTitle(null)}
                              className={`group/item block rounded-xl border px-3 py-3 transition duration-200 ${
                                itemActive
                                  ? "border-[#264253]/20 bg-[#edf4f7] text-[#264253] shadow-sm"
                                  : "border-transparent text-slate-700 hover:-translate-y-0.5 hover:border-[#264253]/15 hover:bg-[#edf4f7] hover:text-[#264253] hover:shadow-sm"
                              }`}
                            >
                              <div className="flex items-start justify-between gap-3">
                                <div>
                                  <p className="text-sm font-black">
                                    {item.label}
                                  </p>

                                  {item.description && (
                                    <p
                                      className={`mt-1 text-xs ${
                                        itemActive
                                          ? "text-[#264253]/70"
                                          : "text-slate-500 group-hover/item:text-[#264253]/70"
                                      }`}
                                    >
                                      {item.description}
                                    </p>
                                  )}
                                </div>

                                <span
                                  className={`mt-0.5 text-xs font-black transition ${
                                    itemActive
                                      ? "text-[#264253]"
                                      : "text-slate-300 group-hover/item:translate-x-0.5 group-hover/item:text-[#264253]"
                                  }`}
                                >
                                  ▶
                                </span>
                              </div>
                            </Link>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </nav>
  );
}
