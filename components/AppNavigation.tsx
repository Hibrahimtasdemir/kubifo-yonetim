"use client";

import {
  useEffect,
  useRef,
  useState,
} from "react";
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

function MenuIcon({
  open,
}: {
  open: boolean;
}) {
  return (
    <span
      aria-hidden="true"
      className="relative block h-5 w-5"
    >
      <span
        className={`absolute left-0 top-1 h-0.5 w-5 rounded-full bg-current transition ${
          open
            ? "translate-y-1.5 rotate-45"
            : ""
        }`}
      />

      <span
        className={`absolute left-0 top-2.5 h-0.5 w-5 rounded-full bg-current transition ${
          open ? "opacity-0" : ""
        }`}
      />

      <span
        className={`absolute left-0 top-4 h-0.5 w-5 rounded-full bg-current transition ${
          open
            ? "-translate-y-1.5 -rotate-45"
            : ""
        }`}
      />
    </span>
  );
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

  const [
    mobileMenuOpen,
    setMobileMenuOpen,
  ] = useState(false);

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
        setMobileMenuOpen(false);
      }
    }

    function handleEscape(
      event: KeyboardEvent
    ) {
      if (event.key === "Escape") {
        setOpenGroupId(null);
        setMobileMenuOpen(false);
      }
    }

    document.addEventListener(
      "mousedown",
      handleClickOutside
    );

    document.addEventListener(
      "keydown",
      handleEscape
    );

    return () => {
      document.removeEventListener(
        "mousedown",
        handleClickOutside
      );

      document.removeEventListener(
        "keydown",
        handleEscape
      );
    };
  }, []);

  if (!user || shouldHideNavigation) {
    return null;
  }

  const directNavigationItems: NavigationItem[] =
    user.role !== "pending"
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
            href: "/mufredat",
            label: t(
              "items.curriculum.label"
            ),
            description: t(
              "items.curriculum.description"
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
            href: "/ayarlar/ucret-tarifeleri",
            label: t(
              "items.feePlans.label"
            ),
            description: t(
              "items.feePlans.description"
            ),
          },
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
    ];
  }

  const roleLabels: Record<
    AppUserRole,
    string
  > = {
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
      className="sticky top-0 z-50 border-b border-slate-200 bg-white/95 shadow-sm backdrop-blur"
    >
      <div className="mx-auto max-w-[1500px] px-4 sm:px-6 md:px-8">
        <div className="flex h-[72px] items-center justify-between gap-3">
          <Link
            href="/"
            onClick={() => {
              setOpenGroupId(null);
              setMobileMenuOpen(false);
            }}
            className="flex min-w-0 shrink-0 items-center gap-3"
          >
            <Image
              src="/kubifo-logo.jpg"
              alt={t("logoAlt")}
              width={46}
              height={46}
              className="h-11 w-11 rounded-xl object-contain"
              priority
            />

            <span className="hidden min-w-0 flex-col leading-tight sm:flex">
              <span className="text-lg font-black tracking-[0.08em] text-[#264253]">
                KUBIF
                <span className="text-[#D9695D]">
                  O
                </span>
              </span>

              <span className="mt-0.5 max-w-48 truncate text-[11px] font-medium text-slate-500">
                {t("tagline")}
              </span>
            </span>
          </Link>

          <div className="hidden min-w-0 flex-1 items-center justify-center gap-1.5 xl:flex">
            {directNavigationItems.map(
              (item) => {
                const active =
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
                    className={`inline-flex min-h-10 items-center rounded-xl px-3.5 py-2 text-sm font-black transition ${
                      active
                        ? "bg-[#264253] text-white shadow-sm"
                        : "text-slate-700 hover:bg-slate-100 hover:text-[#264253]"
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

                return (
                  <div
                    key={group.id}
                    className="relative"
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
                      className={`inline-flex min-h-10 items-center gap-2 rounded-xl border px-3.5 py-2 text-sm font-bold transition ${
                        routeActive || open
                          ? "border-[#264253]/15 bg-[#edf4f7] text-[#264253]"
                          : "border-transparent text-slate-700 hover:bg-slate-100 hover:text-[#264253]"
                      }`}
                      aria-expanded={open}
                      aria-haspopup="menu"
                    >
                      <span className="whitespace-nowrap">
                        {group.title}
                      </span>

                      <span
                        aria-hidden="true"
                        className={`text-[10px] transition ${
                          open
                            ? "rotate-180"
                            : ""
                        }`}
                      >
                        ▼
                      </span>
                    </button>

                    {open && (
                      <div
                        role="menu"
                        className="absolute left-1/2 top-[calc(100%+0.75rem)] w-80 -translate-x-1/2 rounded-2xl border border-slate-200 bg-white p-2 shadow-2xl"
                      >
                        <div className="rounded-xl bg-slate-50 px-3 py-3">
                          <p className="text-sm font-black text-slate-950">
                            {group.title}
                          </p>

                          <p className="mt-1 text-xs leading-5 text-slate-500">
                            {group.description}
                          </p>
                        </div>

                        <div className="mt-2 grid gap-1">
                          {group.items.map(
                            (item) => {
                              const itemActive =
                                isActiveRoute(
                                  pathname,
                                  item.href
                                );

                              return (
                                <Link
                                  key={item.href}
                                  href={item.href}
                                  role="menuitem"
                                  onClick={() =>
                                    setOpenGroupId(
                                      null
                                    )
                                  }
                                  className={`group/item rounded-xl border px-3 py-3 transition ${
                                    itemActive
                                      ? "border-[#264253]/20 bg-[#edf4f7] text-[#264253]"
                                      : "border-transparent text-slate-700 hover:border-slate-200 hover:bg-slate-50 hover:text-[#264253]"
                                  }`}
                                >
                                  <div className="flex items-start justify-between gap-3">
                                    <div className="min-w-0">
                                      <p className="text-sm font-black">
                                        {item.label}
                                      </p>

                                      {item.description && (
                                        <p className="mt-1 text-xs leading-5 text-slate-500">
                                          {
                                            item.description
                                          }
                                        </p>
                                      )}
                                    </div>

                                    <span
                                      aria-hidden="true"
                                      className="mt-0.5 shrink-0 text-xs font-black text-slate-300 transition group-hover/item:translate-x-0.5 group-hover/item:text-[#264253]"
                                    >
                                      →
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

          <div className="hidden shrink-0 items-center gap-2 xl:flex">
            <LanguageSwitcher />

            <div className="flex min-w-0 items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-violet-100 text-xs font-black text-violet-700">
                {initials}
              </div>

              <div className="hidden min-w-0 xl:block">
                <p className="max-w-36 truncate text-xs font-bold text-slate-800">
                  {displayName}
                </p>

                <p className="mt-0.5 text-[10px] font-bold text-violet-700">
                  {roleLabels[user.role]}
                </p>
              </div>
            </div>

            <SignOutButton
              label={t("signOut")}
              className="inline-flex min-h-10 items-center justify-center rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-black text-red-700 transition hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-60"
            />
          </div>

          <div className="flex shrink-0 items-center gap-2 xl:hidden">
            <LanguageSwitcher />

            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(
                  (current) => !current
                );
                setOpenGroupId(null);
              }}
              className={`inline-flex h-11 w-11 items-center justify-center rounded-xl border transition ${
                mobileMenuOpen
                  ? "border-[#264253] bg-[#264253] text-white"
                  : "border-slate-200 bg-white text-[#264253] hover:bg-slate-50"
              }`}
              aria-expanded={mobileMenuOpen}
              aria-controls="kubifo-mobile-navigation"
              aria-label={
                mobileMenuOpen
                  ? t("mobileMenu.close")
                  : t("mobileMenu.open")
              }
            >
              <MenuIcon
                open={mobileMenuOpen}
              />
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <div
            id="kubifo-mobile-navigation"
            className="border-t border-slate-100 pb-4 pt-4 xl:hidden"
          >
            <div className="mb-4 flex items-center gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-violet-100 text-sm font-black text-violet-700">
                {initials}
              </div>

              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-black text-slate-900">
                  {displayName}
                </p>

                <p className="mt-1 truncate text-xs text-slate-500">
                  {user.email}
                </p>
              </div>

              <span className="shrink-0 rounded-full bg-violet-100 px-2.5 py-1 text-[11px] font-black text-violet-700">
                {roleLabels[user.role]}
              </span>
            </div>

            <div className="grid gap-2">
              {directNavigationItems.map(
                (item) => {
                  const active =
                    isActiveRoute(
                      pathname,
                      item.href
                    );

                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() =>
                        setMobileMenuOpen(
                          false
                        )
                      }
                      className={`flex min-h-11 items-center justify-between rounded-xl px-4 py-3 text-sm font-black transition ${
                        active
                          ? "bg-[#264253] text-white"
                          : "border border-slate-200 bg-white text-slate-800 hover:bg-slate-50"
                      }`}
                    >
                      <span>{item.label}</span>
                      <span aria-hidden="true">
                        →
                      </span>
                    </Link>
                  );
                }
              )}

              {navigationGroups.map(
                (group) => {
                  const open =
                    openGroupId ===
                    group.id;

                  const routeActive =
                    isGroupActive(
                      pathname,
                      group
                    );

                  return (
                    <div
                      key={group.id}
                      className="overflow-hidden rounded-2xl border border-slate-200 bg-white"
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
                        className={`flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition ${
                          routeActive
                            ? "bg-[#edf4f7] text-[#264253]"
                            : "text-slate-800 hover:bg-slate-50"
                        }`}
                        aria-expanded={open}
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-black">
                            {group.title}
                          </p>

                          <p className="mt-1 line-clamp-2 text-xs leading-5 text-slate-500">
                            {group.description}
                          </p>
                        </div>

                        <span
                          aria-hidden="true"
                          className={`shrink-0 text-xs transition ${
                            open
                              ? "rotate-180"
                              : ""
                          }`}
                        >
                          ▼
                        </span>
                      </button>

                      {open && (
                        <div className="grid gap-1 border-t border-slate-100 p-2">
                          {group.items.map(
                            (item) => {
                              const itemActive =
                                isActiveRoute(
                                  pathname,
                                  item.href
                                );

                              return (
                                <Link
                                  key={item.href}
                                  href={item.href}
                                  onClick={() => {
                                    setOpenGroupId(
                                      null
                                    );
                                    setMobileMenuOpen(
                                      false
                                    );
                                  }}
                                  className={`rounded-xl border px-3 py-3 transition ${
                                    itemActive
                                      ? "border-[#264253]/20 bg-[#edf4f7] text-[#264253]"
                                      : "border-transparent text-slate-700 hover:bg-slate-50"
                                  }`}
                                >
                                  <div className="flex items-start justify-between gap-3">
                                    <div className="min-w-0">
                                      <p className="text-sm font-black">
                                        {item.label}
                                      </p>

                                      {item.description && (
                                        <p className="mt-1 text-xs leading-5 text-slate-500">
                                          {
                                            item.description
                                          }
                                        </p>
                                      )}
                                    </div>

                                    <span
                                      aria-hidden="true"
                                      className="mt-0.5 shrink-0 text-xs font-black text-slate-300"
                                    >
                                      →
                                    </span>
                                  </div>
                                </Link>
                              );
                            }
                          )}
                        </div>
                      )}
                    </div>
                  );
                }
              )}
            </div>

            <div className="mt-4 border-t border-slate-100 pt-4">
              <SignOutButton
                label={t("signOut")}
                className="inline-flex min-h-11 w-full items-center justify-center rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-black text-red-700 transition hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-60"
              />
            </div>
          </div>
        )}
      </div>
    </nav>
  );
}