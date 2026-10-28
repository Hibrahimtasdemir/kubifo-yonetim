import { redirect } from "next/navigation";
import DirectionHoverLink from "@/components/ui/DirectionHoverLink";
import { getActivePortalRole } from "@/lib/active-portal-view";
import { getLocale, getTranslations } from "next-intl/server";
import { KubifoGlobe } from "@/components/ui/KubifoGlobe";
import {
  requireActiveAppUser,
  type AppUserRole,
} from "@/lib/auth";

type WelcomeCard = {
  href: string;
  eyebrow: string;
  title: string;
  description: string;
  buttonLabel: string;
  style: string;
};

type WelcomeCopy = {
  fallbackUser: string;
  roles: Record<AppUserRole, string>;
  cards: {
    eyebrows: {
      reporting: string;
      registrationManagement: string;
      finance: string;
      educationManagement: string;
      dailyTracking: string;
      registrationTracking: string;
      classes: string;
      parentPortal: string;
      communication: string;
      education: string;
    };
    common: {
      dashboard: string;
      openDashboard: string;
      students: string;
      goStudents: string;
      payments: string;
      openPayments: string;
      classes: string;
      goClasses: string;
      announcements: string;
      openAnnouncements: string;
    };
    admin: {
      dashboardDescription: string;
      studentsDescription: string;
      paymentsDescription: string;
      classesDescription: string;
      attendanceTitle: string;
      attendanceDescription: string;
      attendanceButton: string;
    };
    finance: {
      dashboardDescription: string;
      studentsDescription: string;
      paymentsDescription: string;
      classesDescription: string;
    };
    guardian: {
      dashboardTitle: string;
      dashboardDescription: string;
      dashboardButton: string;
      announcementsDescription: string;
    };
    teacher: {
      classesTitle: string;
      classesDescription: string;
      classesButton: string;
    };
  };
};

function getWelcomeCards(
  role: AppUserRole,
  copy: WelcomeCopy,
): WelcomeCard[] {
  const { eyebrows, common } = copy.cards;

  if (role === "admin") {
    return [
      {
        href: "/dashboard",
        eyebrow: eyebrows.reporting,
        title: common.dashboard,
        description: copy.cards.admin.dashboardDescription,
        buttonLabel: common.openDashboard,
        style: "border-blue-200 bg-blue-50 text-blue-800",
      },
      {
        href: "/ogrenciler",
        eyebrow: eyebrows.registrationManagement,
        title: common.students,
        description: copy.cards.admin.studentsDescription,
        buttonLabel: common.goStudents,
        style: "border-violet-200 bg-violet-50 text-violet-800",
      },
      {
        href: "/odemeler",
        eyebrow: eyebrows.finance,
        title: common.payments,
        description: copy.cards.admin.paymentsDescription,
        buttonLabel: common.openPayments,
        style: "border-emerald-200 bg-emerald-50 text-emerald-800",
      },
      {
        href: "/siniflar",
        eyebrow: eyebrows.educationManagement,
        title: common.classes,
        description: copy.cards.admin.classesDescription,
        buttonLabel: common.goClasses,
        style: "border-amber-200 bg-amber-50 text-amber-800",
      },
      {
        href: "/yoklama",
        eyebrow: eyebrows.dailyTracking,
        title: copy.cards.admin.attendanceTitle,
        description: copy.cards.admin.attendanceDescription,
        buttonLabel: copy.cards.admin.attendanceButton,
        style: "border-rose-200 bg-rose-50 text-rose-800",
      },
    ];
  }

  if (role === "finance") {
    return [
      {
        href: "/dashboard",
        eyebrow: eyebrows.reporting,
        title: common.dashboard,
        description: copy.cards.finance.dashboardDescription,
        buttonLabel: common.openDashboard,
        style: "border-blue-200 bg-blue-50 text-blue-800",
      },
      {
        href: "/ogrenciler",
        eyebrow: eyebrows.registrationTracking,
        title: common.students,
        description: copy.cards.finance.studentsDescription,
        buttonLabel: common.goStudents,
        style: "border-violet-200 bg-violet-50 text-violet-800",
      },
      {
        href: "/odemeler",
        eyebrow: eyebrows.finance,
        title: common.payments,
        description: copy.cards.finance.paymentsDescription,
        buttonLabel: common.openPayments,
        style: "border-emerald-200 bg-emerald-50 text-emerald-800",
      },
      {
        href: "/siniflar",
        eyebrow: eyebrows.classes,
        title: common.classes,
        description: copy.cards.finance.classesDescription,
        buttonLabel: common.goClasses,
        style: "border-amber-200 bg-amber-50 text-amber-800",
      },
    ];
  }

  if (role === "guardian") {
    return [
      {
        href: "/dashboard",
        eyebrow: eyebrows.parentPortal,
        title: copy.cards.guardian.dashboardTitle,
        description: copy.cards.guardian.dashboardDescription,
        buttonLabel: copy.cards.guardian.dashboardButton,
        style: "border-violet-200 bg-violet-50 text-violet-800",
      },
      {
        href: "/duyurular",
        eyebrow: eyebrows.communication,
        title: common.announcements,
        description: copy.cards.guardian.announcementsDescription,
        buttonLabel: common.openAnnouncements,
        style: "border-sky-200 bg-sky-50 text-sky-800",
      },
    ];
  }

  return [
    {
      href: "/siniflar",
      eyebrow: eyebrows.education,
      title: copy.cards.teacher.classesTitle,
      description: copy.cards.teacher.classesDescription,
      buttonLabel: copy.cards.teacher.classesButton,
      style: "border-violet-200 bg-violet-50 text-violet-800",
    },
  ];
}

