import Link from "next/link";
import { getTranslations } from "next-intl/server";
import type { AppUser } from "@/lib/auth";
import {
  getVisibleCampaigns,
  type CampaignCategory,
} from "@/lib/campaigns/service";

type AppLocale = "tr" | "de";

const copy = {
  tr: {
    title: "Öğrenci & aile kampanyaları",
    description:
      "Şu anda devam eden kampanyaları ve görevlerini takip et.",
    all: "Tüm Kampanyalar",
    detail: "Detay & İlerleme",
    tasks: "görev",
    target: "Hedef",
    ends: "Bitiş",
    categories: {
      reading: "Kitap / Okuma",
      spiritual: "Kur'an / İbadet / Zikir",
      social_responsibility: "Sosyal Sorumluluk",
      family: "Aile Katılımı",
      values: "Ahlak / Değerler",
      custom: "Diğer",
    },
  },
  de: {
    title: "Schüler- & Familienkampagnen",
    description:
      "Aktuelle Kampagnen und ihre Aufgaben im Blick behalten.",
    all: "Alle Kampagnen",
    detail: "Details & Fortschritt",
    tasks: "Aufgaben",
    target: "Zielgruppe",
    ends: "Ende",
    categories: {
      reading: "Lesen / Bücher",
      spiritual: "Koran / Gebet / Dhikr",
      social_responsibility: "Soziales Engagement",
      family: "Familienbeteiligung",
      values: "Werte / Charakter",
      custom: "Sonstiges",
    },
  },
} as const;

function getTodayInBerlin() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Berlin",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());

  const year = parts.find((part) => part.type === "year")?.value;
  const month = parts.find((part) => part.type === "month")?.value;
  const day = parts.find((part) => part.type === "day")?.value;

  return `${year}-${month}-${day}`;
}

function formatDate(
  value: string,
  locale: AppLocale,
) {
  return new Intl.DateTimeFormat(
    locale === "de" ? "de-DE" : "tr-TR",
    {
      dateStyle: "medium",
      timeZone: "Europe/Berlin",
    },
  ).format(new Date(`${value}T12:00:00`));
}

function categoryLabel(
  category: CampaignCategory,
  locale: AppLocale,
) {
  return copy[locale].categories[category];
}

export default async function CampaignDashboardPanel({
  currentUser,
  locale,
}: {
  currentUser: AppUser;
  locale: AppLocale;
}) {
  const campaigns = await getVisibleCampaigns({
    user: currentUser,
    locale,
  });

  const today = getTodayInBerlin();

  const activeCampaigns = campaigns
    .filter(
      (campaign) =>
        campaign.status === "published" &&
        campaign.startsOn <= today &&
        campaign.endsOn >= today,
    )
    .sort((a, b) => a.endsOn.localeCompare(b.endsOn))
    .slice(0, 3);

  if (activeCampaigns.length === 0) {
    return null;
  }

  const auditT = await getTranslations("FinalI18nAudit9.campaigns");
  const t = {
    ...copy[locale],
    eyebrow: auditT("eyebrow"),
  };

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-[18px]">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[10px] font-black uppercase tracking-[0.1em] text-violet-600">
            {t.eyebrow}
          </p>
          <h2 className="mt-1 text-lg font-black text-slate-950">
            {t.title}
          </h2>
          <p className="mt-1 text-xs font-semibold leading-5 text-slate-500">
            {t.description}
          </p>
        </div>

        <Link
          href="/kampanyalar"
          className="inline-flex min-h-9 items-center justify-center rounded-xl border border-slate-200 bg-white px-3 text-xs font-black text-[#264253] transition hover:bg-slate-50"
        >
          {t.all}
        </Link>
      </div>

      <div className="mt-4 space-y-2">
        {activeCampaigns.map((campaign) => (
          <Link
            key={campaign.id}
            href={`/kampanyalar/${campaign.id}`}
            className="group block rounded-xl border border-slate-200 bg-slate-50 p-3.5 transition hover:border-violet-200 hover:bg-violet-50/60"
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <span className="inline-flex rounded-full bg-violet-100 px-2 py-1 text-[10px] font-black text-violet-700">
                  {categoryLabel(campaign.category, locale)}
                </span>

                <h3 className="mt-2 break-words text-sm font-black leading-5 text-slate-950 transition group-hover:text-violet-700">
                  {campaign.title}
                </h3>
              </div>

              <span
                aria-hidden="true"
                className="mt-1 inline-block h-0 w-0 shrink-0 -rotate-90 border-x-[5px] border-x-transparent border-t-[6px] border-t-slate-950"
              />
            </div>

            <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[11px] font-semibold text-slate-500">
              <span>
                {campaign.taskCount} {t.tasks}
              </span>
              <span>
                {t.ends}: {formatDate(campaign.endsOn, locale)}
              </span>
            </div>

            <p className="mt-1 truncate text-[11px] font-semibold text-slate-500">
              {t.target}: {campaign.targetLabel}
            </p>

            <p className="mt-2 text-xs font-black text-violet-700">
              {t.detail} →
            </p>
          </Link>
        ))}
      </div>
    </section>
  );
}