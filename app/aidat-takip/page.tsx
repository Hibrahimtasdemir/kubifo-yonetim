import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { requireAnyRole } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import PageHeader from "@/components/ui/PageHeader";
import StatCard from "@/components/ui/StatCard";
import SectionCard from "@/components/ui/SectionCard";
import EmptyState from "@/components/ui/EmptyState";
import StatusPill from "@/components/ui/StatusPill";

type Student = {
  id: string;
  first_name: string;
  last_name: string;
};

type Enrollment = {
  student_id: string;
  class_id: string | null;
  course_id: string | null;
  monthly_fee: number | string;
  start_date: string;
  students: Student | null;
  classes: {
    id: string;
    name: string;
  } | null;
  courses: {
    id: string;
    name: string;
  } | null;
};

type Payment = {
  student_id: string | null;
  amount: number | string;
  status: string;
};
type ClassFilter = {
  id: string;
  name: string;
};

type FeeStatus = "paid" | "partial" | "unpaid";

type FeeRow = {
  studentId: string;
  studentName: string;
  classId: string | null;
  className: string;
  programName: string;
  monthlyFee: number;
  paidAmount: number;
  outstandingAmount: number;
  status: FeeStatus;
};

type AidatTakipPageProps = {
  searchParams: Promise<{
    month?: string;
    status?: string;
    quickStatus?: string;
    classId?: string;
    q?: string;
  }>;
};

type StatCardTone =
  | "slate"
  | "brand"
  | "blue"
  | "emerald"
  | "red"
  | "amber"
  | "violet";

function toNumber(value: number | string | null | undefined) {
  const numberValue = Number(value ?? 0);

  return Number.isFinite(numberValue) ? numberValue : 0;
}

function formatEuro(amount: number) {
  return new Intl.NumberFormat("de-DE", {
    style: "currency",
    currency: "EUR",
  }).format(amount);
}

function getCurrentMonthStart() {
  const today = new Date();
  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, "0");

  return `${year}-${month}-01`;
}

function isValidMonth(value: string | undefined) {
  return typeof value === "string" && /^\d{4}-\d{2}$/.test(value);
}

function normalizeMonth(value: string | undefined) {
  if (!isValidMonth(value)) {
    return getCurrentMonthStart();
  }

  return `${value}-01`;
}

function toMonthInputValue(monthStart: string) {
  return monthStart.slice(0, 7);
}

function formatMonthLabel(
  dateValue: string,
  locale: string
) {
  const [year, month] = dateValue.split("-");

  return new Intl.DateTimeFormat(
    locale === "de" ? "de-DE" : "tr-TR",
    {
    month: "long",
    year: "numeric",
  }).format(new Date(Number(year), Number(month) - 1, 1));
}

function statusLabel(
  status: FeeStatus,
  isGerman: boolean
) {
  if (status === "paid") {
    return isGerman ? "Bezahlt" : "Ödendi";
  }

  if (status === "partial") {
    return isGerman ? "Teilzahlung" : "Kısmi ödeme";
  }

  return isGerman ? "Offen" : "Açık";
}

function statusTone(status: FeeStatus) {
  if (status === "paid") {
    return "success" as const;
  }

  if (status === "partial") {
    return "warning" as const;
  }

  return "danger" as const;
}

function isFeeStatus(value: string | undefined): value is FeeStatus {
  return value === "paid" || value === "partial" || value === "unpaid";
}