function getGreetingName(
  fullName: string,
  email: string,
  fallbackUser: string,
) {
  return fullName.trim() || email.split("@")[0] || fallbackUser;
}

export default async function WelcomePage() {
  const currentUser = await requireActiveAppUser();
  const t = await getTranslations("WelcomePage");
  const isGerman = (await getLocale()) === "de";

  const copy: WelcomeCopy = {
    fallbackUser: t("fallbackUser"),
    roles: {
      admin: t("roles.admin"),
      finance: t("roles.finance"),
      teacher: t("roles.teacher"),
      guardian: t("roles.guardian"),
      student: isGerman ? "Schüler/in" : "Öğrenci",
      pending: t("roles.pending"),
    },
    cards: {
      eyebrows: {
        reporting: t("cards.eyebrows.reporting"),
        registrationManagement: t(
          "cards.eyebrows.registrationManagement",
        ),
        finance: t("cards.eyebrows.finance"),
        educationManagement: t(
          "cards.eyebrows.educationManagement",
        ),
        dailyTracking: t("cards.eyebrows.dailyTracking"),
        registrationTracking: t(
          "cards.eyebrows.registrationTracking",
        ),
        classes: t("cards.eyebrows.classes"),
        parentPortal: t("cards.eyebrows.parentPortal"),
        communication: t("cards.eyebrows.communication"),
        education: t("cards.eyebrows.education"),
      },
      common: {
        dashboard: t("cards.common.dashboard"),
        openDashboard: t("cards.common.openDashboard"),
        students: t("cards.common.students"),
        goStudents: t("cards.common.goStudents"),
        payments: t("cards.common.payments"),
        openPayments: t("cards.common.openPayments"),
        classes: t("cards.common.classes"),
        goClasses: t("cards.common.goClasses"),
        announcements: t("cards.common.announcements"),
        openAnnouncements: t("cards.common.openAnnouncements"),
      },
      admin: {
        dashboardDescription: t(
          "cards.admin.dashboardDescription",
        ),
        studentsDescription: t(
          "cards.admin.studentsDescription",
        ),
        paymentsDescription: t(
          "cards.admin.paymentsDescription",
        ),
        classesDescription: t(
          "cards.admin.classesDescription",
        ),
        attendanceTitle: t("cards.admin.attendanceTitle"),
        attendanceDescription: t(
          "cards.admin.attendanceDescription",
        ),
        attendanceButton: t("cards.admin.attendanceButton"),
      },
      finance: {
        dashboardDescription: t(
          "cards.finance.dashboardDescription",
        ),
        studentsDescription: t(
          "cards.finance.studentsDescription",
        ),
        paymentsDescription: t(
          "cards.finance.paymentsDescription",
        ),
        classesDescription: t(
          "cards.finance.classesDescription",
        ),
      },
      guardian: {
        dashboardTitle: t("cards.guardian.dashboardTitle"),
        dashboardDescription: t(
          "cards.guardian.dashboardDescription",
        ),
        dashboardButton: t("cards.guardian.dashboardButton"),
        announcementsDescription: t(
          "cards.guardian.announcementsDescription",
        ),
      },
      teacher: {
        classesTitle: t("cards.teacher.classesTitle"),
        classesDescription: t(
          "cards.teacher.classesDescription",
        ),
        classesButton: t("cards.teacher.classesButton"),
      },
    },
  };

  const welcomeName = getGreetingName(
    currentUser.fullName,
    currentUser.email,
    copy.fallbackUser,
  );

  const activeRole = await getActivePortalRole(currentUser);
  const cards = getWelcomeCards(activeRole, copy);

  if (activeRole === "student") {
    redirect("/ogrenci");
  }

  return (
    <main className="min-h-screen bg-slate-100 p-6 text-slate-900 md:p-10">
      <div className="mx-auto max-w-7xl">
        <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#14283a] via-[#1d3148] to-[#3d1376] p-8 text-white shadow-sm md:p-12">
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_right,_rgba(255,255,255,0.14),_transparent_38%)]" />

          <div
            aria-hidden="true"
            className="pointer-events-none absolute -left-24 bottom-[-8rem] h-80 w-80 rounded-full bg-[#D9695D]/10 blur-3xl"
          />

          <div className="relative z-10 grid items-center gap-8 lg:grid-cols-[minmax(0,1fr)_430px]">
            <div className="max-w-3xl">
              <div className="inline-flex items-center gap-2 rounded-full border border-violet-200/20 bg-white/10 px-4 py-2 text-xs font-black tracking-[0.16em] text-violet-100">
                <span className="h-2 w-2 rounded-full bg-emerald-300" />
                {t("hero.eyebrow")}
              </div>

              <h1 className="mt-6 text-4xl font-black tracking-tight md:text-5xl">
                {t("hero.greeting", { name: welcomeName })}{" "}
                <span
                  className="inline-block"
                  aria-hidden="true"
                >
                  👋
                </span>
              </h1>

              <p className="mt-5 max-w-2xl text-lg leading-8 text-slate-300">
                {t("hero.description")}
              </p>

              <div className="mt-8 flex flex-wrap gap-3">
                <div className="rounded-2xl border border-white/10 bg-white/10 px-4 py-3 backdrop-blur-sm">
                  <p className="text-xs font-bold tracking-widest text-slate-300">
                    {t("hero.userRole")}
                  </p>

                  <p className="mt-1 font-bold text-white">
                    {copy.roles[activeRole]}
                  </p>
                </div>

                <div className="rounded-2xl border border-white/10 bg-white/10 px-4 py-3 backdrop-blur-sm">
                  <p className="text-xs font-bold tracking-widest text-slate-300">
                    {t("hero.systemStatus")}
                  </p>

                  <p className="mt-1 font-bold text-emerald-300">
                    {t("hero.secureAccess")}
                  </p>
                </div>
              </div>
            </div>

            <div className="hidden lg:block">
              <KubifoGlobe />
            </div>
          </div>
        </section>

        <section className="mt-8">
          <div className="mb-6">
            <p className="text-sm font-bold tracking-widest text-violet-600">
              {t("quickAccess.eyebrow")}
            </p>

            <h2 className="mt-2 text-3xl font-bold">
              {t("quickAccess.title")}
            </h2>

            <p className="mt-2 text-slate-500">
              {t("quickAccess.description")}
            </p>
          </div>

          <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {cards.map((card) => (
              <article
                key={card.href}
                className={`rounded-3xl border p-6 shadow-sm transition duration-300 hover:-translate-y-1 hover:shadow-md motion-reduce:transform-none motion-reduce:transition-none ${card.style}`}
              >
                <p className="text-xs font-black tracking-[0.16em] opacity-70">
                  {card.eyebrow}
                </p>

                <h3 className="mt-3 text-2xl font-black">
                  {card.title}
                </h3>

                <p className="mt-3 min-h-14 leading-7 opacity-80">
                  {card.description}
                </p>

                <DirectionHoverLink href={card.href}>
                  {card.buttonLabel}
                </DirectionHoverLink>
              </article>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}
