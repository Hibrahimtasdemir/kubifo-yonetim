import Link from "next/link";
import {
  getLocale,
  getTranslations,
} from "next-intl/server";
import EmptyState from "@/components/ui/EmptyState";
import SectionCard from "@/components/ui/SectionCard";
import StatusPill from "@/components/ui/StatusPill";

export type DashboardClassOverview = {
  id: string;
  name: string;
  academicYear: string;
  meetingDay: string;
  startTime: string;
  endTime: string;
  room: string | null;
  studentCount: number;
  responsibleTeachers: string[];
  quranTeachers: string[];
  expectedAmount: number;
  outstandingAmount: number;
  completedCount: number;
  partialCount: number;
  unpaidCount: number;
};

type ClassOverviewGridProps = {
  classes: DashboardClassOverview[];
  monthLabel: string;
};

function getNumberLocale(locale: string) {
  return locale === "de" ? "de-DE" : "tr-TR";
}

function formatEuro(amount: number, locale: string) {
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency: "EUR",
  }).format(amount);
}

function normalizeDay(value: string) {
  return value
    .trim()
    .toLocaleLowerCase("tr-TR")
    .replaceAll("ı", "i")
    .replaceAll("ş", "s")
    .replaceAll("ç", "c")
    .replaceAll("ğ", "g")
    .replaceAll("ü", "u")
    .replaceAll("ö", "o");
}

function translateMeetingDay(
  value: string,
  labels: Record<string, string>
) {
  const normalizedValue = normalizeDay(value);

  const aliases: Record<string, keyof typeof labels> = {
    pazartesi: "monday",
    monday: "monday",
    montag: "monday",
    sali: "tuesday",
    tuesday: "tuesday",
    dienstag: "tuesday",
    carsamba: "wednesday",
    wednesday: "wednesday",
    mittwoch: "wednesday",
    persembe: "thursday",
    thursday: "thursday",
    donnerstag: "thursday",
    cuma: "friday",
    friday: "friday",
    freitag: "friday",
    cumartesi: "saturday",
    saturday: "saturday",
    samstag: "saturday",
    pazar: "sunday",
    sunday: "sunday",
    sonntag: "sunday",
  };

  const key = aliases[normalizedValue];

  return key ? labels[key] : value;
}

function getCollectionRate(
  expectedAmount: number,
  outstandingAmount: number
) {
  if (expectedAmount <= 0) {
    return 0;
  }

  const paidAmount = Math.max(
    expectedAmount - outstandingAmount,
    0
  );

  return Math.min(
    Math.round((paidAmount / expectedAmount) * 100),
    100
  );
}

function TeacherNames({
  names,
  unassignedLabel,
}: {
  names: string[];
  unassignedLabel: string;
}) {
  if (names.length === 0) {
    return (
      <StatusPill tone="warning" className="mt-2 w-fit">
        {unassignedLabel}
      </StatusPill>
    );
  }

  return (
    <p className="mt-1 break-words text-sm font-bold leading-5 text-slate-800">
      {names.join(", ")}
    </p>
  );
}

