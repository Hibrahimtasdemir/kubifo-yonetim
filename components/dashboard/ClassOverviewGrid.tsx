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
  return locale === "de"
    ? "de-DE"
    : "tr-TR";
}

function formatEuro(
  amount: number,
  locale: string
) {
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
  const normalizedValue =
    normalizeDay(value);

  const aliases: Record<
    string,
    keyof typeof labels
  > = {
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

function TeacherNames({
  names,
  unassignedLabel,
}: {
  names: string[];
  unassignedLabel: string;
}) {
  if (names.length === 0) {
    return (
      <div className="mt-2">
        <StatusPill tone="warning">
          {unassignedLabel}
        </StatusPill>
      </div>
    );
  }

  return (
    <p className="mt-1 font-semibold text-slate-800">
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
    getTranslations(
      "Dashboard.classOverview"
    ),
  ]);

  const numberLocale =
    getNumberLocale(locale);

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
        className="mb-8"
        eyebrow={t("eyebrow")}
        title={t("title")}
        description={t("description")}
      >
        {classes.length > 0 ? (
          <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {classes.map((classRoom) => (
              <article
                key={classRoom.id}
                className="rounded-2xl border border-slate-200 bg-white p-5 transition duration-200 hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-md motion-reduce:transform-none motion-reduce:transition-none"
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <p className="text-xs font-black tracking-[0.16em] text-violet-600">
                      {classRoom.academicYear}
                    </p>

                    <h3 className="mt-2 truncate text-xl font-black text-slate-900">
                      {classRoom.name}
                    </h3>
                  </div>

                  <StatusPill
                    tone="info"
                    className="shrink-0 text-sm"
                  >
                    {t("studentCount", {
                      count:
                        classRoom.studentCount,
                    })}
                  </StatusPill>
                </div>

                <div className="mt-5 grid gap-4 text-sm">
                  <div className="rounded-xl bg-slate-50 p-4">
                    <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                      {t("lessonTime")}
                    </p>

                    <p className="mt-2 font-semibold text-slate-800">
                      {translateMeetingDay(
                        classRoom.meetingDay,
                        weekdayLabels
                      )}{" "}
                      {classRoom.startTime}–
                      {classRoom.endTime}
                    </p>

                    {classRoom.room && (
                      <p className="mt-1 text-xs text-slate-500">
                        {t("classroom", {
                          room: classRoom.room,
                        })}
                      </p>
                    )}
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                        {t(
                          "responsibleTeacher"
                        )}
                      </p>

                      <TeacherNames
                        names={
                          classRoom.responsibleTeachers
                        }
                        unassignedLabel={t(
                          "unassigned"
                        )}
                      />
                    </div>

                    <div>
                      <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                        {t("quranTeacher")}
                      </p>

                      <TeacherNames
                        names={
                          classRoom.quranTeachers
                        }
                        unassignedLabel={t(
                          "unassigned"
                        )}
                      />
                    </div>
                  </div>

                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                    <p className="text-xs font-black tracking-[0.14em] text-slate-500">
                      {t("feeStatus", {
                        month:
                          monthLabel.toLocaleUpperCase(
                            numberLocale
                          ),
                      })}
                    </p>

                    <div className="mt-3 grid grid-cols-2 gap-3">
                      <div>
                        <p className="text-xs text-slate-500">
                          {t("expected")}
                        </p>

                        <p className="mt-1 font-black text-slate-900">
                          {formatEuro(
                            classRoom.expectedAmount,
                            numberLocale
                          )}
                        </p>
                      </div>

                      <div>
                        <p className="text-xs text-slate-500">
                          {t("outstanding")}
                        </p>

                        <p
                          className={`mt-1 font-black ${
                            classRoom.outstandingAmount >
                            0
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

                    <div className="mt-4 flex flex-wrap gap-2">
                      <StatusPill tone="success">
                        {t("paidCount", {
                          count:
                            classRoom.completedCount,
                        })}
                      </StatusPill>

                      <StatusPill tone="warning">
                        {t("partialCount", {
                          count:
                            classRoom.partialCount,
                        })}
                      </StatusPill>

                      <StatusPill tone="danger">
                        {t("openCount", {
                          count:
                            classRoom.unpaidCount,
                        })}
                      </StatusPill>
                    </div>
                  </div>
                </div>

                <div className="mt-5 grid gap-3 sm:grid-cols-2">
                  <Link
                    href={`/siniflar/${classRoom.id}`}
                    className="inline-flex h-11 items-center justify-center rounded-xl border border-violet-200 bg-violet-50 px-4 text-center text-sm font-bold text-violet-700 transition hover:bg-violet-100"
                  >
                    {t("classDetails")}
                  </Link>

                  <Link
                    href={`/ogrenciler?classId=${classRoom.id}`}
                    className="inline-flex h-11 items-center justify-center rounded-xl bg-blue-600 px-4 text-center text-sm font-bold text-white transition hover:bg-blue-700"
                  >
                    {t("viewStudents")}
                  </Link>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <EmptyState
            title={t("empty.title")}
            description={t(
              "empty.description"
            )}
            action={
              <Link
                href="/siniflar"
                className="inline-flex rounded-xl bg-violet-600 px-5 py-3 font-bold text-white transition hover:bg-violet-700"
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
