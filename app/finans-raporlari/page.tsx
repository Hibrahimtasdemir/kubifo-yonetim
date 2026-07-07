import Link from "next/link";
import { requireAnyRole } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import PaymentReminderButton from "@/components/PaymentReminderButton";

type Student = {
  id: string;
  first_name: string;
  last_name: string;
  is_active: boolean;
};

type Enrollment = {
  id: string;
  student_id: string;
  monthly_fee: number | string;
  start_date: string;
  end_date: string | null;
  students: Student | null;
  classes: {
    name: string;
  } | null;
};

type Payment = {
  id: string;
  student_id: string | null;
  payer_name: string | null;
  payment_type: string;
  payment_method: string;
  amount: number | string;
  payment_date: string;
  for_month: string | null;
  status: "posted" | "cancelled";
};

type Guardian = {
  first_name: string;
  last_name: string;
  phone: string;
  email: string | null;
};

type GuardianLink = {
  student_id: string;
  guardians: Guardian | null;
};

function getCurrentMonth() {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Berlin",
    year: "numeric",
    month: "2-digit",
  }).formatToParts(new Date());

  const year = parts.find((part) => part.type === "year")?.value;
  const month = parts.find((part) => part.type === "month")?.value;

  return `${year}-${month}`;
}

function isValidMonth(value: string) {
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(value);
}

function getMonthBounds(monthValue: string) {
  const [yearText, monthText] = monthValue.split("-");
  const year = Number(yearText);
  const month = Number(monthText);

  const firstDay = new Date(Date.UTC(year, month - 1, 1));
  const lastDay = new Date(Date.UTC(year, month, 0));

  return {
    monthStart: firstDay.toISOString().slice(0, 10),
    monthEnd: lastDay.toISOString().slice(0, 10),
  };
}

function formatMonth(monthValue: string) {
  const [year, month] = monthValue.split("-");

  return new Intl.DateTimeFormat("tr-TR", {
    month: "long",
    year: "numeric",
  }).format(new Date(`${year}-${month}-01T12:00:00`));
}

function formatEuro(amount: number) {
  return new Intl.NumberFormat("de-DE", {
    style: "currency",
    currency: "EUR",
  }).format(amount);
}

function toNumber(value: number | string | null | undefined) {
  const numberValue = Number(value ?? 0);

  return Number.isFinite(numberValue) ? numberValue : 0;
}

function paymentStatusLabel(expectedAmount: number, paidAmount: number) {
  if (paidAmount >= expectedAmount) {
    return "Tam ödendi";
  }

  if (paidAmount > 0) {
    return "Kısmi ödeme";
  }

  return "Ödeme yok";
}

function paymentStatusClassName(expectedAmount: number, paidAmount: number) {
  if (paidAmount >= expectedAmount) {
    return "bg-emerald-100 text-emerald-800";
  }

  if (paidAmount > 0) {
    return "bg-amber-100 text-amber-800";
  }

  return "bg-red-100 text-red-800";
}

type FinanceReportPageProps = {
  searchParams: Promise<{
    month?: string;
  }>;
};

