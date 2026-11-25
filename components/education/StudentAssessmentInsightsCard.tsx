
"use client";

import { useId, useState } from "react";
import Link from "next/link";
import { createStudentAssessmentLink } from "@/lib/education/student-assessment-link";
import type {
  AssessmentSubject,
  StudentAssessmentInsights,
  StudentPriority,
} from "@/lib/education/student-assessment-insights";

type Props = {
  insights: StudentAssessmentInsights;
  locale: string;
  classId: string;
  weekId: string;
};

type Filter = StudentPriority | "attention";

const subjects: Record<
  AssessmentSubject,
  { tr: string; de: string }
> = {
  itikat: { tr: "İtikat", de: "Glaubenslehre" },
  siyer: { tr: "Siyer", de: "Prophetenbiografie" },
  ahlak: { tr: "Ahlak", de: "Ethik" },
  ibadet: { tr: "İbadet", de: "Religionspraxis" },
};

const priorities: Record<
  StudentPriority,
  { tr: string; de: string }
> = {
  review_needed: {
    tr: "Tekrar gerekli",
    de: "Wiederholung nötig",
  },
  developing: {
    tr: "Gelişiyor",
    de: "In Entwicklung",
  },
  not_assessed: {
    tr: "Değerlendirilmedi",
    de: "Noch nicht bewertet",
  },
  completed: {
    tr: "Tamamlandı",
    de: "Abgeschlossen",
  },
};

const priorityOrder: StudentPriority[] = [
  "review_needed",
  "developing",
  "not_assessed",
  "completed",
];

