"use client";

import { useState } from "react";
import Link from "next/link";
import type { ClassEducationHubSummary } from "@/lib/education/class-hub-summary";

type Tool = {
  id: string;
  href: string;
  title: string;
  description: string;
  action: string;
  tone: string;
};

type Props = {
  locale: "tr" | "de";
  className: string;
  classId: string;
  canTakeAttendance: boolean;
  canViewCurriculum: boolean;
  canAccessQuranTracking: boolean;
  canViewResources: boolean;
  canViewCampaigns: boolean;
  canViewCalendar: boolean;
  summary: ClassEducationHubSummary;
};

const toneMap: Record<string, string> = {
  violet: "border-violet-200 bg-violet-50/70",
  emerald: "border-emerald-200 bg-emerald-50/70",
  teal: "border-teal-200 bg-teal-50/70",
  blue: "border-blue-200 bg-blue-50/70",
  amber: "border-amber-200 bg-amber-50/70",
  slate: "border-slate-200 bg-slate-50",
};

function formatDate(
  value: string | null,
  locale: "tr" | "de",
) {
  if (!value) {
    return null;
  }

  return new Intl.DateTimeFormat(
    locale === "de" ? "de-DE" : "tr-TR",
    {
      day: "2-digit",
      month: "short",
      timeZone: "Europe/Berlin",
    },
  ).format(new Date(`${value}T12:00:00`));
}

function preparationLabel(
  value: ClassEducationHubSummary["curriculum"]["preparationStatus"],
  locale: "tr" | "de",
) {
  if (!value) {
    return locale === "de"
      ? "Keine Vorbereitung"
      : "Hazırlık yok";
  }

  if (value === "ready") {
    return locale === "de"
      ? "Vorbereitung bereit"
      : "Hazırlık hazır";
  }

  if (value === "in_progress") {
    return locale === "de"
      ? "Vorbereitung läuft"
      : "Hazırlık sürüyor";
  }

  return locale === "de"
    ? "Noch nicht begonnen"
    : "Henüz başlanmadı";
}