export default async function FinanceReportPage({
  searchParams,
}: FinanceReportPageProps) {
  await requireAnyRole("admin", "finance");

  const { month } = await searchParams;

  const selectedMonth =
    month && isValidMonth(month) ? month : getCurrentMonth();

  const { monthStart, monthEnd } = getMonthBounds(selectedMonth);

  const [
    enrollmentsResponse,
    coursePaymentsResponse,
    otherIncomeResponse,
    guardianLinksResponse,
  ] = await Promise.all([
    supabaseAdmin
      .from("enrollments")
      .select(
        "id, student_id, monthly_fee, start_date, end_date, students(id, first_name, last_name, is_active), classes(name)"
      )
      .lte("start_date", monthEnd)
      .or(`end_date.is.null,end_date.gte.${monthStart}`)
      .order("start_date"),

    supabaseAdmin
      .from("payments")
      .select(
        "id, student_id, payer_name, payment_type, payment_method, amount, payment_date, for_month, status"
      )
      .eq("payment_type", "course_fee")
      .eq("for_month", monthStart)
      .eq("status", "posted"),

    supabaseAdmin
      .from("payments")
      .select(
        "id, student_id, payer_name, payment_type, payment_method, amount, payment_date, for_month, status"
      )
      .in("payment_type", ["membership_fee", "donation", "other"])
      .eq("status", "posted")
      .gte("payment_date", monthStart)
      .lte("payment_date", monthEnd),

    supabaseAdmin
      .from("student_guardians")
      .select("student_id, guardians(first_name, last_name, phone, email)")
      .eq("is_primary", true),
  ]);

  const databaseError =
    enrollmentsResponse.error ||
    coursePaymentsResponse.error ||
    otherIncomeResponse.error ||
    guardianLinksResponse.error;

  if (databaseError) {
    console.error("[Finans raporu verileri alınamadı]", {
      enrollmentsError: enrollmentsResponse.error,
      coursePaymentsError: coursePaymentsResponse.error,
      otherIncomeError: otherIncomeResponse.error,
      guardianLinksError: guardianLinksResponse.error,
    });
  }

  const enrollments =
    (enrollmentsResponse.data ?? []) as unknown as Enrollment[];

  const coursePayments =
    (coursePaymentsResponse.data ?? []) as unknown as Payment[];

  const otherIncome =
    (otherIncomeResponse.data ?? []) as unknown as Payment[];

  const guardianLinks =
    (guardianLinksResponse.data ?? []) as unknown as GuardianLink[];

  const paidAmountByStudentId = new Map<string, number>();

  coursePayments.forEach((payment) => {
    if (!payment.student_id) {
      return;
    }

    const currentAmount =
      paidAmountByStudentId.get(payment.student_id) ?? 0;

    paidAmountByStudentId.set(
      payment.student_id,
      currentAmount + toNumber(payment.amount)
    );
  });

  const primaryGuardianByStudentId = new Map<string, Guardian>();

  guardianLinks.forEach((guardianLink) => {
    if (!guardianLink.guardians) {
      return;
    }

    primaryGuardianByStudentId.set(
      guardianLink.student_id,
      guardianLink.guardians
    );
  });

  const reportRows = enrollments
    .filter((enrollment) => enrollment.students)
    .map((enrollment) => {
      const expectedAmount = toNumber(enrollment.monthly_fee);

      const paidAmount =
        paidAmountByStudentId.get(enrollment.student_id) ?? 0;

      const guardian =
        primaryGuardianByStudentId.get(enrollment.student_id) ?? null;

      return {
        enrollmentId: enrollment.id,
        studentId: enrollment.student_id,
        studentName: `${enrollment.students!.first_name} ${
          enrollment.students!.last_name
        }`.trim(),
        studentIsActive: enrollment.students!.is_active,
        className: enrollment.classes?.name ?? "Sınıf belirtilmemiş",
        hasPrimaryGuardian: Boolean(guardian),
        guardianName: guardian
          ? `${guardian.first_name} ${guardian.last_name}`.trim()
          : "Birincil veli bilgisi yok",
        guardianPhone: guardian?.phone ?? null,
        guardianEmail: guardian?.email ?? null,
        expectedAmount,
        paidAmount,
        outstandingAmount: Math.max(expectedAmount - paidAmount, 0),
      };
    })
    .sort((first, second) => {
      if (second.outstandingAmount !== first.outstandingAmount) {
        return second.outstandingAmount - first.outstandingAmount;
      }

      return first.studentName.localeCompare(second.studentName, "tr");
    });

  const openReportRows = reportRows.filter(
    (row) => row.outstandingAmount > 0
  );

  const expectedTotal = reportRows.reduce(
    (total, row) => total + row.expectedAmount,
    0
  );

  const receivedCourseFeeTotal = coursePayments.reduce(
    (total, payment) => total + toNumber(payment.amount),
    0
  );

  const openBalanceTotal = reportRows.reduce(
    (total, row) => total + row.outstandingAmount,
    0
  );

  const fullyPaidCount = reportRows.filter(
    (row) => row.paidAmount >= row.expectedAmount
  ).length;

  const partialPaymentCount = reportRows.filter(
    (row) => row.paidAmount > 0 && row.paidAmount < row.expectedAmount
  ).length;

  const unpaidCount = reportRows.filter(
    (row) => row.paidAmount === 0
  ).length;

  const otherIncomeTotal = otherIncome.reduce(
    (total, payment) => total + toNumber(payment.amount),
    0
  );

  return (
    <main className="min-h-screen bg-slate-100 p-6 text-slate-900 md:p-10">
      <div className="mx-auto max-w-7xl">
        <header className="mb-8 flex flex-col gap-5 rounded-3xl bg-white p-6 shadow-sm md:flex-row md:items-center md:justify-between">
          <div>
            <Link
              href="/"
              className="text-sm font-semibold text-blue-600 hover:underline"
            >
              ← Ana sayfaya dön
            </Link>

            <p className="mt-5 text-sm font-bold tracking-widest text-[#264253]">
              FİNANS YÖNETİMİ
            </p>

            <h1 className="mt-2 text-3xl font-bold">
              Aidat Takibi ve Finans Raporu
            </h1>

            <p className="mt-2 max-w-3xl text-slate-500">
              Seçilen ay için beklenen kurs aidatlarını, tahsil edilen
              ödemeleri ve açık kalan tutarları takip et.
            </p>
          </div>

          <form method="get" className="rounded-2xl bg-[#edf4f7] p-4">
            <label
              htmlFor="month"
              className="block text-xs font-bold tracking-widest text-[#264253]"
            >
              RAPOR DÖNEMİ
            </label>

            <div className="mt-2 flex flex-wrap gap-2">
              <input
                id="month"
                name="month"
                type="month"
                defaultValue={selectedMonth}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 outline-none focus:border-[#264253]"
              />

              <button
                type="submit"
                className="rounded-xl bg-[#264253] px-4 py-2 font-bold text-white transition hover:bg-[#1b3140]"
              >
                Göster
              </button>

              <Link
                href={`/finans-raporlari/excel?month=${selectedMonth}`}
                className="rounded-xl bg-emerald-600 px-4 py-2 font-bold text-white transition hover:bg-emerald-700"
              >
                Excel’e Aktar
              </Link>
            </div>
          </form>
        </header>

        {databaseError && (
          <div className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-red-800">
            <p className="font-bold">Finans raporu alınamadı.</p>
            <p className="mt-1 text-sm">
              VS Code terminalindeki hata mesajını kontrol et.
            </p>
          </div>
        )}

        <section className="mb-8 grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
          <article className="rounded-2xl bg-white p-5 shadow-sm">
            <p className="text-sm font-medium text-slate-500">
              Beklenen Aidat
            </p>

            <p className="mt-3 text-3xl font-bold">
              {formatEuro(expectedTotal)}
            </p>

            <p className="mt-2 text-sm text-slate-400">
              {formatMonth(selectedMonth)} dönemi
            </p>
          </article>

          <article className="rounded-2xl bg-white p-5 shadow-sm">
            <p className="text-sm font-medium text-slate-500">
              Tahsil Edilen Aidat
            </p>

            <p className="mt-3 text-3xl font-bold text-emerald-700">
              {formatEuro(receivedCourseFeeTotal)}
            </p>

            <p className="mt-2 text-sm text-slate-400">
              Kurs aidatı ödemeleri
            </p>
          </article>

          <article className="rounded-2xl bg-white p-5 shadow-sm">
            <p className="text-sm font-medium text-slate-500">
              Açık Kalan Tutar
            </p>

            <p className="mt-3 text-3xl font-bold text-red-700">
              {formatEuro(openBalanceTotal)}
            </p>

            <p className="mt-2 text-sm text-slate-400">
              Eksik veya yapılmamış aidatlar
            </p>
          </article>

          <article className="rounded-2xl bg-white p-5 shadow-sm">
            <p className="text-sm font-medium text-slate-500">
              Diğer Gelirler
            </p>

            <p className="mt-3 text-3xl font-bold text-violet-700">
              {formatEuro(otherIncomeTotal)}
            </p>

            <p className="mt-2 text-sm text-slate-400">
              Bağış, üyelik ve diğer ödemeler
            </p>
          </article>
        </section>

        <section className="mb-8 grid gap-5 md:grid-cols-3">
          <article className="rounded-2xl bg-emerald-50 p-5">
            <p className="text-sm font-bold tracking-widest text-emerald-700">
              TAM ÖDEME
            </p>

            <p className="mt-3 text-3xl font-black text-emerald-800">
              {fullyPaidCount}
            </p>

            <p className="mt-2 text-sm text-emerald-800">
              Aidatı tamamen ödenen öğrenci
            </p>
          </article>

          <article className="rounded-2xl bg-amber-50 p-5">
            <p className="text-sm font-bold tracking-widest text-amber-700">
              KISMİ ÖDEME
            </p>

            <p className="mt-3 text-3xl font-black text-amber-800">
              {partialPaymentCount}
            </p>

            <p className="mt-2 text-sm text-amber-800">
              Eksik ödeme bulunan öğrenci
            </p>
          </article>

          <article className="rounded-2xl bg-red-50 p-5">
            <p className="text-sm font-bold tracking-widest text-red-700">
              ÖDEME YOK
            </p>

            <p className="mt-3 text-3xl font-black text-red-800">
              {unpaidCount}
            </p>

            <p className="mt-2 text-sm text-red-800">
              Henüz aidat ödemesi olmayan öğrenci
            </p>
          </article>
        </section>

        <section className="mb-8 rounded-3xl border border-amber-200 bg-white p-6 shadow-sm">
          <div className="flex flex-col gap-4 border-b border-amber-100 pb-6 md:flex-row md:items-end md:justify-between">
            <div>
              <p className="text-sm font-bold tracking-widest text-amber-700">
                TAKİP GEREKTİREN AİDATLAR
              </p>

              <h2 className="mt-2 text-2xl font-bold">
                Açık veya Eksik Ödemesi Olan Öğrenciler
              </h2>

              <p className="mt-2 text-sm text-slate-500">
                {formatMonth(selectedMonth)} dönemi için toplam{" "}
                <span className="font-bold text-red-700">
                  {formatEuro(openBalanceTotal)}
                </span>{" "}
                açık aidat bulunuyor.
              </p>
            </div>

            <div className="rounded-2xl bg-amber-50 px-5 py-3 text-center">
              <p className="text-xs font-bold tracking-widest text-amber-700">
                TAKİP EDİLECEK ÖĞRENCİ
              </p>

              <p className="mt-1 text-2xl font-black text-amber-900">
                {openReportRows.length}
              </p>
            </div>
          </div>

          {openReportRows.length > 0 ? (
            <div className="mt-6 overflow-x-auto">
              <table className="min-w-[1150px] w-full text-left">
                <thead className="border-b border-slate-200 text-sm text-slate-500">
                  <tr>
                    <th className="px-4 py-3 font-bold">Öğrenci</th>
                    <th className="px-4 py-3 font-bold">Sınıf</th>
                    <th className="px-4 py-3 font-bold">Veli / İletişim</th>
                    <th className="px-4 py-3 text-right font-bold">
                      Beklenen
                    </th>
                    <th className="px-4 py-3 text-right font-bold">
                      Ödenen
                    </th>
                    <th className="px-4 py-3 text-right font-bold">
                      Açık Tutar
                    </th>
                    <th className="px-4 py-3 text-right font-bold">İşlem</th>
                  </tr>
                </thead>

                <tbody>
                  {openReportRows.map((row) => (
                    <tr
                      key={row.enrollmentId}
                      className="border-b border-slate-100 last:border-0"
                    >
                      <td className="px-4 py-4">
                        <p className="font-bold text-slate-900">
                          {row.studentName}
                        </p>

                        <div className="mt-1">
                          {row.studentIsActive ? (
                            <span className="rounded-full bg-emerald-100 px-2 py-1 text-xs font-bold text-emerald-800">
                              Aktif öğrenci
                            </span>
                          ) : (
                            <span className="rounded-full bg-slate-100 px-2 py-1 text-xs font-bold text-slate-600">
                              Pasif öğrenci
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="px-4 py-4 text-slate-600">
                        {row.className}
                      </td>

                      <td className="px-4 py-4">
                        <p className="font-semibold text-slate-800">
                          {row.guardianName}
                        </p>

                        {row.guardianPhone ? (
                          <a
                            href={`tel:${row.guardianPhone}`}
                            className="mt-1 block text-sm text-blue-600 hover:underline"
                          >
                            {row.guardianPhone}
                          </a>
                        ) : (
                          <p className="mt-1 text-sm text-slate-400">
                            Telefon bilgisi yok
                          </p>
                        )}

                        {row.guardianEmail && (
                          <a
                            href={`mailto:${row.guardianEmail}`}
                            className="mt-1 block text-sm text-blue-600 hover:underline"
                          >
                            {row.guardianEmail}
                          </a>
                        )}
                      </td>

                      <td className="px-4 py-4 text-right font-semibold">
                        {formatEuro(row.expectedAmount)}
                      </td>

                      <td className="px-4 py-4 text-right font-semibold text-emerald-700">
                        {formatEuro(row.paidAmount)}
                      </td>

                      <td className="px-4 py-4 text-right text-lg font-black text-red-700">
                        {formatEuro(row.outstandingAmount)}
                      </td>

                      <td className="px-4 py-4 text-right">
                        <div className="flex flex-col items-end gap-2">
                          {row.hasPrimaryGuardian ? (
                            <PaymentReminderButton
                              guardianName={row.guardianName}
                              studentName={row.studentName}
                              monthValue={selectedMonth}
                              outstandingAmountText={formatEuro(
                                row.outstandingAmount
                              )}
                            />
                          ) : (
                            <span className="text-sm font-semibold text-slate-400">
                              Veli bilgisi yok
                            </span>
                          )}

                          {row.studentIsActive ? (
                            <Link
                              href={`/ogrenciler/${row.studentId}/odemeler/yeni`}
                              className="text-sm font-bold text-emerald-700 hover:underline"
                            >
                              Ödeme Gir
                            </Link>
                          ) : (
                            <span className="text-sm font-semibold text-slate-400">
                              Pasif öğrenci
                            </span>
                          )}

                          <Link
                            href={`/ogrenciler/${row.studentId}`}
                            className="text-sm font-bold text-blue-600 hover:underline"
                          >
                            Öğrenciyi Aç
                          </Link>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="mt-6 rounded-2xl border border-dashed border-emerald-300 bg-emerald-50 p-10 text-center">
              <p className="text-lg font-bold text-emerald-800">
                Bu dönem için açık aidat bulunmuyor.
              </p>

              <p className="mt-2 text-sm text-emerald-700">
                Tüm öğrencilerin aidatları tamamen ödenmiş görünüyor.
              </p>
            </div>
          )}
        </section>

        <section className="rounded-3xl bg-white p-6 shadow-sm">
          <div className="flex flex-col gap-3 border-b border-slate-200 pb-6 md:flex-row md:items-end md:justify-between">
            <div>
              <p className="text-sm font-bold tracking-widest text-violet-600">
                AİDAT DURUMU
              </p>

              <h2 className="mt-2 text-2xl font-bold">
                {formatMonth(selectedMonth)} Öğrenci Aidatları
              </h2>

              <p className="mt-2 text-sm text-slate-500">
                Açık tutar, öğrencinin aylık aidatı ile seçilen ay için
                kaydedilen kurs aidatı ödemeleri arasındaki farktır.
              </p>
            </div>

            <Link
              href="/odemeler/yeni"
              className="rounded-xl bg-emerald-600 px-5 py-3 text-center font-bold text-white transition hover:bg-emerald-700"
            >
              Yeni Ödeme Ekle
            </Link>
          </div>

          {reportRows.length > 0 ? (
            <div className="mt-6 overflow-x-auto">
              <table className="min-w-[900px] w-full text-left">
                <thead className="border-b border-slate-200 text-sm text-slate-500">
                  <tr>
                    <th className="px-4 py-3 font-bold">Öğrenci</th>
                    <th className="px-4 py-3 font-bold">Sınıf</th>
                    <th className="px-4 py-3 text-right font-bold">
                      Beklenen
                    </th>
                    <th className="px-4 py-3 text-right font-bold">
                      Ödenen
                    </th>
                    <th className="px-4 py-3 text-right font-bold">
                      Açık Tutar
                    </th>
                    <th className="px-4 py-3 font-bold">Durum</th>
                    <th className="px-4 py-3 text-right font-bold">İşlem</th>
                  </tr>
                </thead>

                <tbody>
                  {reportRows.map((row) => (
                    <tr
                      key={row.enrollmentId}
                      className="border-b border-slate-100 last:border-0"
                    >
                      <td className="px-4 py-4">
                        <p className="font-bold text-slate-900">
                          {row.studentName}
                        </p>
                      </td>

                      <td className="px-4 py-4 text-slate-600">
                        {row.className}
                      </td>

                      <td className="px-4 py-4 text-right font-semibold">
                        {formatEuro(row.expectedAmount)}
                      </td>

                      <td className="px-4 py-4 text-right font-semibold text-emerald-700">
                        {formatEuro(row.paidAmount)}
                      </td>

                      <td className="px-4 py-4 text-right font-bold text-red-700">
                        {formatEuro(row.outstandingAmount)}
                      </td>

                      <td className="px-4 py-4">
                        <span
                          className={`rounded-full px-3 py-1 text-xs font-bold ${paymentStatusClassName(
                            row.expectedAmount,
                            row.paidAmount
                          )}`}
                        >
                          {paymentStatusLabel(
                            row.expectedAmount,
                            row.paidAmount
                          )}
                        </span>
                      </td>

                      <td className="px-4 py-4 text-right">
                        <Link
                          href={`/ogrenciler/${row.studentId}`}
                          className="text-sm font-bold text-blue-600 hover:underline"
                        >
                          Öğrenciyi Aç
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="mt-6 rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-10 text-center text-slate-500">
              Bu dönem için aktif kurs kaydı bulunamadı.
            </div>
          )}
        </section>
      </div>
    </main>
  );
}