export default async function ClassOverviewGrid({
  classes,
  monthLabel,
}: ClassOverviewGridProps) {
  const [locale, t] = await Promise.all([
    getLocale(),
    getTranslations("Dashboard.classOverview"),
  ]);

  const numberLocale = getNumberLocale(locale);

  const weekdayLabels = {
    monday: t("weekdays.monday"),
    tuesday: t("weekdays.tuesday"),
    wednesday: t("weekdays.wednesday"),
    thursday: t("weekdays.thursday"),
    friday: t("weekdays.friday"),
    saturday: t("weekdays.saturday"),
    sunday: t("weekdays.sunday"),
  };

  return (
    <section id="siniflar">
      <SectionCard
        className="mb-6 overflow-hidden"
        eyebrow={t("eyebrow")}
        title={t("title")}
        description={t("description")}
      >
        {classes.length > 0 ? (
          <div className="grid min-w-0 gap-4 md:grid-cols-2 2xl:grid-cols-3">
            {classes.map((classRoom) => {
              const collectionRate = getCollectionRate(
                classRoom.expectedAmount,
                classRoom.outstandingAmount
              );

              return (
                <article
                  key={classRoom.id}
                  className="group/card flex min-w-0 flex-col rounded-2xl border border-slate-200 bg-white p-4 transition duration-200 hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-md motion-reduce:transform-none motion-reduce:transition-none sm:p-5"
                >
                  <div className="flex min-w-0 items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-black tracking-[0.14em] text-violet-600">
                        {classRoom.academicYear}
                      </p>

                      <h3 className="mt-1 break-words text-lg font-black leading-6 text-slate-950">
                        {classRoom.name}
                      </h3>
                    </div>

                    <StatusPill tone="info" className="shrink-0">
                      {t("studentCount", {
                        count: classRoom.studentCount,
                      })}
                    </StatusPill>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl bg-slate-50 px-3 py-2.5 text-sm">
                    <span className="font-bold text-slate-800">
                      {translateMeetingDay(
                        classRoom.meetingDay,
                        weekdayLabels
                      )}
                    </span>

                    <span
                      aria-hidden="true"
                      className="h-1 w-1 rounded-full bg-slate-300"
                    />

                    <span className="font-semibold tabular-nums text-slate-700">
                      {classRoom.startTime}–{classRoom.endTime}
                    </span>

                    {classRoom.room && (
                      <>
                        <span
                          aria-hidden="true"
                          className="h-1 w-1 rounded-full bg-slate-300"
                        />

                        <span className="break-words text-xs font-semibold text-slate-500">
                          {t("classroom", {
                            room: classRoom.room,
                          })}
                        </span>
                      </>
                    )}
                  </div>

                  <div className="mt-4 grid min-w-0 gap-3 sm:grid-cols-2">
                    <div className="min-w-0 rounded-xl border border-slate-200 p-3">
                      <p className="text-[11px] font-black tracking-[0.12em] text-slate-400">
                        {t("responsibleTeacher")}
                      </p>

                      <TeacherNames
                        names={classRoom.responsibleTeachers}
                        unassignedLabel={t("unassigned")}
                      />
                    </div>

                    <div className="min-w-0 rounded-xl border border-slate-200 p-3">
                      <p className="text-[11px] font-black tracking-[0.12em] text-slate-400">
                        {t("quranTeacher")}
                      </p>

                      <TeacherNames
                        names={classRoom.quranTeachers}
                        unassignedLabel={t("unassigned")}
                      />
                    </div>
                  </div>

                  <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                    <div className="flex min-w-0 items-start justify-between gap-3">
                      <p className="min-w-0 break-words text-[11px] font-black tracking-[0.12em] text-slate-500">
                        {t("feeStatus", {
                          month: monthLabel.toLocaleUpperCase(
                            numberLocale
                          ),
                        })}
                      </p>

                      <span className="shrink-0 text-xs font-black tabular-nums text-slate-500">
                        %{collectionRate}
                      </span>
                    </div>

                    <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-200">
                      <div
                        className={`h-full rounded-full transition-[width] duration-300 ${
                          collectionRate >= 100
                            ? "bg-emerald-500"
                            : collectionRate > 0
                              ? "bg-amber-500"
                              : "bg-red-400"
                        }`}
                        style={{
                          width: `${collectionRate}%`,
                        }}
                      />
                    </div>

                    <div className="mt-3 grid grid-cols-2 gap-3">
                      <div className="min-w-0">
                        <p className="text-[11px] text-slate-500">
                          {t("expected")}
                        </p>

                        <p className="mt-1 break-words text-sm font-black tabular-nums text-slate-900">
                          {formatEuro(
                            classRoom.expectedAmount,
                            numberLocale
                          )}
                        </p>
                      </div>

                      <div className="min-w-0 text-right">
                        <p className="text-[11px] text-slate-500">
                          {t("outstanding")}
                        </p>

                        <p
                          className={`mt-1 break-words text-sm font-black tabular-nums ${
                            classRoom.outstandingAmount > 0
                              ? "text-red-700"
                              : "text-emerald-700"
                          }`}
                        >
                          {formatEuro(
                            classRoom.outstandingAmount,
                            numberLocale
                          )}
                        </p>
                      </div>
                    </div>

                    <div className="mt-3 flex flex-wrap gap-1.5">
                      <StatusPill tone="success" className="text-[11px]">
                        {t("paidCount", {
                          count: classRoom.completedCount,
                        })}
                      </StatusPill>

                      <StatusPill tone="warning" className="text-[11px]">
                        {t("partialCount", {
                          count: classRoom.partialCount,
                        })}
                      </StatusPill>

                      <StatusPill tone="danger" className="text-[11px]">
                        {t("openCount", {
                          count: classRoom.unpaidCount,
                        })}
                      </StatusPill>
                    </div>
                  </div>

                  <div className="mt-auto grid gap-2 pt-4 sm:grid-cols-2">
                    <Link
                      href={`/siniflar/${classRoom.id}`}
                      className="inline-flex min-h-10 items-center justify-center rounded-xl border border-violet-200 bg-violet-50 px-3 py-2 text-center text-sm font-bold text-violet-700 transition hover:bg-violet-100"
                    >
                      {t("classDetails")}
                    </Link>

                    <Link
                      href={`/ogrenciler?classId=${classRoom.id}`}
                      className="inline-flex min-h-10 items-center justify-center rounded-xl bg-blue-600 px-3 py-2 text-center text-sm font-bold text-white transition hover:bg-blue-700"
                    >
                      {t("viewStudents")}
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <EmptyState
            title={t("empty.title")}
            description={t("empty.description")}
            action={
              <Link
                href="/siniflar"
                className="inline-flex min-h-11 items-center justify-center rounded-xl bg-violet-600 px-5 py-3 font-bold text-white transition hover:bg-violet-700"
              >
                {t("empty.action")}
              </Link>
            }
          />
        )}
      </SectionCard>
    </section>
  );
}