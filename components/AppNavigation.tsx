"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { usePathname } from "next/navigation";
import LanguageSwitcher from "@/components/LanguageSwitcher";
import SignOutButton from "@/components/SignOutButton";

type AppUserRole =
  | "admin"
  | "finance"
  | "teacher"
  | "pending";

type NavigationUser = {
  fullName: string;
  email: string;
  role: AppUserRole;
};

type NavigationItem = {
  href: string;
  label: string;
  description?: string;
};

type NavigationGroup = {
  id: string;
  title: string;
  description: string;
  items: NavigationItem[];
};

type AppNavigationProps = {
  user: NavigationUser | null;
};

function isActiveRoute(
  pathname: string,
  href: string
) {
  if (href === "/") {
    return pathname === "/";
  }

  return (
    pathname === href ||
    pathname.startsWith(`${href}/`)
  );
}

function isGroupActive(
  pathname: string,
  group: NavigationGroup
) {
  return group.items.some((item) =>
    isActiveRoute(pathname, item.href)
  );
}

function getInitials(
  name: string,
  email: string
) {
  const usableName =
    name.trim() || email.split("@")[0];

  return usableName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) =>
      part.charAt(0).toUpperCase()
    )
    .join("");
}

export default function AppNavigation({
  user,
}: AppNavigationProps) {
  const t = useTranslations("Navigation");
  const pathname = usePathname();
  const navigationRef =
    useRef<HTMLElement | null>(null);

  const [
    openGroupId,
    setOpenGroupId,
  ] = useState<string | null>(null);

  const hiddenRoutes = [
    "/giris",
    "/beklemede",
    "/yetkisiz",
  ];

  const shouldHideNavigation =
    hiddenRoutes.some(
      (route) =>
        pathname === route ||
        pathname.startsWith(`${route}/`)
    );

  useEffect(() => {
    function handleClickOutside(
      event: MouseEvent
    ) {
      if (
        navigationRef.current &&
        event.target instanceof Node &&
        !navigationRef.current.contains(
          event.target
        )
      ) {
        setOpenGroupId(null);
      }
    }

    document.addEventListener(
      "mousedown",
      handleClickOutside
    );

    return () => {
      document.removeEventListener(
        "mousedown",
        handleClickOutside
      );
    };
  }, []);

  if (!user || shouldHideNavigation) {
    return null;
  }

  const directNavigationItems: NavigationItem[] =
    user.role === "admin" ||
    user.role === "finance"
      ? [
          {
            href: "/dashboard",
            label: t("dashboard"),
          },
        ]
      : [];

  let navigationGroups: NavigationGroup[] = [];

  if (user.role === "admin") {
    navigationGroups = [
      {
        id: "education",
        title: t("groups.education.title"),
        description: t(
          "groups.education.description"
        ),
        items: [
          {
            href: "/ogretmenler",
            label: t(
              "items.teachers.label"
            ),
            description: t(
              "items.teachers.description"
            ),
          },
          {
            href: "/ogrenciler",
            label: t(
              "items.students.label"
            ),
            description: t(
              "items.students.description"
            ),
          },
          {
            href: "/siniflar",
            label: t(
              "items.classes.label"
            ),
            description: t(
              "items.classes.description"
            ),
          },
          {
            href: "/donem-yonetimi",
            label: t(
              "items.termManagement.label"
            ),
            description: t(
              "items.termManagement.description"
            ),
          },
          {
            href: "/yoklama",
            label: t(
              "items.attendance.label"
            ),
            description: t(
              "items.attendance.description"
            ),
          },
        ],
      },
      {
        id: "finance",
        title: t("groups.finance.title"),
        description: t(
          "groups.finance.description"
        ),
        items: [
          {
            href: "/odemeler",
            label: t(
              "items.payments.label"
            ),
            description: t(
              "items.payments.description"
            ),
          },
          {
            href: "/giderler",
            label: t(
              "items.expenses.label"
            ),
            description: t(
              "items.expenses.description"
            ),
          },
          {
            href: "/giderler/kategoriler",
            label: t(
              "items.expenseCategories.label"
            ),
            description: t(
              "items.expenseCategories.description"
            ),
          },
          {
            href: "/kasa-banka",
            label: t(
              "items.cashBank.label"
            ),
            description: t(
              "items.cashBank.description"
            ),
          },
          {
            href: "/aidat-takip",
            label: t(
              "items.feeTracking.label"
            ),
            description: t(
              "items.feeTracking.description"
            ),
          },
          {
            href: "/finans-raporlari",
            label: t(
              "items.financeReport.label"
            ),
            description: t(
              "items.financeReport.description"
            ),
          },
        ],
      },
      {
        id: "association",
        title: t(
          "groups.association.title"
        ),
        description: t(
          "groups.association.description"
        ),
        items: [
          {
            href: "/yonetim-kurulu",
            label: t(
              "items.board.label"
            ),
            description: t(
              "items.board.description"
            ),
          },
          {
            href: "/uyeler",
            label: t(
              "items.members.label"
            ),
            description: t(
              "items.members.description"
            ),
          },
          {
            href: "/bagiscilar",
            label: t(
              "items.donors.label"
            ),
            description: t(
              "items.donors.description"
            ),
          },
        ],
      },
      {
        id: "venue",
        title: t("groups.venue.title"),
        description: t(
          "groups.venue.description"
        ),
        items: [
          {
            href: "/mekan-kullanimi",
            label: t(
              "items.venues.label"
            ),
            description: t(
              "items.venues.description"
            ),
          },
        ],
      },
      {
        id: "system",
        title: t("groups.system.title"),
        description: t(
          "groups.system.description"
        ),
        items: [
          {
            href: "/kullanicilar",
            label: t(
              "items.users.label"
            ),
            description: t(
              "items.users.description"
            ),
          },
          {
            href: "/islem-gecmisi",
            label: t(
              "items.auditLog.label"
            ),
            description: t(
              "items.auditLog.description"
            ),
          },
        ],
      },
    ];
  }

  if (user.role === "finance") {
    navigationGroups = [
      {
        id: "education",
        title: t("groups.education.title"),
        description: t(
          "groups.education.financeDescription"
        ),
        items: [
          {
            href: "/ogrenciler",
            label: t(
              "items.students.label"
            ),
            description: t(
              "items.students.financeDescription"
            ),
          },
          {
            href: "/siniflar",
            label: t(
              "items.classes.label"
            ),
            description: t(
              "items.classes.financeDescription"
            ),
          },
        ],
      },
      {
        id: "finance",
        title: t("groups.finance.title"),
        description: t(
          "groups.finance.description"
        ),
        items: [
          {
            href: "/odemeler",
            label: t(
              "items.payments.label"
            ),
            description: t(
              "items.payments.financeDescription"
            ),
          },
          {
            href: "/giderler",
            label: t(
              "items.expenses.label"
            ),
            description: t(
              "items.expenses.financeDescription"
            ),
          },
          {
            href: "/kasa-banka",
            label: t(
              "items.cashBank.label"
            ),
            description: t(
              "items.cashBank.description"
            ),
          },
          {
            href: "/finans-raporlari",
            label: t(
              "items.financeReport.label"
            ),
            description: t(
              "items.financeReport.financeDescription"
            ),
          },
        ],
      },
      {
        id: "association",
        title: t(
          "groups.association.title"
        ),
        description: t(
          "groups.association.financeDescription"
        ),
        items: [
          {
            href: "/uyeler",
            label: t(
              "items.members.label"
            ),
            description: t(
              "items.members.financeDescription"
            ),
          },
          {
            href: "/bagiscilar",
            label: t(
              "items.donors.label"
            ),
            description: t(
              "items.donors.description"
            ),
          },
        ],
      },
    ];
  }

  if (user.role === "teacher") {
    navigationGroups = [
      {
        id: "education",
        title: t("groups.education.title"),
        description: t(
          "groups.education.teacherDescription"
        ),
        items: [
          {
            href: "/siniflar",
            label: t(
              "items.myClasses.label"
            ),
            description: t(
              "items.myClasses.description"
            ),
          },
        ],
      },
    ];
  }

  const roleLabels: Record<AppUserRole, string> = {
    admin: t("roles.admin"),
    finance: t("roles.finance"),
    teacher: t("roles.teacher"),
    pending: t("roles.pending"),
  };

  const displayName =
    user.fullName.trim() || user.email;

  const initials = getInitials(
    user.fullName,
    user.email
  );

  return (
    <nav
      ref={navigationRef}
      className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 shadow-sm backdrop-blur"
    >
      <div className="mx-auto max-w-7xl px-4 py-4 sm:px-6 md:px-10">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <Link
            href="/"
            className="flex w-fit items-center gap-3"
          >
            <Image
              src="/kubifo-logo.jpg"
              alt={t("logoAlt")}
              width={52}
              height={52}
              className="rounded-xl"
              priority
            />

            <span className="flex flex-col leading-tight">
              <span className="text-xl font-black tracking-[0.08em] text-[#264253]">
                KUBIF
                <span className="text-[#D9695D]">
                  O
                </span>
              </span>

              <span className="mt-1 text-xs font-medium text-slate-500">
                {t("tagline")}
              </span>
            </span>
          </Link>

          <div className="flex flex-wrap items-center gap-3">
            <LanguageSwitcher />

            <div className="flex items-center gap-3 rounded-2xl bg-slate-50 px-3 py-2">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-violet-100 text-sm font-black text-violet-700">
                {initials}
              </div>

              <div className="leading-tight">
                <p className="max-w-44 truncate text-sm font-bold text-slate-800">
                  {displayName}
                </p>

                <span className="mt-1 inline-block rounded-full bg-violet-100 px-2 py-0.5 text-xs font-bold text-violet-700">
                  {roleLabels[user.role]}
                </span>
              </div>
            </div>

            <SignOutButton
              label={t("signOut")}
              className="group inline-flex h-11 items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-red-600 to-rose-600 px-3 pr-4 text-sm font-black text-white shadow-sm transition duration-200 hover:-translate-y-0.5 hover:from-red-700 hover:to-rose-700 hover:shadow-md disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:translate-y-0"
            />
          </div>
        </div>

        <div className="mt-5 border-t border-slate-100 pt-4">
          <div className="flex flex-wrap items-stretch gap-2">
            {directNavigationItems.map(
              (item) => {
                const active =
                  openGroupId === null &&
                  isActiveRoute(
                    pathname,
                    item.href
                  );

                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() =>
                      setOpenGroupId(null)
                    }
                    className={`flex min-w-[9rem] flex-1 items-center justify-center rounded-xl px-4 py-2.5 text-sm font-black tracking-wide transition ${
                      active
                        ? "bg-[#264253] text-white shadow-sm"
                        : "bg-slate-50 text-slate-700 hover:bg-slate-100 hover:text-[#264253]"
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              }
            )}

            {navigationGroups.map(
              (group) => {
                const routeActive =
                  isGroupActive(
                    pathname,
                    group
                  );

                const open =
                  openGroupId === group.id;

                const active =
                  open ||
                  (openGroupId === null &&
                    routeActive);

                return (
                  <div
                    key={group.id}
                    className="relative min-w-[9rem] flex-1"
                  >
                    <button
                      type="button"
                      onClick={() =>
                        setOpenGroupId(
                          open
                            ? null
                            : group.id
                        )
                      }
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
                          open
                            ? "rotate-180"
                            : ""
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
                            {
                              group.description
                            }
                          </p>
                        </div>

                        <div className="mt-2 space-y-1">
                          {group.items.map(
                            (item) => {
                              const itemActive =
                                isActiveRoute(
                                  pathname,
                                  item.href
                                );

                              return (
                                <Link
                                  key={
                                    item.href
                                  }
                                  href={
                                    item.href
                                  }
                                  onClick={() =>
                                    setOpenGroupId(
                                      null
                                    )
                                  }
                                  className={`group/item block rounded-xl border px-3 py-3 transition duration-200 ${
                                    itemActive
                                      ? "border-[#264253]/20 bg-[#edf4f7] text-[#264253] shadow-sm"
                                      : "border-transparent text-slate-700 hover:-translate-y-0.5 hover:border-[#264253]/15 hover:bg-[#edf4f7] hover:text-[#264253] hover:shadow-sm"
                                  }`}
                                >
                                  <div className="flex items-start justify-between gap-3">
                                    <div>
                                      <p className="text-sm font-black">
                                        {
                                          item.label
                                        }
                                      </p>

                                      {item.description && (
                                        <p
                                          className={`mt-1 text-xs ${
                                            itemActive
                                              ? "text-[#264253]/70"
                                              : "text-slate-500 group-hover/item:text-[#264253]/70"
                                          }`}
                                        >
                                          {
                                            item.description
                                          }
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
                            }
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                );
              }
            )}
          </div>
        </div>
      </div>
    </nav>
  );
}
