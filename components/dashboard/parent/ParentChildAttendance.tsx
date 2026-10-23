import type {
  ParentAttendanceStatus,
  ParentChildAttendanceData,
} from "@/lib/dashboard/parentAttendanceData";

type AppLocale = "tr" | "de";

type MetricTone =
  | "emerald"
  | "red"
  | "amber"
  | "violet"
  | "blue";

const copy = {
  tr: {
    eyebrow: "YOKLAMA",
    title: "Yoklama özeti",
    description:
      "Öğretmen tarafından kaydedilmiş son 12 yoklama kaydı gösterilir. Kayıt bulunmayan bir ders otomatik olarak devamsızlık sayılmaz.",
    attendance: "Katılım",
    attendanceDetail: "Geldi + geç geldi",
    absent: "Gelmedi",
    excused: "İzinli",
    late: "Geç geldi",
    recorded: "Kayıtlı yoklama",
    recent: "Son kayıtlar",
    noRecords:
      "Bu öğrenci için henüz kayıtlı yoklama bulunmuyor.",
    loadError:
      "Yoklama özeti şu anda alınamıyor.",
    statuses: {
      present: "Geldi",
      absent: "Gelmedi",
      excused: "İzinli",
      late: "Geç geldi",
    },
  },
  de: {
    eyebrow: "ANWESENHEIT",
    title: "Anwesenheitsübersicht",
    description:
      "Angezeigt werden die letzten 12 von der Lehrkraft erfassten Anwesenheitseinträge. Ein fehlender Eintrag wird nicht automatisch als Abwesenheit gewertet.",
    attendance: "Teilnahme",
    attendanceDetail: "Anwesend + verspätet",
    absent: "Abwesend",
    excused: "Entschuldigt",
    late: "Verspätet",
    recorded: "Erfasste Einträge",
    recent: "Letzte Einträge",
    noRecords:
      "Für dieses Kind wurden noch keine Anwesenheitseinträge erfasst.",
    loadError:
      "Die Anwesenheitsübersicht kann derzeit nicht geladen werden.",
    statuses: {
      present: "Anwesend",
      absent: "Abwesend",
      excused: "Entschuldigt",
      late: "Verspätet",
    },
  },
} as const;

function formatDate(
  value: string,
  locale: AppLocale,
) {
  return new Intl.DateTimeFormat(
    locale === "de" ? "de-DE" : "tr-TR",
    {
      day: "2-digit",
      month: "short",
      year: "numeric",
      timeZone: "Europe/Berlin",
    },
  ).format(
    new Date(`${value.slice(0, 10)}T12:00:00`),
  );
}

function statusClasses(
  status: ParentAttendanceStatus,
) {
  const classes: Record<
    ParentAttendanceStatus,
    string
  > = {
    present:
      "border-emerald-200 bg-emerald-50 text-emerald-700",
    absent:
      "border-red-200 bg-red-50 text-red-700",
    excused:
      "border-amber-200 bg-amber-50 text-amber-700",
    late:
      "border-violet-200 bg-violet-50 text-violet-700",
  };

  return classes[status];
}

function metricClasses(tone: MetricTone) {
  const classes: Record<MetricTone, string> = {
    emerald:
      "border-emerald-200 bg-emerald-50 text-emerald-950",
    red:
      "border-red-200 bg-red-50 text-red-950",
    amber:
      "border-amber-200 bg-amber-50 text-amber-950",
    violet:
      "border-violet-200 bg-violet-50 text-violet-950",
    blue:
      "border-sky-200 bg-sky-50 text-sky-950",
  };

  return classes[tone];
}

function metricMutedTextClasses(tone: MetricTone) {
  const classes: Record<MetricTone, string> = {
    emerald: "text-emerald-700",
    red: "text-red-700",
    amber: "text-amber-700",
    violet: "text-violet-700",
    blue: "text-sky-700",
  };

  return classes[tone];
}

function Metric({
  label,
  value,
  detail,
  tone,
}: {
  label: string;
  value: string | number;
  detail?: string;
  tone: MetricTone;
}) {
  return (
   <div
  className={`relative overflow-hidden rounded-2xl border p-4 shadow-[0_12px_28px_-24px_rgba(15,23,42,0.38)] transition duration-300 hover:-translate-y-0.5 hover:shadow-[0_18px_34px_-22px_rgba(15,23,42,0.4)] motion-reduce:transform-none motion-reduce:transition-none ${metricClasses(
    tone,
  )}`}
>
      <p
        className={`text-xs font-black tracking-[0.08em] ${metricMutedTextClasses(
          tone,
        )}`}
      >
        {label}
      </p>

      <p className="mt-2 text-2xl font-black tracking-tight">
        {value}
      </p>

      {detail && (
        <p
          className={`mt-1 text-xs font-semibold ${metricMutedTextClasses(
            tone,
          )}`}
        >
          {detail}
        </p>
      )}
    </div>
  );
}

export default function ParentChildAttendance({
  locale,
  data,
}: {
  locale: AppLocale;
  data: ParentChildAttendanceData;
}) {
  const t = copy[locale];

  if (data.status === "load-error") {
    return (
      <div className="rounded-xl border border-dashed border-amber-200 bg-amber-50 p-4">
        <p className="text-sm font-bold text-amber-900">
          {t.loadError}
        </p>
      </div>
    );
  }

  if (data.status === "no-records") {
    return (
      <div>
        <div>
          <p className="text-xs font-black tracking-[0.12em] text-violet-600">
            {t.eyebrow}
          </p>

          <h2 className="mt-1 text-lg font-black text-slate-950">
            {t.title}
          </h2>

          <p className="mt-1 text-sm font-medium leading-6 text-slate-500">
            {t.description}
          </p>
        </div>

        <p className="mt-4 rounded-xl border border-dashed border-slate-200 bg-slate-50 p-4 text-sm font-semibold text-slate-600">
          {t.noRecords}
        </p>
      </div>
    );
  }

  return (
    <div>
      <div>
        <p className="text-xs font-black tracking-[0.12em] text-violet-600">
          {t.eyebrow}
        </p>

        <h2 className="mt-1 text-lg font-black text-slate-950">
          {t.title}
        </h2>

        <p className="mt-1 text-sm font-medium leading-6 text-slate-500">
          {t.description}
        </p>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        <Metric
          label={t.attendance}
          value={`${data.attendancePercentage}%`}
          detail={`${data.attendedCount}/${data.recordedCount} · ${t.attendanceDetail}`}
          tone="emerald"
        />

        <Metric
          label={t.absent}
          value={data.absentCount}
          tone="red"
        />

        <Metric
          label={t.excused}
          value={data.excusedCount}
          tone="amber"
        />

        <Metric
          label={t.late}
          value={data.lateCount}
          tone="violet"
        />

        <Metric
          label={t.recorded}
          value={data.recordedCount}
          tone="blue"
        />
      </div>

      <div className="mt-5">
        <p className="text-sm font-black text-slate-900">
          {t.recent}
        </p>

        <div className="mt-3 divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200 bg-white">
          {data.items.map((item) => (
            <div
              key={`${item.classId}-${item.attendanceDate}`}
              className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
            >
              <div>
                <p className="text-sm font-bold text-slate-900">
                  {item.className}
                </p>

                <p className="mt-0.5 text-xs font-semibold text-slate-500">
                  {formatDate(
                    item.attendanceDate,
                    locale,
                  )}
                </p>
              </div>

              <span
                className={`rounded-full border px-3 py-1 text-xs font-black ${statusClasses(
                  item.status,
                )}`}
              >
                {t.statuses[item.status]}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}