"use client";

import {
  useEffect,
  useRef,
  useState,
  useCallback,
  useSyncExternalStore,
} from "react";
import Image from "next/image";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { usePathname, useRouter } from "next/navigation";
import LanguageSwitcher from "@/components/LanguageSwitcher";
import SignOutButton from "@/components/SignOutButton";
import {
  hasPermission,
  type AppPermission,
  type AppUserRole,
} from "@/lib/permissions";

type NavigationUser = {
  id: string;
  fullName: string;
  email: string;
  role: AppUserRole;
  roles: AppUserRole[];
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
  emailCommunicationModuleEnabled: boolean;
  notificationUnreadCount: number;
};

function isActiveRoute(
  pathname: string,
  href: string
) {
  // Öğrenci ana sayfası, alt sayfalar açıkken de seçili görünmesin.
  if (href === "/" || href === "/ogrenci") {
    return pathname === href;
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

function NotificationBell({
  unreadCount,
  locale,
  active,
}: {
  unreadCount: number;
  locale: string;
  active: boolean;
}) {
  const label =
    locale === "de"
      ? "Benachrichtigungen"
      : "Bildirimler";

  const badgeLabel =
    unreadCount > 99
      ? "99+"
      : String(unreadCount);

  return (
    <Link
      href="/bildirimler"
      aria-label={
        unreadCount > 0
          ? `${label} (${unreadCount})`
          : label
      }
      title={label}
      className={`relative inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border transition ${
        active
          ? "border-violet-300 bg-violet-100 text-violet-700"
          : "border-slate-200 bg-white text-slate-600 hover:border-violet-200 hover:bg-violet-50 hover:text-violet-700"
      }`}
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="h-5 w-5"
      >
        <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" />
        <path d="M13.75 21a2 2 0 0 1-3.5 0" />
      </svg>

      {unreadCount > 0 && (
        <span className="absolute -right-1 -top-1 inline-flex min-h-5 min-w-5 items-center justify-center rounded-full border-2 border-white bg-red-500 px-1 text-[11px] font-black leading-none text-white shadow-sm">
          {badgeLabel}
        </span>
      )}
    </Link>
  );
}

function compactGroupTitle(
  groupId: string,
  title: string,
  locale: string
) {
  if (locale === "de") {
    const labels: Record<string, string> = {
      education: "BILDUNG",
      "education-planning": "PLANUNG",
      finance: "FINANZEN",
      association: "VEREIN",
      communication: "KOMM.",
      system: "SYSTEM",
    };

    return labels[groupId] ?? title;
  }

  const labels: Record<string, string> = {
    education: "EĞİTİM",
    "education-planning": "EĞİTİM PLANLAMA",
    finance: "FİNANS",
    association: "DERNEK",
    communication: "İLETİŞİM",
    system: "SİSTEM",
  };

  return labels[groupId] ?? title;
}

export default function AppNavigation({
  user,
  emailCommunicationModuleEnabled,
  notificationUnreadCount,
}: AppNavigationProps) {
  const t = useTranslations("Navigation");
  const locale = useLocale();
  const pathname = usePathname();
  const router = useRouter();

  // UI preference only. Server-side authorization still uses assigned roles.
  const navigationRef = useRef<HTMLElement | null>(null);
  const [openGroupId, setOpenGroupId] = useState<string | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const userEmail = user?.email.toLowerCase() ?? "";
  const storageKey = `kubifo:active-view:${userEmail}`;
  const subscribeToPreference = useCallback((onStoreChange: () => void) => {
    window.addEventListener("storage", onStoreChange);
    window.addEventListener("kubifo:active-view-changed", onStoreChange);
    return () => {
      window.removeEventListener("storage", onStoreChange);
      window.removeEventListener("kubifo:active-view-changed", onStoreChange);
    };
  }, []);
  const readPreference = useCallback(() => {
    if (!userEmail) return null;
    try {
      return window.localStorage.getItem(storageKey);
    } catch {
      return null;
    }
  }, [storageKey, userEmail]);
  const preferredRole = useSyncExternalStore(
    subscribeToPreference,
    readPreference,
    () => null,
  );
  const assignedRoles = user?.roles.filter((role) => role !== "pending") ?? [];
  const activeRole = preferredRole && assignedRoles.some((role) => role === preferredRole)
    ? preferredRole as AppUserRole
    : assignedRoles.some((role) => role === user?.role)
      ? user!.role
      : assignedRoles[0] ?? "pending";

  const switchView = (role: AppUserRole) => {
    if (!user || !user.roles.includes(role) || role === "pending") return;
    try {
      window.localStorage.setItem(storageKey, role);
    } catch {
      // Private browsing or disabled storage: continue without persistence.
    }
    // Cookie is a UI preference only; the server validates user ID and assigned roles.
    document.cookie = `kubifo_active_view=${encodeURIComponent(`${user.id}:${role}`)}; Path=/; Max-Age=2592000; SameSite=Lax`;
    window.dispatchEvent(new Event("kubifo:active-view-changed"));
    setOpenGroupId(null);
    setMobileMenuOpen(false);
    // Rerender server components using the validated active-view cookie.
    router.replace("/dashboard");
    router.refresh();
  };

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

  const can = (
  permission: AppPermission,
) =>
  hasPermission(
    activeRole,
    permission,
  );

  const canViewNotifications = can("communication.notifications.view");

  const directNavigationItems: NavigationItem[] = activeRole === "student"
    ? [
        {
          href: "/ogrenci",
          label: locale === "de" ? "Mein Lernbereich" : "Öğrenci Portalım",
        },
        {
          href: "/ogrenci/gunlugum",
          label: locale === "de" ? "Mein Lerntagebuch" : "Günlüğüm",
        },
        {
          href: "/ogrenci/gelisim",
          label: locale === "de" ? "Meine Entwicklung" : "Gelişimim",
        },
        {
          href: "/ogrenci/gecmis",
          label: locale === "de" ? "Verlauf" : "Geçmişim",
        },
      ]
    : can(
    "dashboard.view"
  )
    ? [
        {
          href: "/dashboard",
          label: t("dashboard"),
        },
      ]
    : [];

  const navigationGroups: NavigationGroup[] = [];

  const educationItems: NavigationItem[] = [];

  if (can("education.teachers.view")) {
    educationItems.push({
      href: "/ogretmenler",
      label: t("items.teachers.label"),
      description: t("items.teachers.description"),
    });
  }

  if (
    can("education.students.viewAll") ||
    can("education.students.viewAssigned")
  ) {
    educationItems.push({
      href: "/ogrenciler",
      label:
        activeRole === "teacher"
          ? t("items.myStudents.label")
          : t("items.students.label"),
      description:
        activeRole === "teacher"
          ? t("items.myStudents.description")
          : activeRole === "finance"
            ? t("items.students.financeDescription")
            : t("items.students.description"),
    });
  }

  if (
    can("education.classes.viewAll") ||
    can("education.classes.viewAssigned")
  ) {
    educationItems.push({
      href: "/siniflar",
      label:
        activeRole === "teacher"
          ? t("items.myClasses.label")
          : t("items.classes.label"),
      description:
        activeRole === "teacher"
          ? t("items.myClasses.description")
          : activeRole === "finance"
            ? t("items.classes.financeDescription")
            : t("items.classes.description"),
    });
  }

  if (
    can("education.attendance.manageAll") ||
    can("education.attendance.manageAssigned")
  ) {
    educationItems.push({
      href: "/yoklama",
      label: t("items.attendance.label"),
      description: t("items.attendance.description"),
    });
  }

  // Student diary reviews are restricted to the active teacher view.
  // The route and Server Action enforce assigned-class authorization.
  if (activeRole === "teacher") {
    educationItems.push({
      href: "/ogretmen/gunlukler",
      label:
        locale === "de"
          ? "Lerntageb\u00fccher"
          : "\u00d6\u011frenme G\u00fcnl\u00fckleri",
      description:
        locale === "de"
          ? "Von Eltern best\u00e4tigte Lerntageb\u00fccher bewerten"
          : "Veli onayl\u0131 \u00f6\u011frenme g\u00fcnl\u00fcklerini de\u011ferlendir",
    });
  }
  if (educationItems.length > 0) {
    navigationGroups.push({
      id: "education",
      title: t("groups.education.title"),
      description:
        activeRole === "teacher"
          ? locale === "de"
            ? "Eigene Klassen, Schüler und Anwesenheit im Unterricht verwalten"
            : "Kendi sınıflarını, öğrencilerini ve yoklamayı yönet"
          : activeRole === "finance"
            ? t("groups.education.financeDescription")
            : locale === "de"
              ? "Schüler, Klassen, Lehrkräfte und Anwesenheit verwalten"
              : "Öğrenci, sınıf, öğretmen ve yoklama işlemlerini yönet",
      items: educationItems,
    });
  }

  const educationPlanningItems: NavigationItem[] = [];

  if (activeRole === "guardian") {
    educationPlanningItems.push(
      {
        href: "/veli/cocuklar",
        label: locale === "de" ? "Meine Kinder" : "Çocuklarım",
        description:
          locale === "de"
            ? "Klasse, Lernfortschritt, Anwesenheit und Beitrag"
            : "Sınıf, gelişim, yoklama ve aidat bilgileri",
      },
      {
        href: "/veli/gunlukler",
        label:
          locale === "de" ? "Lerntagebücher" : "Öğrenme Günlükleri",
        description:
          locale === "de"
            ? "Eingereichte Wochen prüfen und freigeben"
            : "Gönderilen haftaları incele ve onayla",
      },
    );
  }

  if (can("education.term.manage")) {
    educationPlanningItems.push({
      href: "/donem-yonetimi",
      label: t("items.termManagement.label"),
      description: t("items.termManagement.description"),
    });
  }

  // Öğretmen müfredata kendi sınıfının sayfasından ulaşır; /mufredat bu
  // görünümde Sınıflarım sayfasına yönlendirdiği için menüde gösterilmez.
  if (
    activeRole !== "teacher" &&
    (can("education.curriculum.catalog.view") ||
      can("education.curriculum.manageAll") ||
      can("education.curriculum.manageAssigned"))
  ) {
    educationPlanningItems.push({
      href: "/mufredat",
      label: t("items.curriculum.label"),
      description: t("items.curriculum.description"),
    });
  }

  if (can("education.resources.view")) {
    educationPlanningItems.push({
      href: "/kaynaklar",
      label:
        locale === "de"
          ? "Materialbibliothek"
          : "Kaynak Kütüphanesi",
      description:
        locale === "de"
          ? "Eigene und gemeinsame Unterrichtsmaterialien"
          : "Kişisel ve ortak ders materyalleri",
    });
  }

  if (
    can("education.campaigns.viewAll") ||
    can("education.campaigns.viewAssigned") ||
    can("education.campaigns.viewOwnFamily")
  ) {
    educationPlanningItems.push({
      href: "/kampanyalar",
      label:
        locale === "de"
          ? "Kampagnen"
          : "Kampanyalar",
      description:
        activeRole === "teacher"
          ? locale === "de"
            ? "Kampagnen für die eigenen Klassen planen und begleiten"
            : "Kendi sınıflarının kampanyalarını planla ve takip et"
          : locale === "de"
            ? "Aktive Schüler- und Familienkampagnen verfolgen"
            : "Öğrenci ve aile kampanyalarını takip et",
    });
  }

  if (
    can("education.calendar.viewAll") ||
    can("education.calendar.viewAssigned") ||
    can("education.calendar.viewOwnFamily")
  ) {
    educationPlanningItems.push({
      href: "/takvim",
      label:
        locale === "de"
          ? "Kalender"
          : "Takvim",
      description:
        activeRole === "teacher"
          ? locale === "de"
            ? "Termine und Ziele der eigenen Klassen planen"
            : "Kendi sınıflarının etkinlik ve hedeflerini planla"
          : locale === "de"
            ? "Vereins- und Klassentermine zentral verfolgen"
            : "Dernek ve sınıf etkinliklerini tek yerden takip et",
    });
  }

  if (educationPlanningItems.length > 0) {
    navigationGroups.push({
      id: "education-planning",
      title:
        activeRole === "guardian"
          ? locale === "de"
            ? "BILDUNGSÜBERSICHT"
            : "EĞİTİM TAKİBİ"
          : locale === "de"
            ? "BILDUNGSPLANUNG"
            : "EĞİTİM PLANLAMA",
      description:
        activeRole === "guardian"
          ? locale === "de"
            ? "Kinder, Lerntagebücher, Kalender und Kampagnen"
            : "Çocukların, günlükler, takvim ve kampanyalar"
          : activeRole === "teacher"
            ? locale === "de"
              ? "Lehrplan, Materialien, Kampagnen und Kalender der eigenen Klassen"
              : "Kendi sınıflarının müfredat, kaynak, kampanya ve takvim planlaması"
            : locale === "de"
              ? "Schuljahr, Lehrplan, Materialien, Kampagnen und Kalender planen"
              : "Dönem, müfredat, kaynak, kampanya ve takvim planlamasını yönet",
      items: educationPlanningItems,
    });
  }

    const financeItems: NavigationItem[] = [];

  if (can("finance.payments.manage")) {
    financeItems.push({
      href: "/odemeler",
      label: t("items.payments.label"),
      description:
        activeRole === "finance"
          ? t("items.payments.financeDescription")
          : t("items.payments.description"),
    });
  }

  if (can("finance.expenses.manage")) {
    financeItems.push({
      href: "/giderler",
      label: t("items.expenses.label"),
      description:
        activeRole === "finance"
          ? t("items.expenses.financeDescription")
          : t("items.expenses.description"),
    });
  }

  if (can("finance.expenseCategories.manage")) {
    financeItems.push({
      href: "/giderler/kategoriler",
      label: t("items.expenseCategories.label"),
      description: t("items.expenseCategories.description"),
    });
  }

  if (can("finance.cashBank.view")) {
    financeItems.push({
      href: "/kasa-banka",
      label: t("items.cashBank.label"),
      description: t("items.cashBank.description"),
    });
  }

  if (can("finance.bankImport.manage")) {
    financeItems.push({
      href: "/banka-aktarim",
      label: t("items.bankImport.label"),
      description: t("items.bankImport.description"),
    });
    financeItems.push({
      href: "/banka-hareketleri",
      label: t("items.bankTransactions.label"),
      description: t("items.bankTransactions.description"),
    });
  }

  if (can("finance.feeTracking.view")) {
    financeItems.push({
      href: "/aidat-takip",
      label: t("items.feeTracking.label"),
      description: t("items.feeTracking.description"),
    });
  }

  if (can("finance.reports.view")) {
    financeItems.push({
      href: "/finans-raporlari",
      label: t("items.financeReport.label"),
      description:
        activeRole === "finance"
          ? t("items.financeReport.financeDescription")
          : t("items.financeReport.description"),
    });
  }

  if (financeItems.length > 0) {
    navigationGroups.push({
      id: "finance",
      title: t("groups.finance.title"),
      description: t("groups.finance.description"),
      items: financeItems,
    });
  }

  const associationItems: NavigationItem[] = [];

  if (can("association.board.view")) {
    associationItems.push({
      href: "/yonetim-kurulu",
      label: t("items.board.label"),
      description: t("items.board.description"),
    });
  }

  if (can("association.members.view")) {
    associationItems.push({
      href: "/uyeler",
      label: t("items.members.label"),
      description:
        activeRole === "finance"
          ? t("items.members.financeDescription")
          : t("items.members.description"),
    });
  }

  if (can("association.donors.view")) {
    associationItems.push({
      href: "/bagiscilar",
      label: t("items.donors.label"),
      description: t("items.donors.description"),
    });
  }
    if (
    can("association.projects.viewAll") ||
    can("association.projects.viewAssigned")
  ) {
    associationItems.push({
      href: "/projeler",
      label: t("items.projects.label"),
      description: t("items.projects.description"),
    });
  }

  if (can("venue.view")) {
    associationItems.push({
      href: "/mekan-kullanimi",
      label:
        locale === "de"
          ? "Räume & Reservierungen"
          : "Mekân & Rezervasyonlar",
      description:
        locale === "de"
          ? "Vereinsräume, Bereiche und Reservierungen verwalten"
          : "Dernek mekânlarını, alanlarını ve rezervasyonları yönet",
    });
  }

  if (associationItems.length > 0) {
    navigationGroups.push({
      id: "association",
      title: t("groups.association.title"),
      description:
        activeRole === "finance"
          ? t("groups.association.financeDescription")
          : activeRole === "teacher"
            ? locale === "de"
              ? "Eigene Projekte, Räume und Reservierungen"
              : "Projelerin, mekânlar ve rezervasyonlar"
          : locale === "de"
            ? "Vereinsorgane, Mitglieder, Spender und Räume verwalten"
            : "Dernek yönetimi, üyeler, bağışçılar ve mekân işlemlerini yönet",
      items: associationItems,
    });
  }

  const communicationItems: NavigationItem[] = [];

  if (can("communication.notifications.view")) {
    communicationItems.push({
      href: "/bildirimler",
      label:
        locale === "de"
          ? "Benachrichtigungen"
          : "Bildirimler",
      description:
        locale === "de"
          ? "Neue und ungelesene Hinweise an einem Ort verfolgen"
          : "Yeni ve okunmamış bildirimleri tek yerden takip et",
    });
  }

  if (can("communication.announcements.view")) {
    communicationItems.push({
      href: "/duyurular",
      label: t("items.announcements.label"),
      description: t("items.announcements.description"),
    });
  }

  if (can("communication.familyParticipation.view")) {
    communicationItems.push({
      href: "/aile-katilimi",
      label:
        locale === "de"
          ? "Familienzentrum"
          : "Aile Katılım Merkezi",
      description:
        locale === "de"
          ? "Elterninformationen und Familienmaterialien"
          : "Veli içerikleri ve aile katılım materyalleri",
    });
  }

  if (
    emailCommunicationModuleEnabled &&
    can("communication.email.view")
  ) {
    communicationItems.push({
      href: "/iletisim",
      label:
        locale === "de"
          ? "Kommunikationszentrum"
          : "İletişim Merkezi",
      description:
        locale === "de"
          ? "E-Mails an Eltern und Vereinsmitglieder vorbereiten und nachverfolgen"
          : "Veli ve üyelere e-posta hazırlama ve gönderim takibi",
    });
  }

  if (communicationItems.length > 0) {
    navigationGroups.push({
      id: "communication",
      title: locale === "de" ? "KOMMUNIKATION" : "İLETİŞİM",
      description:
        locale === "de"
          ? "Mitteilungen, Benachrichtigungen und Kommunikation zentral verfolgen"
          : "Duyuru, bildirim ve iletişimi tek merkezden takip et",
      items: communicationItems,
    });
  }

  const systemItems: NavigationItem[] = [];

  if (can("system.feePlans.manage")) {
    systemItems.push({
      href: "/ayarlar/ucret-tarifeleri",
      label: t("items.feePlans.label"),
      description: t("items.feePlans.description"),
    });
  }

  if (can("system.users.manage")) {
    systemItems.push({
      href: "/kullanicilar",
      label: t("items.users.label"),
      description: t("items.users.description"),
    });
  }

  if (can("system.audit.view")) {
    systemItems.push({
      href: "/islem-gecmisi",
      label: t("items.auditLog.label"),
      description: t("items.auditLog.description"),
    });
  }

  if (systemItems.length > 0) {
    navigationGroups.push({
      id: "system",
      title: t("groups.system.title"),
      description: t("groups.system.description"),
      items: systemItems,
    });
  }

  const roleLabels: Record<
    AppUserRole,
    string
  > = {
    admin: t("roles.admin"),
    finance: t("roles.finance"),
    teacher: t("roles.teacher"),
    guardian: t("roles.guardian"),
    student: locale === "de" ? "Schüler/in" : "Öğrenci",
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
      className="sticky top-0 z-50 border-b border-white/70 bg-white/90 shadow-[0_10px_35px_-28px_rgba(15,23,42,0.7)] backdrop-blur-xl print:hidden"
    >
      <div
        aria-hidden="true"
        className="absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r from-[#264253] via-[#d9695d] to-[#264253]"
      />
      <div className="mx-auto max-w-[1920px] px-4 sm:px-6 md:px-8">
        <div className="flex h-[76px] items-center justify-between gap-3">
          <Link
            href="/"
            onClick={() => {
              setOpenGroupId(null);
              setMobileMenuOpen(false);
            }}
            className="group flex min-w-0 shrink-0 items-center gap-3 rounded-2xl pr-2 transition-colors hover:bg-slate-100/70"
          >
            <Image
              src="/kubifo-logo.jpg"
              alt={t("logoAlt")}
              width={46}
              height={46}
              className="h-11 w-11 rounded-2xl object-contain shadow-sm ring-1 ring-slate-200 transition-transform duration-200 group-hover:scale-[1.03]"
              priority
            />

            <span className="hidden min-w-0 flex-col leading-tight sm:max-[1360px]:flex min-[1536px]:flex">
              <span className="text-lg font-black tracking-[0.08em] text-[#264253]">
                KUBIF
                <span className="text-[#D9695D]">
                  O
                </span>
              </span>

              <span className="mt-0.5 max-w-48 truncate text-[11px] font-medium text-slate-500 min-[1360px]:hidden min-[2000px]:block">
                {t("tagline")}
              </span>
            </span>
          </Link>

          <div className="hidden min-w-0 flex-1 items-center justify-center gap-1 min-[1360px]:flex">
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
                    className={`inline-flex min-h-10 items-center rounded-xl px-2.5 py-2 text-[13px] font-black transition min-[1900px]:px-3.5 min-[1900px]:text-sm ${
                      active
                        ? "bg-gradient-to-r from-[#264253] to-[#31596f] text-white shadow-sm shadow-[#264253]/20"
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
                      className={`inline-flex min-h-10 items-center gap-1.5 rounded-xl border px-2.5 py-2 text-[13px] font-bold transition min-[1900px]:gap-2 min-[1900px]:px-3.5 min-[1900px]:text-sm ${
                        routeActive || open
                            ? "border-[#264253] bg-gradient-to-r from-[#264253] to-[#31596f] text-white shadow-sm shadow-[#264253]/20"
                            : "border-transparent text-slate-700 hover:bg-slate-100 hover:text-[#264253]"
                      }`}
                      aria-expanded={open}
                      aria-haspopup="menu"
                    >
                      <span className="whitespace-nowrap min-[1900px]:hidden">
                        {compactGroupTitle(
                          group.id,
                          group.title,
                          locale
                        )}
                      </span>

                      <span className="hidden whitespace-nowrap min-[1900px]:inline">
                        {group.title}
                      </span>

                      <span
                        aria-hidden="true"
                        className={`inline-block h-0 w-0 border-x-[6px] border-x-transparent border-t-[7px] transition-transform ${
                            routeActive || open
                              ? "border-t-white"
                              : "border-t-slate-950"
                          } ${open ? "rotate-180" : ""}`}
                      />
                    </button>

                    {open && (
                      <div
                        role="menu"
                        className="absolute left-1/2 top-[calc(100%+0.75rem)] w-80 -translate-x-1/2 rounded-3xl border border-white/80 bg-white/95 p-2.5 shadow-[0_24px_65px_-24px_rgba(15,23,42,0.45)] ring-1 ring-slate-200/70 backdrop-blur-xl"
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

          <div className="hidden shrink-0 items-center gap-1.5 min-[1360px]:flex">
            {canViewNotifications && (
              <NotificationBell
                unreadCount={notificationUnreadCount}
                locale={locale}
                active={isActiveRoute(pathname, "/bildirimler")}
              />
            )}

            <LanguageSwitcher />

            {assignedRoles.length > 1 && (
              <label className="flex items-center gap-2 text-xs font-bold text-slate-700">
                <span className="sr-only">{locale === "de" ? "Portalansicht" : "Portal görünümü"}</span>
                <select
                  aria-label={locale === "de" ? "Portalansicht wechseln" : "Portal görünümünü değiştir"}
                  value={activeRole}
                  onChange={(event) => switchView(event.target.value as AppUserRole)}
                  className="h-11 max-w-36 rounded-xl border border-slate-200 bg-white px-2 text-xs font-bold text-[#264253] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-600"
                >
                  {assignedRoles.map((role) => (
                    <option key={role} value={role}>{roleLabels[role]}</option>
                  ))}
                </select>
              </label>
            )}

            <div className="flex h-11 min-w-0 items-center gap-2 self-center rounded-2xl border border-white/80 bg-gradient-to-br from-white to-slate-100/80 px-2.5 py-1 shadow-sm ring-1 ring-slate-200/70">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-violet-100 text-xs font-black text-violet-700">
                {initials}
              </div>

              <div className="hidden min-w-0 min-[1680px]:block">
                <p className="max-w-36 truncate text-xs font-bold text-slate-800">
                  {displayName}
                </p>

                <p className="mt-0.5 text-[11px] font-bold text-violet-700">
                  {roleLabels[activeRole]}
                </p>
              </div>
            </div>

            <SignOutButton
              label={t("signOut")}
              onBeforeSignOut={() => {
                setOpenGroupId(null);
                setMobileMenuOpen(false);
              }}
              className="inline-flex h-11 items-center justify-center rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-black text-red-700 transition hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-60"
            />
          </div>

          <div className="flex shrink-0 items-center gap-2 min-[1360px]:hidden">
            {canViewNotifications && (
              <NotificationBell
                unreadCount={notificationUnreadCount}
                locale={locale}
                active={isActiveRoute(pathname, "/bildirimler")}
              />
            )}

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
            className="max-h-[calc(100dvh-76px)] overflow-y-auto overscroll-contain border-t border-slate-100/80 pb-5 pt-4 min-[1360px]:hidden"
          >
            <div className="mb-4 flex items-center gap-3 rounded-3xl border border-white/80 bg-gradient-to-br from-white to-slate-100/80 p-3 shadow-sm ring-1 ring-slate-200/70">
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
                {roleLabels[activeRole]}
              </span>
            </div>

            {assignedRoles.length > 1 && (
              <div className="mb-4 rounded-2xl border border-slate-200 bg-white p-3">
                <label htmlFor="kubifo-active-mobile-view" className="mb-2 block text-xs font-bold text-slate-700">
                  {locale === "de" ? "Portalansicht" : "Portal görünümü"}
                </label>
                <select
                  id="kubifo-active-mobile-view"
                  value={activeRole}
                  onChange={(event) => switchView(event.target.value as AppUserRole)}
                  className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm font-bold text-[#264253]"
                >
                  {assignedRoles.map((role) => (
                    <option key={role} value={role}>{roleLabels[role]}</option>
                  ))}
                </select>
              </div>
            )}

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
                              ? "bg-[#264253] text-white"
                              : "text-slate-800 hover:bg-slate-50"
                        }`}
                        aria-expanded={open}
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-black">
                            {group.title}
                          </p>

                          <p
                              className={`mt-1 line-clamp-2 text-xs leading-5 ${
                                routeActive ? "text-slate-200" : "text-slate-500"
                              }`}
                            >
                              {group.description}
                            </p>
                        </div>

                        <span
                          aria-hidden="true"
                          className={`inline-block h-0 w-0 shrink-0 border-x-[6px] border-x-transparent border-t-[7px] transition-transform ${
                              routeActive
                                ? "border-t-white"
                                : "border-t-slate-950"
                            } ${open ? "rotate-180" : ""}`}
                        />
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
                onBeforeSignOut={() => {
                  setOpenGroupId(null);
                  setMobileMenuOpen(false);
                }}
                className="inline-flex min-h-11 w-full items-center justify-center rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-black text-red-700 transition hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-60"
              />
            </div>
          </div>
        )}
      </div>
    </nav>
  );
}
