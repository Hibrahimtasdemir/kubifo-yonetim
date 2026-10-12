import Link from "next/link";
import { notFound } from "next/navigation";
import { getLocale } from "next-intl/server";

import ClassYearEndCurriculumOverview from "@/components/education/ClassYearEndCurriculumOverview";
import PrintClassYearEndReportButton from "@/components/education/PrintClassYearEndReportButton";
import EmptyState from "@/components/ui/EmptyState";
import PageHeader from "@/components/ui/PageHeader";
import SectionCard from "@/components/ui/SectionCard";
import StatCard from "@/components/ui/StatCard";
import StatusPill from "@/components/ui/StatusPill";
import ClassYearEndTaughtContentSummary from "@/components/education/ClassYearEndTaughtContentSummary";
import { requireClassCurriculumAccess } from "@/lib/auth";
import {
  getClassYearEndReport,
  type ClassYearEndAttendanceCounts,
} from "@/lib/education/class-year-end-report";

type PageProps = {
  params: Promise<{
    id: string;
  }>;
};

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const secondaryActionClass =
  "inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-300 bg-white px-5 py-3 text-center text-sm font-black text-slate-700 shadow-sm transition hover:border-slate-400 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#264253]/10 print:hidden";

function formatPercent(
  value: number,
  locale: string,
) {
  return new Intl.NumberFormat(
    locale === "de"
      ? "de-DE"
      : "tr-TR",
    {
      style: "percent",
      maximumFractionDigits: 0,
    },
  ).format(value);
}

function formatDate(
  value: string | null,
  locale: string,
) {
  if (!value) {
    return "—";
  }

  return new Intl.DateTimeFormat(
    locale === "de"
      ? "de-DE"
      : "tr-TR",
    {
      dateStyle: "medium",
    },
  ).format(
    new Date(
      `${value.slice(
        0,
        10,
      )}T12:00:00Z`,
    ),
  );
}

function formatMeetingDay(
  value: string,
  isGerman: boolean,
) {
  if (!isGerman) {
    return value;
  }

  const labels: Record<
    string,
    string
  > = {
    Pazartesi: "Montag",
    Salı: "Dienstag",
    Çarşamba: "Mittwoch",
    Perşembe: "Donnerstag",
    Cuma: "Freitag",
    Cumartesi: "Samstag",
    Pazar: "Sonntag",
    "Hafta içi": "Werktags",
  };

  return labels[value] ?? value;
}

function attendanceTotalLabel(
  counts: ClassYearEndAttendanceCounts,
  isGerman: boolean,
) {
  return isGerman
    ? `${counts.present} anwesend · ${counts.late} verspätet · ${counts.absent} abwesend · ${counts.excused} entschuldigt`
    : `${counts.present} hazır · ${counts.late} geç · ${counts.absent} gelmedi · ${counts.excused} mazeretli`;
}

