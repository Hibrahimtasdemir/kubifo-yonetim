import Link from "next/link";
import { getLocale } from "next-intl/server";
import PrintYearEndReportButton from "@/components/finance/PrintYearEndReportButton";
import EmptyState from "@/components/ui/EmptyState";
import PageHeader from "@/components/ui/PageHeader";
import SectionCard from "@/components/ui/SectionCard";
import StatCard from "@/components/ui/StatCard";
import StatusPill from "@/components/ui/StatusPill";
import { requireAnyRole } from "@/lib/auth";
import {
  getCurrentYearInBerlin,
  getYearEndReport,
  normalizeReportDuration,
  normalizeReportYear,
} from "@/lib/finance/year-end-report";

type YearEndReportPageProps = {
  searchParams: Promise<{
    year?: string;
    duration?: string;
  }>;
};

function formatEuro(value: number) {
  return new Intl.NumberFormat("de-DE", {
    style: "currency",
    currency: "EUR",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

function formatPercent(value: number, locale: string) {
  return new Intl.NumberFormat(
    locale === "de" ? "de-DE" : "tr-TR",
    {
      style: "percent",
      maximumFractionDigits: 1,
    }
  ).format(value);
}

function formatMonth(monthValue: string, locale: string) {
  return new Intl.DateTimeFormat(
    locale === "de" ? "de-DE" : "tr-TR",
    {
      month: "long",
      year: "numeric",
    }
  ).format(
    new Date(`${monthValue}-01T12:00:00`)
  );
}

function incomeTypeLabel(
  paymentType: string,
  isGerman: boolean
) {
  const labels: Record<string, string> = {
    course_fee: isGerman
      ? "Bildungsbeiträge"
      : "Eğitim aidatları",
    membership_fee: isGerman
      ? "Mitgliedsbeiträge"
      : "Üyelik aidatları",
    donation: isGerman ? "Spenden" : "Bağışlar",
    other: isGerman
      ? "Sonstige Einnahmen"
      : "Diğer gelirler",
  };

  return labels[paymentType] ?? paymentType;
}

function paymentMethodLabel(
  method: string,
  isGerman: boolean
) {
  const labels: Record<string, string> = {
    cash: isGerman ? "Kasse / Bar" : "Kasa / Elden",
    manual_bank: isGerman ? "Bank" : "Banka",
  };

  return labels[method] ?? method;
}

export default async function YearEndReportPage({
  searchParams,
}: YearEndReportPageProps) {
  await requireAnyRole("admin", "finance");

  const locale = await getLocale();
  const isGerman = locale === "de";
  const currentYear = getCurrentYearInBerlin();
  const params = await searchParams;
  const duration = normalizeReportDuration(
    params.duration
  );

  const latestAllowedStartYear =
    currentYear - duration + 1;

  const requestedYear = normalizeReportYear(
    params.year,
    latestAllowedStartYear
  );

  const selectedYear = Math.min(
    requestedYear,
    latestAllowedStartYear
  );

  const report = await getYearEndReport({
    startYear: selectedYear,
    duration,
  });

  const yearOptions = Array.from(
    { length: 10 },
    (_, index) => latestAllowedStartYear - index
  );

  const hasFinancialEntries =
    report.postedPaymentCount > 0 ||
    report.postedExpenseCount > 0;

  const summaryCards = [
    {
      title: isGerman
        ? "GESAMTEINNAHMEN"
        : "TOPLAM GELİR",
      value: formatEuro(report.totalIncome),
      description: isGerman
        ? `${report.postedPaymentCount} gültige Einnahmenbuchungen`
        : `${report.postedPaymentCount} geçerli gelir kaydı`,
      tone: "emerald",
    },
    {
      title: isGerman
        ? "GESAMTAUSGABEN"
        : "TOPLAM GİDER",
      value: formatEuro(report.totalExpense),
      description: isGerman
        ? `${report.postedExpenseCount} gültige Ausgabenbuchungen`
        : `${report.postedExpenseCount} geçerli gider kaydı`,
      tone: "red",
    },
    {
      title: isGerman
        ? "JAHRESERGEBNIS"
        : "DÖNEM SONUCU",
      value: formatEuro(report.netResult),
      description: isGerman
        ? "Einnahmen abzüglich Ausgaben"
        : "Gelirlerden giderler çıkarıldı",
      tone: report.netResult >= 0 ? "brand" : "amber",
    },
    {
      title: isGerman
        ? "STORNIERTE BUCHUNGEN"
        : "İPTAL KAYITLARI",
      value: String(
        report.cancelledPaymentCount +
          report.cancelledExpenseCount
      ),
      description: isGerman
        ? `${report.cancelledPaymentCount} Einnahmen · ${report.cancelledExpenseCount} Ausgaben`
        : `${report.cancelledPaymentCount} gelir · ${report.cancelledExpenseCount} gider`,
      tone: "slate",
    },
  ] as const;

  return (
    <main className="min-h-screen bg-slate-100 p-4 text-slate-900 sm:p-6 md:p-8 print:bg-white print:p-0">
      <div className="mx-auto max-w-[1500px] print:max-w-none">
        <PageHeader
          className="print:mb-4 print:border-0 print:p-0 print:shadow-none"
          eyebrow={
            isGerman
              ? "FINANZVERWALTUNG"
              : "FİNANS YÖNETİMİ"
          }
          title={
            isGerman
              ? "Jahresabrechnung"
              : "Yıl Sonu Finans Raporu"
          }
          description={
            isGerman
              ? `Einnahmen, Ausgaben und Jahresergebnis für den Zeitraum ${report.periodLabel}.`
              : `${report.periodLabel} dönemi için gelir, gider ve dönem sonucu.`
          }
          actions={
            <>
              <Link
                href={`/finans-raporlari/yillik/excel?year=${selectedYear}&duration=${duration}`}
                className="inline-flex min-h-11 items-center justify-center rounded-xl bg-emerald-600 px-5 py-3 text-center text-sm font-bold text-white transition hover:bg-emerald-700 print:hidden"
              >
                {isGerman
                  ? "Excel herunterladen"
                  : "Excel İndir"}
              </Link>

              <PrintYearEndReportButton
                label={
                  isGerman
                    ? "Drucken / PDF"
                    : "Yazdır / PDF"
                }
              />

              <Link
                href="/finans-raporlari"
                className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-200 bg-white px-5 py-3 text-center text-sm font-bold text-slate-700 transition hover:bg-slate-50 print:hidden"
              >
                {isGerman
                  ? "Monatsbericht"
                  : "Aylık Rapor"}
              </Link>
            </>
          }
        />

        <SectionCard
          className="mb-6 print:hidden"
          eyebrow={
            isGerman
              ? "BERICHTSZEITRAUM"
              : "RAPOR DÖNEMİ"
          }
          title={
            isGerman
              ? "Ein oder zwei Kalenderjahre"
              : "Bir veya iki takvim yılı"
          }
          description={
            isGerman
              ? "Bei zwei Jahren werden beide Kalenderjahre gemeinsam und getrennt ausgewertet."
              : "İki yıl seçildiğinde yıllar hem birlikte hem ayrı ayrı karşılaştırılır."
          }
          actions={
            <StatusPill tone="info">
              {report.periodLabel}
            </StatusPill>
          }
        >
          <form
            method="get"
            className="grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]"
          >
            <div className="min-w-0">
              <label
                htmlFor="year"
                className="mb-2 block text-sm font-black text-slate-700"
              >
                {isGerman ? "Startjahr" : "Başlangıç yılı"}
              </label>

              <select
                id="year"
                name="year"
                defaultValue={String(selectedYear)}
                className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-bold text-slate-800 outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10"
              >
                {yearOptions.map((year) => (
                  <option key={year} value={year}>
                    {year}
                  </option>
                ))}
              </select>
            </div>

            <div className="min-w-0">
              <label
                htmlFor="duration"
                className="mb-2 block text-sm font-black text-slate-700"
              >
                {isGerman
                  ? "Berichtsumfang"
                  : "Rapor kapsamı"}
              </label>

              <select
                id="duration"
                name="duration"
                defaultValue={String(duration)}
                className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-bold text-slate-800 outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10"
              >
                <option value="1">
                  {isGerman
                    ? "1 Kalenderjahr"
                    : "1 takvim yılı"}
                </option>
                <option value="2">
                  {isGerman
                    ? "2 Kalenderjahre"
                    : "2 takvim yılı"}
                </option>
              </select>
            </div>

            <button
              type="submit"
              className="min-h-11 self-end rounded-xl bg-[#264253] px-6 py-3 text-sm font-black text-white transition hover:bg-[#1d3542]"
            >
              {isGerman
                ? "Bericht erstellen"
                : "Raporu Oluştur"}
            </button>
          </form>
        </SectionCard>

        <div className="mb-6 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-900 print:border-slate-300 print:bg-white">
          <p className="font-black">
            {isGerman
              ? "Arbeitsunterlage für die Jahresabrechnung"
              : "Yıllık hesap hazırlığı çalışma belgesi"}
          </p>
          <p className="mt-1">
            {isGerman
              ? "Die Auswertung basiert auf dem Zahlungsdatum und enthält nur gültige Buchungen in den Summen. Sie ersetzt keine Steuerberatung und übermittelt keine Daten an ELSTER oder das Finanzamt."
              : "Hesaplama ödeme tarihine dayanır ve toplamlara yalnızca geçerli kayıtlar girer. Bu belge vergi danışmanlığının yerine geçmez; ELSTER veya Finanzamt’a veri göndermez."}
          </p>
        </div>

        <section className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4 print:grid-cols-4">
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

        {!hasFinancialEntries ? (
          <EmptyState
            title={
              isGerman
                ? "Keine Buchungen im Zeitraum"
                : "Dönemde kayıt bulunamadı"
            }
            description={
              isGerman
                ? "Für den ausgewählten Zeitraum wurden keine gültigen Einnahmen oder Ausgaben gefunden."
                : "Seçili dönemde geçerli gelir veya gider kaydı bulunamadı."
            }
          />
        ) : (
          <>
            <SectionCard
              className="mb-6 print:break-inside-avoid"
              eyebrow={
                isGerman
                  ? "JAHRESVERGLEICH"
                  : "YIL KARŞILAŞTIRMASI"
              }
              title={
                duration === 2
                  ? isGerman
                    ? "Beide Jahre im Vergleich"
                    : "İki yılın karşılaştırması"
                  : isGerman
                    ? "Jahresübersicht"
                    : "Yıllık özet"
              }
            >
              <div className="overflow-x-auto">
                <table className="w-full min-w-[760px] border-separate border-spacing-0 text-sm">
                  <thead>
                    <tr className="text-left text-xs font-black tracking-wide text-slate-500">
                      <th className="border-b border-slate-200 px-3 py-3">
                        {isGerman ? "Jahr" : "Yıl"}
                      </th>
                      <th className="border-b border-slate-200 px-3 py-3 text-right">
                        {isGerman ? "Einnahmen" : "Gelir"}
                      </th>
                      <th className="border-b border-slate-200 px-3 py-3 text-right">
                        {isGerman ? "Ausgaben" : "Gider"}
                      </th>
                      <th className="border-b border-slate-200 px-3 py-3 text-right">
                        {isGerman ? "Ergebnis" : "Sonuç"}
                      </th>
                      <th className="border-b border-slate-200 px-3 py-3 text-right">
                        {isGerman
                          ? "Gültige Buchungen"
                          : "Geçerli kayıt"}
                      </th>
                      <th className="border-b border-slate-200 px-3 py-3 text-right">
                        {isGerman ? "Storniert" : "İptal"}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.yearSummaries.map((row) => (
                      <tr key={row.year}>
                        <td className="border-b border-slate-100 px-3 py-3 font-black text-slate-900">
                          {row.year}
                        </td>
                        <td className="border-b border-slate-100 px-3 py-3 text-right font-bold tabular-nums text-emerald-700">
                          {formatEuro(row.income)}
                        </td>
                        <td className="border-b border-slate-100 px-3 py-3 text-right font-bold tabular-nums text-rose-700">
                          {formatEuro(row.expense)}
                        </td>
                        <td className="border-b border-slate-100 px-3 py-3 text-right font-black tabular-nums text-slate-950">
                          {formatEuro(row.net)}
                        </td>
                        <td className="border-b border-slate-100 px-3 py-3 text-right tabular-nums">
                          {row.postedPaymentCount +
                            row.postedExpenseCount}
                        </td>
                        <td className="border-b border-slate-100 px-3 py-3 text-right tabular-nums">
                          {row.cancelledPaymentCount +
                            row.cancelledExpenseCount}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </SectionCard>

            <div className="mb-6 grid gap-6 xl:grid-cols-2 print:grid-cols-2">
              <SectionCard
                className="print:break-inside-avoid"
                eyebrow={
                  isGerman
                    ? "EINNAHMEARTEN"
                    : "GELİR TÜRLERİ"
                }
                title={
                  isGerman
                    ? "Verteilung der Einnahmen"
                    : "Gelir dağılımı"
                }
              >
                <div className="grid gap-3">
                  {report.incomeTypeSummaries.map(
                    (row) => (
                      <div
                        key={row.key}
                        className="flex items-center justify-between gap-4 rounded-xl border border-slate-200 bg-slate-50 p-4"
                      >
                        <div className="min-w-0">
                          <p className="font-black text-slate-900">
                            {incomeTypeLabel(
                              row.key,
                              isGerman
                            )}
                          </p>
                          <p className="mt-1 text-xs text-slate-500">
                            {row.count}{" "}
                            {isGerman
                              ? "Buchungen"
                              : "kayıt"}{" "}
                            ·{" "}
                            {formatPercent(
                              row.share,
                              locale
                            )}
                          </p>
                        </div>
                        <p className="shrink-0 font-black tabular-nums text-emerald-800">
                          {formatEuro(row.amount)}
                        </p>
                      </div>
                    )
                  )}
                </div>
              </SectionCard>

              <SectionCard
                className="print:break-inside-avoid"
                eyebrow={
                  isGerman
                    ? "AUSGABENKATEGORIEN"
                    : "GİDER KATEGORİLERİ"
                }
                title={
                  isGerman
                    ? "Verteilung der Ausgaben"
                    : "Gider dağılımı"
                }
              >
                <div className="grid gap-3">
                  {report.expenseCategorySummaries.map(
                    (row) => (
                      <div
                        key={row.key}
                        className="flex items-center justify-between gap-4 rounded-xl border border-slate-200 bg-slate-50 p-4"
                      >
                        <div className="min-w-0">
                          <p className="font-black text-slate-900">
                            {row.key === "Uncategorized"
                              ? isGerman
                                ? "Ohne Kategorie"
                                : "Kategorisiz"
                              : row.key}
                          </p>
                          <p className="mt-1 text-xs text-slate-500">
                            {row.count}{" "}
                            {isGerman
                              ? "Buchungen"
                              : "kayıt"}{" "}
                            ·{" "}
                            {formatPercent(
                              row.share,
                              locale
                            )}
                          </p>
                        </div>
                        <p className="shrink-0 font-black tabular-nums text-rose-800">
                          {formatEuro(row.amount)}
                        </p>
                      </div>
                    )
                  )}
                </div>
              </SectionCard>
            </div>

            <SectionCard
              className="mb-6 print:break-inside-avoid"
              eyebrow={
                isGerman
                  ? "ZAHLUNGSWEGE"
                  : "ÖDEME YÖNTEMLERİ"
              }
              title={
                isGerman
                  ? "Kasse und Bank"
                  : "Kasa ve banka dağılımı"
              }
            >
              <div className="grid gap-4 md:grid-cols-2">
                {report.paymentMethodSummaries.map(
                  (row) => (
                    <div
                      key={row.method}
                      className="rounded-2xl border border-slate-200 bg-white p-5"
                    >
                      <p className="font-black text-slate-950">
                        {paymentMethodLabel(
                          row.method,
                          isGerman
                        )}
                      </p>
                      <dl className="mt-4 grid grid-cols-3 gap-3 text-sm">
                        <div>
                          <dt className="text-xs font-bold text-slate-500">
                            {isGerman
                              ? "Einnahmen"
                              : "Gelir"}
                          </dt>
                          <dd className="mt-1 font-black tabular-nums text-emerald-700">
                            {formatEuro(row.income)}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-xs font-bold text-slate-500">
                            {isGerman
                              ? "Ausgaben"
                              : "Gider"}
                          </dt>
                          <dd className="mt-1 font-black tabular-nums text-rose-700">
                            {formatEuro(row.expense)}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-xs font-bold text-slate-500">
                            {isGerman
                              ? "Ergebnis"
                              : "Sonuç"}
                          </dt>
                          <dd className="mt-1 font-black tabular-nums text-slate-950">
                            {formatEuro(row.net)}
                          </dd>
                        </div>
                      </dl>
                    </div>
                  )
                )}
              </div>
            </SectionCard>

            <SectionCard
              className="print:break-before-page"
              eyebrow={
                isGerman
                  ? "MONATSÜBERSICHT"
                  : "AYLIK ÖZET"
              }
              title={
                isGerman
                  ? "Einnahmen und Ausgaben nach Monat"
                  : "Aylara göre gelir ve gider"
              }
              description={
                isGerman
                  ? "Leere Monate bleiben sichtbar, damit das Kalenderjahr vollständig nachvollziehbar ist."
                  : "Takvim yılının tamamı görülebilsin diye kayıtsız aylar da listede tutulur."
              }
            >
              <div className="overflow-x-auto">
                <table className="w-full min-w-[760px] border-separate border-spacing-0 text-sm">
                  <thead>
                    <tr className="text-left text-xs font-black tracking-wide text-slate-500">
                      <th className="border-b border-slate-200 px-3 py-3">
                        {isGerman ? "Monat" : "Ay"}
                      </th>
                      <th className="border-b border-slate-200 px-3 py-3 text-right">
                        {isGerman ? "Einnahmen" : "Gelir"}
                      </th>
                      <th className="border-b border-slate-200 px-3 py-3 text-right">
                        {isGerman ? "Ausgaben" : "Gider"}
                      </th>
                      <th className="border-b border-slate-200 px-3 py-3 text-right">
                        {isGerman ? "Ergebnis" : "Sonuç"}
                      </th>
                      <th className="border-b border-slate-200 px-3 py-3 text-right">
                        {isGerman
                          ? "Einnahmen / Ausgaben"
                          : "Gelir / gider kaydı"}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.monthlySummaries.map((row) => (
                      <tr key={row.month}>
                        <td className="border-b border-slate-100 px-3 py-3 font-bold text-slate-800">
                          {formatMonth(row.month, locale)}
                        </td>
                        <td className="border-b border-slate-100 px-3 py-3 text-right font-bold tabular-nums text-emerald-700">
                          {formatEuro(row.income)}
                        </td>
                        <td className="border-b border-slate-100 px-3 py-3 text-right font-bold tabular-nums text-rose-700">
                          {formatEuro(row.expense)}
                        </td>
                        <td className="border-b border-slate-100 px-3 py-3 text-right font-black tabular-nums text-slate-950">
                          {formatEuro(row.net)}
                        </td>
                        <td className="border-b border-slate-100 px-3 py-3 text-right tabular-nums">
                          {row.postedPaymentCount} /{" "}
                          {row.postedExpenseCount}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </SectionCard>
          </>
        )}
      </div>
    </main>
  );
}