export default function StudentAssessmentInsightsCard({
  insights,
  locale,
  classId,
  weekId,
}: Props) {
  const de = locale === "de";

  const [filter, setFilter] = useState<Filter>("attention");
  const [detailsOpen, setDetailsOpen] = useState(false);
  const detailsId = useId();

  const counts: Record<StudentPriority, number> = {
    review_needed: insights.reviewNeededCount,
    developing: insights.developingCount,
    not_assessed: insights.notAssessedCount,
    completed: insights.completedCount,
  };

  const attentionCount =
    insights.reviewNeededCount +
    insights.developingCount +
    insights.notAssessedCount;

  const visibleStudents = insights.students.filter(
    (student) =>
      filter === "attention"
        ? student.priority !== "completed"
        : student.priority === filter,
  );

  function selectFilter(nextFilter: StudentPriority) {
    setFilter(nextFilter);
    setDetailsOpen(true);
  }

  const activeFilterLabel =
    filter === "attention"
      ? de
        ? "Offener Unterstützungsbedarf"
        : "Takip ihtiyacı olanlar"
      : de
        ? priorities[filter].de
        : priorities[filter].tr;

  return (
    <section
      aria-labelledby="student-insights-title"
      data-testid="student-assessment-insights"
      className="mb-6 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"
    >
      <p className="text-xs font-black uppercase tracking-wide text-teal-700">
        {de ? "PÄDAGOGISCHER ÜBERBLICK" : "ÖĞRETMEN TAKİBİ"}
      </p>

      <h2
        id="student-insights-title"
        className="mt-1 text-lg font-black text-slate-950"
      >
        {de
          ? "Wer benötigt diese Woche Unterstützung?"
          : "Bu hafta kimlerin desteğe ihtiyacı var?"}
      </h2>

      <p className="mt-2 text-sm leading-6 text-slate-600">
        {de
          ? "Auswertung der gespeicherten Bewertungen dieser Woche."
          : "Bu haftanın kaydedilmiş değerlendirmelerine göre hazırlanmıştır."}
      </p>

      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {priorityOrder.map((priority) => {
          const selected =
            detailsOpen && filter === priority;

          return (
            <button
              key={priority}
              type="button"
              onClick={() => selectFilter(priority)}
              aria-pressed={selected}
              aria-controls={detailsId}
              aria-label={
                de
                  ? `${priorities[priority].de}: ${counts[priority]} Schüler anzeigen`
                  : `${priorities[priority].tr}: ${counts[priority]} öğrenciyi göster`
              }
              className={`min-h-24 rounded-xl border p-3 text-left transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-teal-200 ${
                selected
                  ? "border-teal-600 bg-teal-50 ring-1 ring-teal-600"
                  : "border-slate-200 bg-slate-50 hover:border-teal-300 hover:bg-teal-50/60"
              }`}
            >
              <span className="flex items-center justify-between gap-2">
                <span className="text-2xl font-black tabular-nums text-slate-950">
                  {counts[priority]}
                </span>
                {selected && (
                  <span
                    aria-hidden="true"
                    className="text-sm font-black text-teal-700"
                  >
                    ✓
                  </span>
                )}
              </span>

              <span className="mt-1 block text-xs font-bold leading-5 text-slate-700">
                {de
                  ? priorities[priority].de
                  : priorities[priority].tr}
              </span>
            </button>
          );
        })}
      </div>

      <p className="mt-3 text-xs font-medium leading-5 text-slate-500">
        {de
          ? "Jeder Schüler wird nur einmal nach seinem vorrangigen Unterstützungsbedarf gezählt."
          : "Her öğrenci öncelikli destek durumuna göre yalnızca bir kez sayılır."}
      </p>

      <div className="mt-4 rounded-xl border border-slate-200">
        <button
          type="button"
          aria-expanded={detailsOpen}
          aria-controls={detailsId}
          onClick={() => setDetailsOpen((open) => !open)}
          className="flex min-h-12 w-full items-center justify-between gap-3 rounded-xl px-4 py-3 text-left text-sm font-black text-[#264253] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-teal-200"
        >
          <span>
            {de
              ? `Schülerdetails anzeigen (${attentionCount})`
              : `Öğrenci detaylarını göster (${attentionCount})`}
          </span>

          <span aria-hidden="true">
            {detailsOpen ? "▲" : "▼"}
          </span>
        </button>

        {detailsOpen && (
          <div
            id={detailsId}
            data-testid="student-insights-details"
            className="border-t border-slate-200 p-3 sm:p-4"
          >
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div aria-live="polite">
                <p className="text-sm font-black text-slate-900">
                  {activeFilterLabel}
                </p>
                <p className="mt-1 text-xs font-medium text-slate-600">
                  {de
                    ? `${visibleStudents.length} Schüler angezeigt`
                    : `${visibleStudents.length} öğrenci gösteriliyor`}
                </p>
              </div>

              {filter !== "attention" && (
                <button
                  type="button"
                  onClick={() => setFilter("attention")}
                  className="min-h-11 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-black text-slate-700 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-teal-200"
                >
                  {de
                    ? "Alle offenen Fälle"
                    : "Tüm takip ihtiyaçları"}
                </button>
              )}
            </div>

            {visibleStudents.length === 0 ? (
              <p
                role="status"
                className="rounded-xl bg-slate-50 p-4 text-sm font-medium text-slate-600"
              >
                {de
                  ? "Keine Schüler in dieser Kategorie."
                  : "Bu kategoride öğrenci bulunmuyor."}
              </p>
            ) : (
              <ul className="max-h-[460px] space-y-3 overflow-y-auto">
                {visibleStudents.map((student) => (
                  <li
                    key={student.id}
                    className="rounded-xl border border-slate-200 bg-slate-50 p-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="font-black text-slate-950">
                        {student.fullName}
                      </h3>
                      <span className="rounded-full border border-slate-300 bg-white px-3 py-1 text-xs font-bold text-slate-700">
                        {de
                          ? priorities[student.priority].de
                          : priorities[student.priority].tr}
                      </span>
                    </div>

                    {student.priority === "completed" ? (
                      <p className="mt-2 text-xs font-semibold text-teal-800">
                        {de
                          ? "Alle vier Fachbereiche erreicht."
                          : "Dört kazanım alanı da başarıldı."}
                      </p>
                    ) : (
                      <ul className="mt-3 flex flex-wrap gap-2">
                        {(
                          Object.entries(student.subjects) as [
                            AssessmentSubject,
                            (typeof student.subjects)[AssessmentSubject],
                          ][]
                        )
                          .filter(
                            ([, status]) => status !== "achieved",
                          )
                          .map(([subject, status]) => {
                            const description =
                              status === null
                                ? de
                                  ? "Nicht bewertet"
                                  : "Değerlendirilmedi"
                                : status === "review_needed"
                                  ? de
                                    ? "Wiederholung nötig"
                                    : "Tekrar gerekli"
                                  : de
                                    ? "In Entwicklung"
                                    : "Gelişiyor";

                            return (
                              <li
                                key={subject}
                                className="rounded-lg bg-white px-3 py-2 text-xs font-semibold text-slate-700"
                              >
                                <span className="font-black">
                                  {de
                                    ? subjects[subject].de
                                    : subjects[subject].tr}
                                </span>
                                {" · "}
                                {description}
                              </li>
                            );
                          })}
                      </ul>
                    )}

                    {student.priority !== "completed" && (
                      <div className="mt-3 flex justify-end">
                        <Link
                          href={createStudentAssessmentLink({
                            classId,
                            weekId,
                            studentId: student.id,
                          })}
                          data-testid="student-assessment-direct-link"
                          className="inline-flex min-h-11 items-center justify-center rounded-lg border border-teal-300 bg-white px-4 py-2 text-sm font-bold text-teal-900 transition hover:bg-teal-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
                        >
                          {de
                            ? "Zur Bewertung"
                            : "Değerlendirmeye git"}
                        </Link>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