export default async function ClassYearEndReportPage({
  params,
}: PageProps) {
  const { id } =
    await params;

  if (
    !UUID_PATTERN.test(id)
  ) {
    notFound();
  }

  const [
    currentUser,
    locale,
  ] = await Promise.all([
    requireClassCurriculumAccess(
      id,
    ),
    getLocale(),
  ]);

  const report =
    await getClassYearEndReport(
      id,
    );

  if (!report) {
    notFound();
  }

  const isGerman =
    locale === "de";

  const completedWeeks =
    report.curriculum.weeks.filter(
      (week) =>
        week.isCompleted,
    );

  const hasCurriculum =
    Boolean(
      report.curriculum
        .assignmentId &&
        report.curriculum
          .programId,
    );

  const hasAttendance =
    report.attendance
      .recordCount > 0;

  const hasStudents =
    report.students.count >
    0;

  const classSchedule =
    `${formatMeetingDay(
      report.classRoom
        .meetingDay,
      isGerman,
    )} ${report.classRoom.startTime.slice(
      0,
      5,
    )}–${report.classRoom.endTime.slice(
      0,
      5,
    )}`;

  const printGeneratedLabel =
    new Intl.DateTimeFormat(
      isGerman
        ? "de-DE"
        : "tr-TR",
      {
        dateStyle: "medium",
        timeStyle: "short",
        timeZone:
          "Europe/Berlin",
      },
    ).format(new Date());

  return (
    <main className="min-h-screen bg-transparent p-4 text-slate-900 sm:p-6 md:p-8 print:bg-white print:p-0">
      <div className="mx-auto max-w-[1320px] print:max-w-none">
        <div className="mb-4 hidden border-b-2 border-[#264253] pb-3 print:block">
  <p className="text-[8px] font-black uppercase tracking-[0.16em] text-[#31596f]">
    Kunst und Bildungsforum e.V. · KUBIFO
  </p>

  <h1 className="mt-1 text-[20px] font-black leading-tight text-slate-950">
    {isGerman
      ? "Jahresbericht der Klasse"
      : "Sınıf Yıl Sonu Raporu"}
  </h1>

  <p className="mt-1 text-[10px] font-bold text-slate-700">
    {report.classRoom.name}
    {" · "}
    {report.academicYear.label}
    {isGerman
      ? " Schuljahr"
      : " eğitim yılı"}
  </p>
</div>
        <PageHeader
          className="print:hidden"
          eyebrow={
            isGerman
              ? "BILDUNGSBERICHT"
              : "EĞİTİM RAPORU"
          }
          title={
            isGerman
              ? "Jahresbericht der Klasse"
              : "Sınıf Yıl Sonu Raporu"
          }
          description={
            isGerman
              ? `${report.classRoom.name} · Schuljahr ${report.academicYear.label}`
              : `${report.classRoom.name} · ${report.academicYear.label} eğitim yılı`
          }
          actions={
            <>
              <PrintClassYearEndReportButton
                label={
                  isGerman
                    ? "Drucken / PDF"
                    : "Yazdır / PDF"
                }
              />

              <Link
                href={`/siniflar/${report.classRoom.id}`}
                className={
                  secondaryActionClass
                }
              >
                {isGerman
                  ? "Zur Klasse"
                  : "Sınıfa Dön"}
              </Link>

              {hasCurriculum && (
                <Link
                  href={`/siniflar/${report.classRoom.id}/mufredat`}
                  className={
                    secondaryActionClass
                  }
                >
                  {isGerman
                    ? "Zum Lehrplan"
                    : "Müfredata Git"}
                </Link>
              )}
            </>
          }
        />

        <section className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4 print:grid-cols-4">
          <StatCard
            title={
              isGerman
                ? "LEHRPLANFORTSCHRITT"
                : "MÜFREDAT İLERLEMESİ"
            }
            value={formatPercent(
              report.curriculum
                .completionRate,
              locale,
            )}
            description={
              isGerman
                ? `${report.curriculum.completedWeeks} von ${report.curriculum.totalWeeks} Wochen abgeschlossen`
                : `${report.curriculum.completedWeeks}/${report.curriculum.totalWeeks} hafta tamamlandı`
            }
            tone="brand"
          />

          <StatCard
            title={
              isGerman
                ? "UNTERRICHTSTAGE"
                : "DERS YAPILAN GÜN"
            }
            value={String(
              report.attendance
                .lessonDayCount,
            )}
            description={
              isGerman
                ? `${report.attendance.recordCount} Anwesenheitseinträge`
                : `${report.attendance.recordCount} yoklama kaydı`
            }
            tone="blue"
          />

          <StatCard
            title={
              isGerman
                ? "SCHÜLER"
                : "ÖĞRENCİ"
            }
            value={String(
              report.students.count,
            )}
            description={
              isGerman
                ? "Schüler im Berichtszeitraum"
                : "Rapor döneminde sınıfta bulunan öğrenci"
            }
            tone="emerald"
          />

          <StatCard
            title={
              isGerman
                ? "ABGESCHLOSSENE WOCHEN"
                : "İŞLENEN HAFTA"
            }
            value={String(
              report.curriculum
                .completedWeeks,
            )}
            description={
              isGerman
                ? `${report.curriculum.definedWeeks} definierte Lehrplanwochen`
                : `${report.curriculum.definedWeeks} tanımlı müfredat haftası`
            }
            tone={
              report.curriculum
                .completedWeeks > 0
                ? "violet"
                : "slate"
            }
          />
        </section>

        <SectionCard
  className="mb-6 print:mb-3 print:break-inside-avoid print:rounded-xl print:p-3 print:shadow-none print:ring-0"
  eyebrow={
    isGerman
      ? "KLASSENINFORMATION"
      : "SINIF BİLGİLERİ"
  }
  title={report.classRoom.name}
  description={
    isGerman
      ? "Grunddaten des ausgewerteten Unterrichtszeitraums."
      : "Raporlanan eğitim döneminin temel sınıf bilgileri."
  }
  actions={
    <StatusPill
      tone={
        report.classRoom.isActive
          ? "success"
          : "neutral"
      }
    >
      {report.classRoom.isActive
        ? isGerman
          ? "Aktiv"
          : "Aktif"
        : isGerman
          ? "Archiviert"
          : "Arşivlenmiş"}
    </StatusPill>
  }
>
  <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4 print:grid-cols-4 print:gap-2">
    <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 print:rounded-lg print:p-2">
      <p className="text-[11px] font-black uppercase tracking-[0.12em] text-slate-500 print:text-[7px]">
        {isGerman
          ? "Schuljahr"
          : "Eğitim yılı"}
      </p>

      <p className="mt-2 font-black text-slate-950 print:mt-1 print:text-[9px]">
        {report.academicYear.label}
      </p>

      <p className="mt-1 text-xs font-semibold text-slate-500 print:text-[7px]">
        {formatDate(
          report.academicYear.startDate,
          locale,
        )}
        {" – "}
        {formatDate(
          report.academicYear.endDate,
          locale,
        )}
      </p>
    </div>

    <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 print:rounded-lg print:p-2">
      <p className="text-[11px] font-black uppercase tracking-[0.12em] text-slate-500 print:text-[7px]">
        {isGerman
          ? "Unterricht"
          : "Ders programı"}
      </p>

      <p className="mt-2 font-black text-slate-950 print:mt-1 print:text-[9px]">
        {classSchedule}
      </p>

      <p className="mt-1 text-xs font-semibold text-slate-500 print:text-[7px]">
        {report.classRoom.room ??
          (isGerman
            ? "Kein Raum angegeben"
            : "Derslik belirtilmemiş")}
      </p>
    </div>

    <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 print:rounded-lg print:p-2">
      <p className="text-[11px] font-black uppercase tracking-[0.12em] text-slate-500 print:text-[7px]">
        {isGerman
          ? "Lehrplan"
          : "Müfredat"}
      </p>

      <p className="mt-2 font-black text-slate-950 print:mt-1 print:text-[9px]">
        {report.curriculum.programTitle ??
          (isGerman
            ? "Kein Lehrplan zugewiesen"
            : "Müfredat atanmamış")}
      </p>

      <p className="mt-1 text-xs font-semibold text-slate-500 print:text-[7px]">
        {report.curriculum.totalWeeks > 0
          ? isGerman
            ? `${report.curriculum.totalWeeks} Wochen`
            : `${report.curriculum.totalWeeks} hafta`
          : "—"}
      </p>
    </div>

    <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 print:rounded-lg print:p-2">
      <p className="text-[11px] font-black uppercase tracking-[0.12em] text-slate-500 print:text-[7px]">
        {isGerman
          ? "Bericht erstellt"
          : "Rapor oluşturma"}
      </p>

      <p className="mt-2 font-black text-slate-950 print:mt-1 print:text-[9px]">
        {printGeneratedLabel}
      </p>

      <p className="mt-1 text-xs font-semibold text-slate-500 print:hidden">
        {isGerman
          ? `Zugriff: ${currentUser.role}`
          : `Erişim: ${currentUser.role}`}
      </p>
    </div>
  </div>
</SectionCard>

        <SectionCard
          className="mb-6 print:break-inside-avoid"
          eyebrow={
            isGerman
              ? "ANWESENHEIT"
              : "YOKLAMA"
          }
          title={
            isGerman
              ? "Teilnahmeübersicht"
              : "Katılım Özeti"
          }
          description={
            isGerman
              ? "Zusammenfassung der im Berichtszeitraum erfassten Anwesenheiten."
              : "Eğitim yılı içinde kaydedilmiş yoklama durumlarının özeti."
          }
        >
          {hasAttendance ? (
            <>
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4 print:grid-cols-4">
                <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4">
                  <p className="text-[11px] font-black uppercase tracking-[0.12em] text-emerald-700">
                    {isGerman
                      ? "ANWESEND"
                      : "HAZIR"}
                  </p>

                  <p className="mt-2 text-3xl font-black text-emerald-800">
                    {
                      report
                        .attendance
                        .counts
                        .present
                    }
                  </p>
                </div>

                <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4">
                  <p className="text-[11px] font-black uppercase tracking-[0.12em] text-amber-700">
                    {isGerman
                      ? "VERSPÄTET"
                      : "GEÇ"}
                  </p>

                  <p className="mt-2 text-3xl font-black text-amber-800">
                    {
                      report
                        .attendance
                        .counts
                        .late
                    }
                  </p>
                </div>

                <div className="rounded-2xl border border-red-200 bg-red-50 p-4">
                  <p className="text-[11px] font-black uppercase tracking-[0.12em] text-red-700">
                    {isGerman
                      ? "ABWESEND"
                      : "GELMEDİ"}
                  </p>

                  <p className="mt-2 text-3xl font-black text-red-800">
                    {
                      report
                        .attendance
                        .counts
                        .absent
                    }
                  </p>
                </div>

                <div className="rounded-2xl border border-blue-200 bg-blue-50 p-4">
                  <p className="text-[11px] font-black uppercase tracking-[0.12em] text-blue-700">
                    {isGerman
                      ? "ENTSCHULDIGT"
                      : "MAZERETLİ"}
                  </p>

                  <p className="mt-2 text-3xl font-black text-blue-800">
                    {
                      report
                        .attendance
                        .counts
                        .excused
                    }
                  </p>
                </div>
              </div>

              <p className="mt-4 text-sm font-semibold text-slate-600">
                {attendanceTotalLabel(
                  report.attendance
                    .counts,
                  isGerman,
                )}
              </p>
            </>
          ) : (
            <EmptyState
              title={
                isGerman
                  ? "Keine Anwesenheitsdaten"
                  : "Yoklama verisi bulunmuyor"
              }
              description={
                isGerman
                  ? "Für diesen Berichtszeitraum wurden noch keine Anwesenheitseinträge gespeichert."
                  : "Bu eğitim yılı için henüz yoklama kaydı bulunmuyor."
              }
            />
          )}
        </SectionCard>

        <SectionCard
  className="mb-6 print:mb-3 print:break-inside-avoid print:rounded-xl print:p-3 print:shadow-none print:ring-0"
  eyebrow={
    isGerman
      ? "JAHRESINHALTE"
      : "YILLIK İÇERİK"
  }
  title={
    isGerman
      ? "Inhaltsübersicht des Jahres"
      : "Yılın İçerik Özeti"
  }
  description={
    isGerman
      ? "Die behandelten Inhalte werden nach Themenbereichen kompakt zusammengefasst. Bei Bedarf können alle Inhalte eines Bereichs geöffnet werden."
      : "Tamamlanan müfredat haftalarındaki içerikler ders alanlarına göre kompakt olarak özetlenir. İhtiyaç halinde bir alanın tüm içerikleri açılabilir."
  }
>
  {completedWeeks.length > 0 ? (
    <ClassYearEndTaughtContentSummary
      locale={
        isGerman
          ? "de"
          : "tr"
      }
      content={
        report.curriculum
          .taughtContent
      }
    />
  ) : (
    <EmptyState
      title={
        isGerman
          ? "Noch keine Lehrplanwoche abgeschlossen"
          : "Henüz tamamlanmış müfredat haftası yok"
      }
      description={
        isGerman
          ? "Sobald Lehrplanwochen als abgeschlossen markiert werden, erscheint hier automatisch die Jahresübersicht."
          : "Müfredat haftaları tamamlandı olarak işaretlendikçe yılın içerik özeti burada otomatik olarak oluşacak."
      }
    />
  )}
</SectionCard>

        <SectionCard
          className="mb-6"
          eyebrow={
            isGerman
              ? "LEHRPLANÜBERSICHT"
              : "MÜFREDAT HARİTASI"
          }
          title={
            isGerman
              ? "40-Wochen-Lehrplan"
              : "40 Haftalık Müfredat Haritası"
          }
          description={
            isGerman
              ? "Alle Lehrplanwochen auf einen Blick. Wähle eine Woche aus, um die Details zu öffnen."
              : "Tüm müfredat haftalarını tek bakışta gör. Ayrıntıları incelemek için bir haftaya tıkla."
          }
        >
          {report.curriculum.weeks
            .length > 0 ? (
            <ClassYearEndCurriculumOverview
              locale={
                isGerman
                  ? "de"
                  : "tr"
              }
              weeks={
                report.curriculum
                  .weeks
              }
              totalWeeks={
                report.curriculum
                  .totalWeeks
              }
            />
          ) : (
            <EmptyState
              title={
                isGerman
                  ? "Kein Lehrplan vorhanden"
                  : "Müfredat bulunmuyor"
              }
              description={
                isGerman
                  ? "Für diese Klasse wurden keine Lehrplanwochen gefunden."
                  : "Bu sınıf için tanımlanmış müfredat haftası bulunamadı."
              }
            />
          )}
        </SectionCard>

        <SectionCard
          className="mb-6"
          eyebrow={
            isGerman
              ? "SCHÜLER"
              : "ÖĞRENCİLER"
          }
          title={
            isGerman
              ? "Anwesenheit nach Schüler"
              : "Öğrenci Bazlı Yoklama Özeti"
          }
          description={
            isGerman
              ? "Anwesenheitsdaten der Schüler, die während des Berichtszeitraums der Klasse zugeordnet waren oder für die Anwesenheit erfasst wurde."
              : "Rapor döneminde sınıfta bulunan veya adına yoklama kaydı oluşturulmuş öğrencilerin dönem özeti."
          }
        >
          {hasStudents ? (
            <>
              <div className="grid gap-3 md:hidden print:hidden">
                {report.students.rows.map(
                  (student) => (
                    <article
                      key={
                        student.studentId
                      }
                      className="rounded-2xl border border-slate-200 bg-white p-4"
                    >
                      <p className="font-black text-slate-950">
                        {
                          student.firstName
                        }{" "}
                        {
                          student.lastName
                        }
                      </p>

                      <p className="mt-2 text-xs font-semibold text-slate-500">
                        {attendanceTotalLabel(
                          student.attendance,
                          isGerman,
                        )}
                      </p>
                    </article>
                  ),
                )}
              </div>

              <div className="hidden overflow-x-auto rounded-2xl border border-slate-200 bg-white md:block print:block">
                <table className="w-full min-w-[850px] border-collapse text-left text-sm print:min-w-0">
                  <thead>
                    <tr className="bg-slate-50 text-slate-600">
                      <th className="border-b border-slate-200 px-4 py-3 font-black">
                        {isGerman
                          ? "Schüler"
                          : "Öğrenci"}
                      </th>

                      <th className="border-b border-slate-200 px-4 py-3 text-right font-black">
                        {isGerman
                          ? "Anwesend"
                          : "Hazır"}
                      </th>

                      <th className="border-b border-slate-200 px-4 py-3 text-right font-black">
                        {isGerman
                          ? "Verspätet"
                          : "Geç"}
                      </th>

                      <th className="border-b border-slate-200 px-4 py-3 text-right font-black">
                        {isGerman
                          ? "Abwesend"
                          : "Gelmedi"}
                      </th>

                      <th className="border-b border-slate-200 px-4 py-3 text-right font-black">
                        {isGerman
                          ? "Entschuldigt"
                          : "Mazeretli"}
                      </th>

                      <th className="border-b border-slate-200 px-4 py-3 text-right font-black">
                        {isGerman
                          ? "Gesamt"
                          : "Toplam"}
                      </th>
                    </tr>
                  </thead>

                  <tbody>
                    {report.students.rows.map(
                      (student) => (
                        <tr
                          key={
                            student.studentId
                          }
                          className="border-b border-slate-200 last:border-0"
                        >
                          <td className="px-4 py-3">
                            <p className="font-black text-slate-900">
                              {
                                student.firstName
                              }{" "}
                              {
                                student.lastName
                              }
                            </p>

                            {(student.enrollmentStartDate ||
                              student.enrollmentEndDate) && (
                              <p className="mt-1 text-xs font-semibold text-slate-500">
                                {student.enrollmentStartDate
                                  ? formatDate(
                                      student.enrollmentStartDate,
                                      locale,
                                    )
                                  : "—"}
                                {" – "}
                                {student.enrollmentEndDate
                                  ? formatDate(
                                      student.enrollmentEndDate,
                                      locale,
                                    )
                                  : isGerman
                                    ? "laufend"
                                    : "devam ediyor"}
                              </p>
                            )}
                          </td>

                          <td className="px-4 py-3 text-right font-bold tabular-nums text-emerald-700">
                            {
                              student
                                .attendance
                                .present
                            }
                          </td>

                          <td className="px-4 py-3 text-right font-bold tabular-nums text-amber-700">
                            {
                              student
                                .attendance
                                .late
                            }
                          </td>

                          <td className="px-4 py-3 text-right font-bold tabular-nums text-red-700">
                            {
                              student
                                .attendance
                                .absent
                            }
                          </td>

                          <td className="px-4 py-3 text-right font-bold tabular-nums text-blue-700">
                            {
                              student
                                .attendance
                                .excused
                            }
                          </td>

                          <td className="px-4 py-3 text-right font-black tabular-nums text-slate-950">
                            {
                              student
                                .attendance
                                .total
                            }
                          </td>
                        </tr>
                      ),
                    )}
                  </tbody>
                </table>
              </div>
            </>
          ) : (
            <EmptyState
              title={
                isGerman
                  ? "Keine Schülerdaten"
                  : "Öğrenci verisi bulunmuyor"
              }
              description={
                isGerman
                  ? "Im gewählten Berichtszeitraum wurden keine Schüler für diese Klasse gefunden."
                  : "Bu eğitim yılı içinde sınıfa ait öğrenci kaydı bulunamadı."
              }
            />
          )}
        </SectionCard>

        <footer className="mt-8 hidden border-t border-slate-300 pt-4 text-xs font-semibold text-slate-500 print:block">
          <div className="flex items-center justify-between gap-4">
            <span>
              Kunst und Bildungsforum e.V. · KUBIFO
            </span>

            <span>
              {isGerman
                ? `Erstellt: ${printGeneratedLabel}`
                : `Oluşturuldu: ${printGeneratedLabel}`}
            </span>
          </div>
        </footer>
      </div>
    </main>
  );
}