export default function TeacherClassEducationHub(
  props: Props,
) {
  const de = props.locale === "de";
  const [attentionOpen, setAttentionOpen] = useState(false);
  const tools: Tool[] = [];

  if (props.canTakeAttendance) {
    tools.push({
      id: "attendance",
      href: `/siniflar/${props.classId}/yoklama`,
      title: de ? "Anwesenheit" : "Yoklama",
      description: de
        ? "Anwesenheit erfassen und bestehende Einträge aktualisieren."
        : "Sınıf yoklamasını al, kayıtları görüntüle ve gerektiğinde güncelle.",
      action: de
        ? "Anwesenheit öffnen"
        : "Yoklamayı Aç",
      tone: "violet",
    });
  }

  if (props.canViewCurriculum) {
    tools.push({
      id: "curriculum",
      href: `/siniflar/${props.classId}/mufredat`,
      title: de
        ? "Lehrplan & Unterrichtsvorbereitung"
        : "Müfredat & Ders Hazırlığı",
      description: de
        ? "Wochenplan, Themenfortschritt, Lehrernotizen und Vorbereitung gemeinsam verwalten."
        : "Haftalık planı, konu ilerlemesini, öğretmen notlarını ve ders hazırlığını birlikte yönet.",
      action: de
        ? "Lehrplan öffnen"
        : "Müfredatı Aç",
      tone: "emerald",
    });
  }

  if (props.canAccessQuranTracking) {
    tools.push({
      id: "quran",
      href: `/siniflar/${props.classId}/ezber-kuran`,
      title: de
        ? "Auswendiglernen & Koran"
        : "Ezber & Kur’an",
      description: de
        ? "Individuelle Lernziele und Koranfortschritt der Schüler verfolgen."
        : "Öğrencilerin bireysel ezber hedeflerini ve Kur’an gelişimini takip et.",
      action: de
        ? "Fortschritt öffnen"
        : "Takibi Aç",
      tone: "teal",
    });
  }

  if (props.canViewResources) {
    tools.push({
      id: "resources",
      href: "/kaynaklar",
      title: de
        ? "Materialbibliothek"
        : "Kaynak Kütüphanesi",
      description: de
        ? "Eigene und gemeinsame Unterrichtsmaterialien für die Vorbereitung verwenden."
        : "Ders hazırlığında kullanacağın kişisel ve ortak materyallere ulaş.",
      action: de
        ? "Materialien öffnen"
        : "Kaynakları Aç",
      tone: "blue",
    });
  }

  if (props.canViewCampaigns) {
    tools.push({
      id: "campaigns",
      href: "/kampanyalar",
      title: de
        ? "Kampagnen"
        : "Kampanyalar",
      description: de
        ? "Kampagnen der eigenen Klasse planen und den Fortschritt verfolgen."
        : "Sınıfına yönelik kampanyaları planla ve öğrenci ilerlemesini takip et.",
      action: de
        ? "Kampagnen öffnen"
        : "Kampanyaları Aç",
      tone: "amber",
    });
  }

  if (props.canViewCalendar) {
    tools.push({
      id: "calendar",
      href: "/takvim",
      title: de ? "Kalender" : "Takvim",
      description: de
        ? "Unterrichtstage, Kampagnen und Klassentermine gemeinsam sehen."
        : "Ders günlerini, kampanyaları ve sınıf etkinliklerini tek zaman çizelgesinde gör.",
      action: de
        ? "Kalender öffnen"
        : "Takvimi Aç",
      tone: "slate",
    });
  }

  if (tools.length === 0) {
    return null;
  }

  const nextLessonDate = formatDate(
    props.summary.nextLesson.date,
    props.locale,
  );

  const currentWeek =
    props.summary.curriculum.currentWeekNumber;

  return (
    <section className="mb-8 overflow-hidden rounded-3xl border border-[#264253]/15 bg-white shadow-sm">
      <div className="bg-[#264253] px-5 py-5 text-white sm:px-6">
        <p className="text-xs font-black uppercase tracking-[0.18em] text-white/70">
          {de
            ? "KLASSENMANAGEMENT"
            : "SINIF YÖNETİMİ"}
        </p>

        <h2 className="mt-1 text-xl font-black sm:text-2xl">
          {de
            ? "Bildungszentrale"
            : "Eğitim Yönetim Merkezi"}
        </h2>

        <p className="mt-1 text-sm font-semibold leading-6 text-white/75">
          {de
            ? `${props.className}: Unterricht, Lernfortschritt und Klassenplanung zentral steuern.`
            : `${props.className}: ders, gelişim ve sınıf planlamasını tek merkezden yönet.`}
        </p>
      </div>

      <div className="grid gap-3 border-b border-slate-200 bg-slate-50 p-4 sm:grid-cols-3 sm:p-5">
        <div className="rounded-2xl border border-blue-200 bg-white p-4">
          <p className="text-[11px] font-black uppercase tracking-[0.12em] text-blue-600">
            {de
              ? "NÄCHSTER UNTERRICHT"
              : "SONRAKİ DERS"}
          </p>

          <p className="mt-2 text-lg font-black text-slate-950">
            {nextLessonDate ??
              (de
                ? "Nicht geplant"
                : "Planlanmadı")}
          </p>

          <p className="mt-1 text-xs font-semibold leading-5 text-slate-500">
            {props.summary.nextLesson.weekNumber
              ? de
                ? `Woche ${props.summary.nextLesson.weekNumber}`
                : `${props.summary.nextLesson.weekNumber}. hafta`
              : de
                ? "Noch kein Termin im Lehrplan"
                : "Müfredatta ileri tarihli ders yok"}
          </p>

          {props.summary.nextLesson.theme && (
            <p className="mt-2 line-clamp-2 text-xs font-bold text-blue-700">
              {props.summary.nextLesson.theme}
            </p>
          )}
        </div>

        <div className="rounded-2xl border border-emerald-200 bg-white p-4">
          <p className="text-[11px] font-black uppercase tracking-[0.12em] text-emerald-600">
            {de
              ? "AKTUELLE WOCHE"
              : "GÜNCEL MÜFREDAT"}
          </p>

          <p className="mt-2 text-lg font-black text-slate-950">
            {currentWeek
              ? de
                ? `Woche ${currentWeek}`
                : `${currentWeek}. hafta`
              : de
                ? "Abgeschlossen"
                : "Tamamlandı"}
          </p>

          <p className="mt-1 text-xs font-semibold text-slate-500">
            {props.summary.curriculum.completedWeeks}/
            {props.summary.curriculum.totalWeeks}{" "}
            {de
              ? "Wochen abgeschlossen"
              : "hafta tamamlandı"}
          </p>

          <p className="mt-2 text-xs font-black text-emerald-700">
            {preparationLabel(
              props.summary.curriculum
                .preparationStatus,
              props.locale,
            )}
          </p>
        </div>

        <div
          className={`rounded-2xl border bg-white p-4 ${
            props.summary.attentionStudentCount > 0
              ? "border-amber-200"
              : "border-slate-200"
          }`}
        >
          <button
            type="button"
            onClick={() =>
              props.summary.attentionStudentCount > 0 &&
              setAttentionOpen((value) => !value)
            }
            className="w-full text-left"
            aria-expanded={attentionOpen}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p
                  className={`text-[11px] font-black uppercase tracking-[0.12em] ${
                    props.summary.attentionStudentCount > 0
                      ? "text-amber-600"
                      : "text-slate-500"
                  }`}
                >
                  {de
                    ? "LEHRER-FOKUS"
                    : "ÖĞRETMEN DİKKATİ"}
                </p>

                <p className="mt-2 text-lg font-black text-slate-950">
                  {props.summary.attentionStudentCount}
                </p>
              </div>

              {props.summary.attentionStudentCount > 0 && (
                <span
                  aria-hidden="true"
                  className={`mt-1 inline-block h-0 w-0 border-x-[6px] border-x-transparent border-t-[7px] border-t-slate-950 transition-transform ${
                    attentionOpen ? "rotate-180" : ""
                  }`}
                />
              )}
            </div>

            <p className="mt-1 text-xs font-semibold leading-5 text-slate-500">
              {props.summary.attentionStudentCount > 0
                ? de
                  ? "Schüler mit Wiederholungsbedarf oder Abwesenheit/Verspätung in den letzten 30 Tagen"
                  : "Tekrar ihtiyacı veya son 30 günde devamsızlık/geç kalma kaydı bulunan öğrenci"
                : de
                  ? "Aktuell kein hervorgehobener Nachverfolgungsbedarf"
                  : "Şu anda öne çıkan takip ihtiyacı yok"}
            </p>
          </button>

          {attentionOpen &&
            props.summary.attentionStudents.length > 0 && (
              <div className="mt-4 space-y-2 border-t border-amber-100 pt-4">
                {props.summary.attentionStudents.map((student) => (
                  <div
                    key={student.id}
                    className="rounded-xl border border-amber-100 bg-amber-50/60 p-3"
                  >
                    <Link
                      href={`/ogrenciler/${student.id}/gelisim-pasaportu`}
                      className="font-black text-slate-900 hover:text-amber-800 hover:underline"
                    >
                      {student.firstName} {student.lastName}
                    </Link>

                    <div className="mt-2 flex flex-wrap gap-2">
                      {student.reasons.map((reason) => (
                        <span
                          key={reason}
                          className="rounded-full bg-white px-2.5 py-1 text-[11px] font-black text-amber-800"
                        >
                          {reason === "review_needed"
                            ? de
                              ? "Wiederholung nötig"
                              : "Tekrar gerekli"
                            : reason === "absence"
                              ? de
                                ? "Abwesenheit"
                                : "Devamsızlık"
                              : de
                                ? "Verspätung"
                                : "Geç kalma"}
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
        </div>
      </div>

      <div className="grid gap-4 p-4 sm:p-5 md:grid-cols-2 xl:grid-cols-3">
        {tools.map((tool) => (
          <article
            key={tool.id}
            className={`flex min-h-[190px] flex-col rounded-2xl border p-4 ${toneMap[tool.tone]}`}
          >
            <h3 className="text-base font-black text-slate-950">
              {tool.title}
            </h3>

            <p className="mt-2 flex-1 text-sm font-semibold leading-6 text-slate-600">
              {tool.description}
            </p>

            <Link
              href={tool.href}
              className="mt-4 inline-flex min-h-11 items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-black text-slate-800 transition hover:bg-slate-100"
            >
              <span>{tool.action}</span>
              <span aria-hidden="true">→</span>
            </Link>
          </article>
        ))}
      </div>
    </section>
  );
}