export default async function AidatTakipPage({
  searchParams,
}: AidatTakipPageProps) {
  await requireAnyRole("admin", "finance");
  const t = await getTranslations("FeeTrackingFilters");

  const locale = await getLocale();
  const isGerman = locale === "de";

  const { month, status, quickStatus, classId, q } = await searchParams;

const selectedMonth = normalizeMonth(month);
const selectedStatus: FeeStatus | "" =
  quickStatus === "all"
    ? ""
    : isFeeStatus(quickStatus)
      ? quickStatus
      : isFeeStatus(status)
        ? status
        : "";
const selectedClassId = typeof classId === "string" ? classId : "";
const searchQuery = typeof q === "string" ? q.trim() : "";
const normalizedSearchQuery = searchQuery.toLocaleLowerCase(
  isGerman ? "de-DE" : "tr-TR"
);

  const [enrollmentsResponse, paymentsResponse, classesResponse] =
  await Promise.all([
    supabaseAdmin
      .from("enrollments")
      .select(
        "student_id, class_id, course_id, monthly_fee, start_date, students(id, first_name, last_name), classes(id, name), courses(id, name)"
      )
      .eq("is_active", true)
      .order("start_date", { ascending: false }),

    supabaseAdmin
      .from("payments")
      .select("student_id, amount, status")
      .eq("payment_type", "course_fee")
      .eq("for_month", selectedMonth),

          supabaseAdmin
      .from("classes")
      .select("id, name")
      .eq("is_active", true)
      .order("name"),
  ]);

  const databaseError = enrollmentsResponse.error || paymentsResponse.error || classesResponse.error;

  if (databaseError) {
  console.error("[Aidat takip sayfası hatası]", {
    enrollmentsError: enrollmentsResponse.error,
    paymentsError: paymentsResponse.error,
    classesError: classesResponse.error,
  });
}

  const enrollments =
    (enrollmentsResponse.data ?? []) as unknown as Enrollment[];

  const payments = (paymentsResponse.data ?? []) as Payment[];
  const classes = (classesResponse.data ?? []) as ClassFilter[];

  const paidAmountByStudentId = new Map<string, number>();

  payments
    .filter((payment) => payment.status === "posted")
    .forEach((payment) => {
      if (!payment.student_id) {
        return;
      }

      const previousAmount = paidAmountByStudentId.get(payment.student_id) ?? 0;

      paidAmountByStudentId.set(
        payment.student_id,
        previousAmount + toNumber(payment.amount)
      );
    });

 const allRows: FeeRow[] = enrollments
  .flatMap((enrollment) => {
    if (!enrollment.students) {
      return [];
    }

    const enrollmentStartMonth =
      `${enrollment.start_date.slice(0, 7)}-01`;

    if (
      enrollmentStartMonth >
      selectedMonth
    ) {
      return [];
    }

    const monthlyFee =
      toNumber(
        enrollment.monthly_fee
      );
    const paidAmount = paidAmountByStudentId.get(enrollment.student_id) ?? 0;
    const outstandingAmount = Math.max(monthlyFee - paidAmount, 0);

    let feeStatus: FeeStatus = "unpaid";

    if (monthlyFee > 0 && paidAmount >= monthlyFee) {
      feeStatus = "paid";
    } else if (paidAmount > 0) {
      feeStatus = "partial";
    }

    return [
      {
        studentId: enrollment.student_id,
        studentName:
          `${enrollment.students.first_name} ${enrollment.students.last_name}`.trim(),
        classId: enrollment.class_id,
        className:
          enrollment.classes?.name ??
          (isGerman ? "Keine Klasse" : "Sınıf yok"),
        programName:
  enrollment.courses?.name ??
  (isGerman ? "Keine Bildungsprogramminformation" : "Eğitim programı bilgisi yok"),
        monthlyFee,
        paidAmount,
        outstandingAmount,
        status: feeStatus,
      },
    ];
  });

const feeRows = allRows
  .filter((row) => (selectedStatus ? row.status === selectedStatus : true))
  .filter((row) => (selectedClassId ? row.classId === selectedClassId : true))
  .filter((row) =>
    normalizedSearchQuery
      ? row.studentName
          .toLocaleLowerCase(isGerman ? "de-DE" : "tr-TR")
          .includes(normalizedSearchQuery)
      : true
  )
  .sort((first, second) => {
    if (first.status !== second.status) {
      const order: Record<FeeStatus, number> = {
        unpaid: 1,
        partial: 2,
        paid: 3,
      };

      return order[first.status] - order[second.status];
    }

    return first.studentName.localeCompare(
      second.studentName,
      isGerman ? "de-DE" : "tr-TR"
    );
  });

  const totalExpectedAmount = allRows.reduce(
    (total, row) => total + row.monthlyFee,
    0
  );

  const totalPaidAmount = allRows.reduce(
    (total, row) => total + row.paidAmount,
    0
  );

  const totalOutstandingAmount = allRows.reduce(
    (total, row) => total + row.outstandingAmount,
    0
  );

  const paidCount = allRows.filter((row) => row.status === "paid").length;
  const partialCount = allRows.filter((row) => row.status === "partial").length;
  const unpaidCount = allRows.filter((row) => row.status === "unpaid").length;

  const summaryCards: {
    title: string;
    value: string;
    description: string;
    tone: StatCardTone;
  }[] = [
    {
      title: isGerman ? "ERWARTETER BEITRAG" : "BEKLENEN AİDAT",
      value: formatEuro(totalExpectedAmount),
      description: isGerman ? `Gesamterwartung für ${formatMonthLabel(selectedMonth, locale)}` : `${formatMonthLabel(selectedMonth, locale)} toplam aidat beklentisi`,
      tone: "brand",
    },
    {
      title: isGerman ? "EINGEGANGEN" : "TAHSİL EDİLEN",
      value: formatEuro(totalPaidAmount),
      description: isGerman ? `${paidCount} Schüler haben den Beitrag vollständig bezahlt` : `${paidCount} öğrenci aidatını tamamladı`,
      tone: "emerald",
    },
    {
      title: isGerman ? "OFFENER BETRAG" : "AÇIK TUTAR",
      value: formatEuro(totalOutstandingAmount),
      description: isGerman ? `${unpaidCount + partialCount} Schüler haben offene oder teilweise Beiträge` : `${unpaidCount + partialCount} öğrencide açık veya kısmi aidat var`,
      tone: totalOutstandingAmount > 0 ? "red" : "emerald",
    },
    {
      title: isGerman ? "ERFASSTE SCHÜLER" : "TAKİP EDİLEN ÖĞRENCİ",
      value: allRows.length.toString(),
      description: isGerman ? "Schüler mit aktiver Bildungsanmeldung" : "Aktif eğitim kaydı bulunan öğrenciler",
      tone: "blue",
    },
  ];

  const statusCards: {
    title: string;
    value: string;
    description: string;
    tone: StatCardTone;
  }[] = [
    {
      title: isGerman ? "BEZAHLT" : "ÖDENEN",
      value: paidCount.toString(),
      description: isGerman ? "In diesem Monat vollständig bezahlt" : "Bu ay aidatını tamamlayanlar",
      tone: "emerald",
    },
    {
      title: isGerman ? "TEILWEISE" : "KISMİ",
      value: partialCount.toString(),
      description: isGerman ? "Mit Teilzahlung" : "Eksik ödeme bulunanlar",
      tone: "amber",
    },
    {
      title: isGerman ? "OFFEN" : "AÇIK",
      value: unpaidCount.toString(),
      description: isGerman ? "Noch ohne Zahlung" : "Henüz ödeme kaydı olmayanlar",
      tone: "red",
    },
  ];
function createExcelHref() {
  const params = new URLSearchParams();

  params.set("month", toMonthInputValue(selectedMonth));

  if (selectedStatus) {
    params.set("status", selectedStatus);
  }

  if (selectedClassId) {
    params.set("classId", selectedClassId);
  }

  if (searchQuery) {
    params.set("q", searchQuery);
  }

  params.set("locale", isGerman ? "de" : "tr");

  return `/aidat-takip/excel?${params.toString()}`;
}

  return (
    <main className="min-h-screen bg-slate-100 p-6 text-slate-900 md:p-10">
      <div className="mx-auto max-w-[1500px]">
        <PageHeader
          eyebrow={isGerman ? "BEITRAGSÜBERSICHT" : "AİDAT TAKİP MERKEZİ"}
          title={isGerman ? `${formatMonthLabel(selectedMonth, locale)} Beitragsstatus` : `${formatMonthLabel(selectedMonth, locale)} Aidat Durumu`}
         description={isGerman ? "Monatliche Bildungsbeiträge aktiver Schüler, eingegangene Zahlungen und offene Beträge zentral verfolgen." : "Aktif öğrencilerin aylık eğitim aidatlarını, tahsil edilen tutarları ve açık kalan aidatları tek ekrandan takip et."}
          actions={
            <div className="flex flex-wrap justify-end gap-2">
              <Link
  href={createExcelHref()}
  className="inline-flex h-11 items-center justify-center rounded-xl bg-[#264253] px-4 text-sm font-bold text-white transition hover:bg-[#1b3140]"
>
  {isGerman ? "Nach Excel exportieren" : "Excel’e Aktar"}
</Link>
              <Link
                href="/odemeler/yeni"
                className="inline-flex h-11 items-center justify-center rounded-xl bg-emerald-600 px-4 text-sm font-bold text-white transition hover:bg-emerald-700"
              >
                {isGerman ? "+ Zahlung erfassen" : "+ Ödeme Kaydet"}
              </Link>

              <Link
                href="/odemeler"
                className="inline-flex h-11 items-center justify-center rounded-xl bg-sky-600 px-4 text-sm font-bold text-white transition hover:bg-sky-700"
              >
                {isGerman ? "Zahlungsbewegungen" : "Ödeme Hareketleri"}
              </Link>
              
            </div>
          }
        />

        {databaseError && (
          <div className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-red-800">
            <p className="font-bold">
              {isGerman ? "Beitragsdaten konnten nicht geladen werden." : "Aidat verileri alınamadı."}
            </p>
            <p className="mt-1 text-sm">
              {isGerman
                ? "Bitte prüfe die Fehlermeldung im Terminal."
                : "Terminaldeki hata mesajını kontrol et."}
            </p>
          </div>
        )}

        <section className="mb-8 grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
          {summaryCards.map((card) => (
            <StatCard
              key={card.title}
              title={card.title}
              value={card.value}
              description={card.description}
              tone={card.tone}
            />
          ))}
        </section>

        <section className="mb-8 grid gap-5 md:grid-cols-3">
          {statusCards.map((card) => (
            <StatCard
              key={card.title}
              title={card.title}
              value={card.value}
              description={card.description}
              tone={card.tone}
            />
          ))}
        </section>

        <SectionCard
          eyebrow={isGerman ? "FILTER" : "FİLTRE"}
          title={isGerman ? "Beitragsliste" : "Aidat Listesi"}
          description={isGerman ? "Schüler nach Monat und Zahlungsstatus filtern." : "Ay ve ödeme durumuna göre öğrencileri filtrele."}
        >
         <div className="mb-5 flex flex-wrap gap-2">
  <button
    type="submit"
    form="aidat-filter-form"
    name="quickStatus"
    value="all"
    className={`inline-flex h-10 items-center justify-center rounded-xl px-4 text-sm font-bold transition ${
      selectedStatus === ""
        ? "bg-slate-800 text-white"
        : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-100"
    }`}
  >
    {isGerman ? "Alle" : "Tümü"}
  </button>

  <button
    type="submit"
    form="aidat-filter-form"
    name="quickStatus"
    value="unpaid"
    className={`inline-flex h-10 items-center justify-center rounded-xl px-4 text-sm font-bold transition ${
      selectedStatus === "unpaid"
        ? "bg-red-700 text-white"
        : "border border-red-200 bg-red-50 text-red-700 hover:bg-red-100"
    }`}
  >
    {isGerman ? "Offene Beiträge" : "Açık Aidatlar"}
  </button>

  <button
    type="submit"
    form="aidat-filter-form"
    name="quickStatus"
    value="partial"
    className={`inline-flex h-10 items-center justify-center rounded-xl px-4 text-sm font-bold transition ${
      selectedStatus === "partial"
        ? "bg-amber-600 text-white"
        : "border border-amber-200 bg-amber-50 text-amber-700 hover:bg-amber-100"
    }`}
  >
    {isGerman ? "Teilzahlung" : "Kısmi Ödeme"}
  </button>

  <button
    type="submit"
    form="aidat-filter-form"
    name="quickStatus"
    value="paid"
    className={`inline-flex h-10 items-center justify-center rounded-xl px-4 text-sm font-bold transition ${
      selectedStatus === "paid"
        ? "bg-emerald-700 text-white"
        : "border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
    }`}
  >
    {isGerman ? "Bezahlt" : "Ödendi"}
  </button>
</div>

<form
  id="aidat-filter-form"
  action="/aidat-takip"
  className="mb-6 rounded-3xl border border-slate-200 bg-slate-50 p-4"
>
  <div className="grid gap-4 xl:grid-cols-[minmax(170px,0.8fr)_minmax(190px,0.9fr)_minmax(190px,0.9fr)_minmax(260px,1.3fr)_auto_auto] xl:items-end">
    <div>
      <label
        htmlFor="month"
        className="mb-2.5 block text-sm font-black tracking-wide text-slate-700"
      >
        {isGerman ? "Beitragsmonat" : "Aidat ayı"}
      </label>

      <input
        id="month"
        name="month"
        type="month"
        defaultValue={toMonthInputValue(selectedMonth)}
        className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
      />
    </div>

    <div>
      <label
        htmlFor="classId"
        className="mb-2.5 block text-sm font-black tracking-wide text-slate-700"
      >
        {isGerman ? "Klasse" : "Sınıf"}
      </label>

      <select
        id="classId"
        name="classId"
        defaultValue={selectedClassId}
        className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
      >
        <option value="">{t("allClasses")}</option>

        {classes.map((classRoom) => (
          <option key={classRoom.id} value={classRoom.id}>
            {classRoom.name}
          </option>
        ))}
      </select>
    </div>

    <div>
      <label
        htmlFor="status"
        className="mb-2.5 block text-sm font-black tracking-wide text-slate-700"
      >
        {isGerman ? "Status" : "Durum"}
      </label>

      <select
        id="status"
        name="status"
        defaultValue={selectedStatus}
        className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
      >
        <option value="">{t("allStatuses")}</option>
        <option value="unpaid">{t("statusOpen")}</option>
        <option value="partial">{t("statusPartial")}</option>
        <option value="paid">{t("statusPaid")}</option>
      </select>
    </div>

    <div>
      <label
        htmlFor="q"
        className="mb-2.5 block text-sm font-black tracking-wide text-slate-700"
      >
        {isGerman ? "Schüler suchen" : "Öğrenci ara"}
      </label>

      <input
        id="q"
        name="q"
        type="search"
        defaultValue={searchQuery}
        placeholder={isGerman ? "z. B. Ali Sami" : "Örn. Ali Sami"}
        className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
      />
    </div>

    <button
      type="submit"
      className="inline-flex h-11 items-center justify-center rounded-xl bg-slate-800 px-5 text-sm font-bold text-white transition hover:bg-slate-900"
    >
      {isGerman ? "Filtern" : "Filtrele"}
    </button>

    <Link
      href="/aidat-takip"
      className="inline-flex h-11 items-center justify-center rounded-xl border border-slate-200 bg-white px-5 text-sm font-bold text-slate-700 transition hover:bg-slate-100"
    >
      {isGerman ? "Zurücksetzen" : "Temizle"}
    </Link>
  </div>
</form>
<p className="mb-4 text-sm font-semibold text-slate-500">
  {isGerman
    ? `${feeRows.length} Schüler entsprechen den ausgewählten Filtern.`
    : `Seçili filtrelerle ${feeRows.length} öğrenci listeleniyor.`}
</p>

          {feeRows.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1050px] border-collapse text-left">
                <thead>
                  <tr className="border-b border-slate-200 text-sm text-slate-500">
                    <th className="pb-3 font-semibold">{isGerman ? "Schüler" : "Öğrenci"}</th>
                    <th className="pb-3 font-semibold">{isGerman ? "Klasse" : "Sınıf"}</th>
                    <th className="pb-3 font-semibold">
  {isGerman ? "Bildungsprogramm" : "Eğitim Programı"}
</th>
                    <th className="pb-3 font-semibold">{isGerman ? "Monatsbeitrag" : "Aylık Aidat"}</th>
                    <th className="pb-3 font-semibold">{isGerman ? "Bezahlt" : "Ödenen"}</th>
                    <th className="pb-3 font-semibold">{isGerman ? "Offener Betrag" : "Açık Tutar"}</th>
                    <th className="pb-3 font-semibold">{isGerman ? "Status" : "Durum"}</th>
                    <th className="pb-3 font-semibold">{isGerman ? "Aktion" : "İşlem"}</th>
                  </tr>
                </thead>

                <tbody>
                  {feeRows.map((row) => (
                    <tr
                      key={row.studentId}
                      className="border-b border-slate-100 transition hover:bg-slate-50 last:border-0"
                    >
                      <td className="py-4 font-bold">
                        <Link
                          href={`/ogrenciler/${row.studentId}`}
                          className="text-slate-900 transition hover:text-blue-600 hover:underline"
                        >
                          {row.studentName}
                        </Link>
                      </td>

                      <td className="py-4 text-slate-600">{row.className}</td>

                      <td className="py-4 text-slate-600">
  {row.programName}
</td>

                      <td className="py-4 font-bold">
                        {formatEuro(row.monthlyFee)}
                      </td>

                      <td className="py-4 font-semibold text-emerald-700">
                        {formatEuro(row.paidAmount)}
                      </td>

                      <td className="py-4 font-semibold text-red-700">
                        {formatEuro(row.outstandingAmount)}
                      </td>

                      <td className="py-4">
                        <StatusPill
  tone={statusTone(row.status)}
  shine={row.status === "paid"}
>
  {statusLabel(row.status, isGerman)}
</StatusPill>
                      </td>

                      <td className="py-4">
                        <div className="flex flex-col gap-2">
                          <Link
                            href={`/ogrenciler/${row.studentId}/odemeler/yeni`}
                            className="text-sm font-bold text-emerald-700 hover:underline"
                          >
                            {isGerman ? "Zahlung erfassen" : "Ödeme Kaydet"}
                          </Link>

                          <Link
                            href={`/ogrenciler/${row.studentId}`}
                            className="text-sm font-bold text-blue-600 hover:underline"
                          >
                            {isGerman ? "Details" : "Detay"}
                          </Link>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState
              title={isGerman ? "Keine Einträge gefunden" : "Kayıt bulunamadı"}
              description={isGerman ? "Für die ausgewählten Filter wurden keine Beitragsdaten gefunden." : "Seçili filtrelere göre aidat kaydı bulunamadı."}
            />
          )}
        </SectionCard>
      </div>
    </main>
  );
}