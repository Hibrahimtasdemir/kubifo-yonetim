"use client";

import { useState } from "react";
import Link from "next/link";
import type { ClassEducationHubSummary } from "@/lib/education/class-hub-summary";

type ToolTone = "brand" | "emerald" | "teal" | "blue" | "amber" | "slate";

type Tool = {
  id: "attendance" | "curriculum" | "quran" | "diary" | "resources" | "campaigns" | "calendar";
  href: string;
  title: string;
  description: string;
  action: string;
  tone: ToolTone;
  priority: "primary" | "secondary";
  badge: string;
  metaLines: string[];
};

type Props = {
  locale: "tr" | "de";
  className: string;
  classId: string;
  canTakeAttendance: boolean;
  canViewDiaries: boolean;
  canViewCurriculum: boolean;
  canAccessQuranTracking: boolean;
  canViewResources: boolean;
  canViewCampaigns: boolean;
  canViewCalendar: boolean;
  summary: ClassEducationHubSummary;
};

const toneMap: Record<
  ToolTone,
  {
    card: string;
    icon: string;
    badge: string;
    accent: string;
  }
> = {
  brand: {
    card: "border-[#264253]/30 bg-gradient-to-br from-[#edf4f7] via-white to-white",
    icon: "border-[#264253]/20 bg-[#264253] text-white",
    badge: "border-[#264253]/20 bg-white text-[#264253]",
    accent: "bg-[#264253]",
  },
  emerald: {
    card: "border-emerald-300 bg-gradient-to-br from-emerald-50 via-white to-white",
    icon: "border-emerald-200 bg-emerald-600 text-white",
    badge: "border-emerald-200 bg-white text-emerald-700",
    accent: "bg-emerald-500",
  },
  teal: {
    card: "border-teal-300 bg-gradient-to-br from-teal-50 via-white to-white",
    icon: "border-teal-200 bg-teal-600 text-white",
    badge: "border-teal-200 bg-white text-teal-700",
    accent: "bg-teal-500",
  },
  blue: {
    card: "border-blue-300 bg-gradient-to-br from-blue-50 via-white to-white",
    icon: "border-blue-200 bg-blue-600 text-white",
    badge: "border-blue-200 bg-white text-blue-700",
    accent: "bg-blue-500",
  },
  amber: {
    card: "border-amber-300 bg-gradient-to-br from-amber-50 via-white to-white",
    icon: "border-amber-200 bg-amber-500 text-white",
    badge: "border-amber-200 bg-white text-amber-800",
    accent: "bg-amber-400",
  },
  slate: {
    card: "border-slate-300 bg-gradient-to-br from-slate-50 via-white to-white",
    icon: "border-slate-300 bg-slate-700 text-white",
    badge: "border-slate-300 bg-white text-slate-700",
    accent: "bg-slate-400",
  },
};

function formatDate(value: string | null, locale: "tr" | "de") {
  if (!value) {
    return null;
  }

  return new Intl.DateTimeFormat(locale === "de" ? "de-DE" : "tr-TR", {
    day: "2-digit",
    month: "short",
    timeZone: "Europe/Berlin",
  }).format(new Date(`${value}T12:00:00`));
}

function preparationLabel(
  value: ClassEducationHubSummary["curriculum"]["preparationStatus"],
  locale: "tr" | "de",
) {
  if (!value) {
    return locale === "de" ? "Keine Vorbereitung" : "Hazırlık yok";
  }

  if (value === "ready") {
    return locale === "de" ? "Vorbereitung bereit" : "Hazırlık hazır";
  }

  if (value === "in_progress") {
    return locale === "de" ? "Vorbereitung läuft" : "Hazırlık sürüyor";
  }

  return locale === "de" ? "Noch nicht begonnen" : "Henüz başlanmadı";
}

function toolIcon(toolId: Tool["id"]) {
  const commonProps = {
    width: 22,
    height: 22,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 2,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
  };

  if (toolId === "attendance") {
    return (
      <svg {...commonProps}>
        <path d="M9 11l2 2 4-4" />
        <path d="M5 4h14v16H5z" />
        <path d="M9 4V2h6v2" />
      </svg>
    );
  }

  if (toolId === "curriculum") {
    return (
      <svg {...commonProps}>
        <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H11v16H6.5A2.5 2.5 0 0 0 4 21.5z" />
        <path d="M20 5.5A2.5 2.5 0 0 0 17.5 3H13v16h4.5a2.5 2.5 0 0 1 2.5 2.5z" />
      </svg>
    );
  }

  if (toolId === "quran") {
    return (
      <svg
        width="24"
        height="24"
        viewBox="0 0 24 24"
        fill="none"
        stroke="#ffffff"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M4.5 5.5A2.5 2.5 0 0 1 7 3h4v17H7a2.5 2.5 0 0 0-2.5 2V5.5Z" />
        <path d="M19.5 5.5A2.5 2.5 0 0 0 17 3h-4v17h4a2.5 2.5 0 0 1 2.5 2V5.5Z" />
        <path d="M7.5 8H9" />
        <path d="M15 8h1.5" />
        <path d="M7.5 11H9" />
        <path d="M15 11h1.5" />
      </svg>
    );
  }

  if (toolId === "diary") {
    return (
      <svg {...commonProps}>
        <rect x="4" y="3" width="16" height="18" rx="2" />
        <path d="M8 8h8M8 12h8M8 16h5" />
      </svg>
    );
  }

  if (toolId === "resources") {
    return (
      <svg {...commonProps}>
        <path d="M3 7h7l2 2h9v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
        <path d="M3 7V5a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2" />
      </svg>
    );
  }

  if (toolId === "campaigns") {
    return (
      <svg {...commonProps}>
        <path d="M4 13v-2l11-4v10z" />
        <path d="M15 10l4-2v8l-4-2" />
        <path d="M6 13l1 6h3l-1-6" />
      </svg>
    );
  }

  return (
    <svg {...commonProps}>
      <rect x="3" y="5" width="18" height="16" rx="2" />
      <path d="M16 3v4M8 3v4M3 10h18" />
      <path d="M8 14h3M13 14h3M8 17h3" />
    </svg>
  );
}

export default function TeacherClassEducationHub(props: Props) {
  const de = props.locale === "de";
  const [attentionOpen, setAttentionOpen] = useState(false);
  const tools: Tool[] = [];

  const nextLessonDate = formatDate(props.summary.nextLesson.date, props.locale);
  const currentWeek = props.summary.curriculum.currentWeekNumber;
  const completedWeeks = props.summary.curriculum.completedWeeks;
  const totalWeeks = props.summary.curriculum.totalWeeks;
  const curriculumProgress =
    totalWeeks > 0
      ? Math.min(100, Math.max(0, Math.round((completedWeeks / totalWeeks) * 100)))
      : 0;
  const preparation = preparationLabel(
    props.summary.curriculum.preparationStatus,
    props.locale,
  );
  const hasAttention = props.summary.attentionStudentCount > 0;

  if (props.canTakeAttendance) {
    tools.push({
      id: "attendance",
      href: `/siniflar/${props.classId}/yoklama`,
      title: de ? "Anwesenheit" : "Yoklama",
      description: de
        ? "Anwesenheit erfassen und bestehende Einträge aktualisieren."
        : "Sınıf yoklamasını al, kayıtları görüntüle ve gerektiğinde güncelle.",
      action: de ? "Anwesenheit öffnen" : "Yoklamayı Aç",
      tone: "brand",
      priority: "primary",
      badge: de ? "Priorität" : "Öncelikli",
      metaLines: [
        de ? "Klassenanwesenheit erfassen" : "Sınıf katılımını kaydet",
        de ? "Bestehende Einträge aktualisieren" : "Mevcut kayıtları güncelle",
      ],
    });
  }

  if (props.canViewCurriculum) {
    tools.push({
      id: "curriculum",
      href: `/siniflar/${props.classId}/mufredat`,
      title: de ? "Lehrplan & Unterrichtsvorbereitung" : "Müfredat & Ders Hazırlığı",
      description: de
        ? "Wochenplan, Themenfortschritt, Lehrernotizen und Vorbereitung gemeinsam verwalten."
        : "Haftalık planı, konu ilerlemesini, öğretmen notlarını ve ders hazırlığını birlikte yönet.",
      action: de ? "Lehrplan öffnen" : "Müfredatı Aç",
      tone: "emerald",
      priority: "primary",
      badge: currentWeek
        ? de
          ? `Woche ${currentWeek}`
          : `${currentWeek}. hafta`
        : de
          ? "Plan abgeschlossen"
          : "Plan tamamlandı",
      metaLines: [
        de
          ? `${completedWeeks}/${totalWeeks} Wochen abgeschlossen`
          : `${completedWeeks}/${totalWeeks} hafta tamamlandı`,
        preparation,
      ],
    });
  }

  if (props.canAccessQuranTracking) {
    tools.push({
      id: "quran",
      href: `/siniflar/${props.classId}/ezber-kuran`,
      title: de ? "Auswendiglernen & Koran" : "Ezber & Kur’an",
      description: de
        ? "Individuelle Lernziele und Koranfortschritt der Schüler verfolgen."
        : "Öğrencilerin bireysel ezber hedeflerini ve Kur’an gelişimini takip et.",
      action: de ? "Fortschritt öffnen" : "Takibi Aç",
      tone: "teal",
      priority: "primary",
      badge: de ? "Schülerfokus" : "Öğrenci takibi",
      metaLines: [
        de ? "Individuelle Auswendiglernziele" : "Bireysel ezber hedefleri",
        de ? "Koranfortschritt dokumentieren" : "Kur’an gelişimini kaydet",
      ],
    });
  }

  if (props.canViewDiaries) {
    tools.push({
      id: "diary",
      href: `/ogretmen/gunlukler?classId=${props.classId}`,
      title: de ? "Lerntagebücher" : "Öğrenme Günlükleri",
      description: de
        ? "Lerntagebücher der eigenen Klasse prüfen und bewerten."
        : "Kendi sınıfındaki öğrenme günlüklerini incele ve değerlendir.",
      action: de ? "Lerntagebücher öffnen" : "Günlükleri Aç",
      tone: "blue",
      priority: "primary",
      badge:
        props.summary.pendingDiaryReviewCount === null
          ? de
            ? "Status nicht verfügbar"
            : "Durum alınamadı"
          : props.summary.pendingDiaryReviewCount > 0
            ? de
              ? `${props.summary.pendingDiaryReviewCount} Bewertungen offen`
              : `${props.summary.pendingDiaryReviewCount} değerlendirme bekliyor`
            : de
              ? "Keine offenen Bewertungen"
              : "Bekleyen değerlendirme yok",
      metaLines: [
        de ? "Freigegebene Tagebücher prüfen" : "Onaylanan günlükleri incele",
        de ? "Rückmeldungen geben" : "Öğrenciye geri bildirim ver",
      ],
    });
  }

  if (props.canViewResources) {
    tools.push({
      id: "resources",
      href: "/kaynaklar",
      title: de ? "Materialbibliothek" : "Kaynak Kütüphanesi",
      description: de
        ? "Eigene und gemeinsame Unterrichtsmaterialien für die Vorbereitung verwenden."
        : "Ders hazırlığında kullanacağın kişisel ve ortak materyallere ulaş.",
      action: de ? "Materialien öffnen" : "Kaynakları Aç",
      tone: "blue",
      priority: "secondary",
      badge: de ? "Vorbereitung" : "Hazırlık aracı",
      metaLines: [
        de ? "Eigene Materialien" : "Kişisel materyaller",
        de ? "Gemeinsame Ressourcen" : "Ortak sınıf kaynakları",
      ],
    });
  }

  if (props.canViewCampaigns) {
    tools.push({
      id: "campaigns",
      href: "/kampanyalar",
      title: de ? "Kampagnen" : "Kampanyalar",
      description: de
        ? "Kampagnen der eigenen Klasse planen und den Fortschritt verfolgen."
        : "Sınıfına yönelik kampanyaları planla ve öğrenci ilerlemesini takip et.",
      action: de ? "Kampagnen öffnen" : "Kampanyaları Aç",
      tone: "amber",
      priority: "secondary",
      badge: de ? "Planung" : "Planlama",
      metaLines: [
        de ? "Klassenkampagnen planen" : "Sınıf kampanyalarını planla",
        de ? "Fortschritt verfolgen" : "Öğrenci ilerlemesini takip et",
      ],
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
      action: de ? "Kalender öffnen" : "Takvimi Aç",
      tone: "slate",
      priority: "secondary",
      badge: de ? "Zeitplan" : "Zaman çizelgesi",
      metaLines: [
        de ? "Unterrichtstage" : "Ders günleri",
        de ? "Termine und Aktivitäten" : "Etkinlik ve kampanyalar",
      ],
    });
  }

  if (tools.length === 0) {
    return null;
  }

  const primaryTools = tools.filter((tool) => tool.priority === "primary");
  const secondaryTools = tools.filter((tool) => tool.priority === "secondary");

  const renderToolCard = (tool: Tool) => {
    const tone = toneMap[tool.tone];
    const primary = tool.priority === "primary";
    const quranIconStyle =
      tool.id === "quran"
        ? {
            backgroundColor: "#0f766e",
            borderColor: "#0f766e",
            color: "#ffffff",
          }
        : undefined;

    return (
      <article
        key={tool.id}
        className={`group relative flex flex-col overflow-hidden rounded-2xl border shadow-sm transition duration-200 hover:-translate-y-0.5 hover:shadow-md motion-reduce:transform-none motion-reduce:transition-none ${tone.card} ${
          primary ? "min-h-[250px] p-5" : "min-h-[220px] p-4 sm:p-5"
        }`}
      >
        <span className={`absolute inset-x-0 top-0 h-1 ${tone.accent}`} />

        <div className="flex items-start justify-between gap-4">
          <span
            className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl border shadow-sm ${tone.icon}`}
            style={quranIconStyle}
          >
            {toolIcon(tool.id)}
          </span>

          <span
            className={`inline-flex min-h-7 items-center rounded-full border px-3 py-1 text-[11px] font-black ${tone.badge}`}
          >
            {tool.badge}
          </span>
        </div>

        <div className="mt-5">
          <h3 className={`${primary ? "text-lg" : "text-base"} font-black text-slate-950`}>
            {tool.title}
          </h3>
          <p className="mt-2 text-sm font-semibold leading-6 text-slate-600">
            {tool.description}
          </p>
        </div>

        <div className="mt-4 space-y-2">
          {tool.metaLines.map((line) => (
            <div key={line} className="flex items-center gap-2 text-xs font-bold text-slate-600">
              <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${tone.accent}`} />
              <span>{line}</span>
            </div>
          ))}
        </div>

        <Link
          href={tool.href}
          className={`mt-auto inline-flex min-h-11 items-center justify-between rounded-xl px-4 py-3 text-sm font-black shadow-sm transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#264253]/15 ${
            primary
              ? "bg-gradient-to-r from-[#264253] to-[#31596f] text-white shadow-[#264253]/15 hover:from-[#1d3542] hover:to-[#264253]"
              : "border border-slate-300 bg-white text-slate-800 hover:border-slate-400 hover:bg-slate-50"
          }`}
        >
          <span>{tool.action}</span>
          <span
            aria-hidden="true"
            className="transition-transform group-hover:translate-x-1 motion-reduce:transform-none"
          >
            →
          </span>
        </Link>
      </article>
    );
  };

  return (
    <section className="mb-8 overflow-hidden rounded-3xl border border-[#264253]/25 bg-white shadow-md shadow-slate-200/60">
      <div
        className="relative overflow-hidden px-5 py-6 text-white sm:px-6"
        style={{
          background:
            "linear-gradient(100deg, #1d3542 0%, #264253 46%, #31596f 100%)",
        }}
      >
        <div className="relative z-10">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-[11px] font-black uppercase tracking-[0.16em] text-white/85">
              {de ? "KLASSENMANAGEMENT" : "SINIF YÖNETİMİ"}
            </p>
            <span className="rounded-full border border-white/25 bg-white/15 px-2.5 py-1 text-[11px] font-black uppercase tracking-wide text-white">
              {de ? "Arbeitszentrum" : "Çalışma Merkezi"}
            </span>
          </div>

          <h2 className="mt-2 text-2xl font-black text-white sm:text-3xl">
            {de ? "Bildungszentrale" : "Eğitim Yönetim Merkezi"}
          </h2>

          <p className="mt-2 max-w-3xl text-sm font-semibold leading-6 text-white/90">
            {de
              ? `${props.className}: Unterricht, Lernfortschritt und Klassenplanung zentral steuern.`
              : `${props.className}: ders, gelişim ve sınıf planlamasını tek merkezden yönet.`}
          </p>
        </div>

        <div
          aria-hidden="true"
          className="absolute -right-16 -top-20 h-56 w-56 rounded-full border border-white/10 bg-white/5"
        />
        <div
          aria-hidden="true"
          className="absolute -bottom-28 right-20 h-52 w-52 rounded-full border border-white/10 bg-white/5"
        />
      </div>

      <div className="grid gap-4 border-b border-slate-300 bg-slate-50/80 p-4 sm:grid-cols-3 sm:p-5">
        <article className="relative overflow-hidden rounded-2xl border border-blue-300 bg-white p-4 shadow-sm">
          <span className="absolute inset-x-0 top-0 h-1 bg-blue-500" />
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[11px] font-black uppercase tracking-[0.12em] text-blue-600">
                {de ? "NÄCHSTER UNTERRICHT" : "SONRAKİ DERS"}
              </p>
              <p className="mt-3 text-2xl font-black text-slate-950">
                {nextLessonDate ?? (de ? "Nicht geplant" : "Planlanmadı")}
              </p>
            </div>
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-blue-50 text-blue-700">
              {toolIcon("calendar")}
            </span>
          </div>

          <p className="mt-2 text-sm font-bold leading-5 text-slate-500">
            {props.summary.nextLesson.weekNumber
              ? de
                ? `Woche ${props.summary.nextLesson.weekNumber}`
                : `${props.summary.nextLesson.weekNumber}. hafta`
              : de
                ? "Noch kein Termin im Lehrplan"
                : "Müfredatta ileri tarihli ders yok"}
          </p>

          {props.summary.nextLesson.theme && (
            <div className="mt-3 rounded-xl border border-blue-100 bg-blue-50/70 px-3 py-2">
              <p className="line-clamp-2 text-xs font-black uppercase tracking-wide text-blue-700">
                {props.summary.nextLesson.theme}
              </p>
            </div>
          )}
        </article>

        <article className="relative overflow-hidden rounded-2xl border border-emerald-300 bg-white p-4 shadow-sm">
          <span className="absolute inset-x-0 top-0 h-1 bg-emerald-500" />
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[11px] font-black uppercase tracking-[0.12em] text-emerald-600">
                {de ? "AKTUELLE WOCHE" : "GÜNCEL MÜFREDAT"}
              </p>
              <p className="mt-3 text-2xl font-black text-slate-950">
                {currentWeek
                  ? de
                    ? `Woche ${currentWeek}`
                    : `${currentWeek}. hafta`
                  : de
                    ? "Abgeschlossen"
                    : "Tamamlandı"}
              </p>
            </div>
            <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-black text-emerald-700">
              %{curriculumProgress}
            </span>
          </div>

          <p className="mt-2 text-sm font-bold text-slate-500">
            {completedWeeks}/{totalWeeks} {de ? "Wochen abgeschlossen" : "hafta tamamlandı"}
          </p>

          <div className="mt-3 h-2 overflow-hidden rounded-full bg-emerald-100">
            <div
              className="h-full rounded-full bg-emerald-500 transition-[width]"
              style={{ width: `${curriculumProgress}%` }}
            />
          </div>

          <p className="mt-3 text-xs font-black text-emerald-700">{preparation}</p>
        </article>

        <article
          className={`relative overflow-hidden rounded-2xl border bg-white p-4 shadow-sm ${
            hasAttention ? "border-amber-300" : "border-emerald-300"
          }`}
        >
          <span
            className={`absolute inset-x-0 top-0 h-1 ${hasAttention ? "bg-amber-400" : "bg-emerald-500"}`}
          />
          <button
            type="button"
            onClick={() => hasAttention && setAttentionOpen((value) => !value)}
            className="w-full rounded-xl text-left focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#264253]/15"
            aria-expanded={attentionOpen}
            aria-controls="teacher-attention-details"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p
                  className={`text-[11px] font-black uppercase tracking-[0.12em] ${
                    hasAttention ? "text-amber-700" : "text-emerald-700"
                  }`}
                >
                  {de ? "SCHÜLER IM BLICK" : "ÖĞRENCİ TAKİBİ"}
                </p>
                <p className="mt-3 text-2xl font-black text-slate-950">
                  {props.summary.attentionStudentCount}{" "}
                  <span className="text-sm font-black text-slate-500">
                    {de ? "Schüler" : "öğrenci"}
                  </span>
                </p>
              </div>

              <span
                className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl ${
                  hasAttention ? "bg-amber-50 text-amber-700" : "bg-emerald-50 text-emerald-700"
                }`}
              >
                {hasAttention ? (
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                    <path d="M12 9v4" />
                    <path d="M12 17h.01" />
                    <path d="M10.3 3.8 2.6 17.2A2 2 0 0 0 4.3 20h15.4a2 2 0 0 0 1.7-2.8L13.7 3.8a2 2 0 0 0-3.4 0z" />
                  </svg>
                ) : (
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                    <path d="m5 12 4 4L19 6" />
                  </svg>
                )}
              </span>
            </div>

            <p className="mt-2 text-xs font-semibold leading-5 text-slate-500">
              {hasAttention
                ? de
                  ? "Schüler mit Wiederholungsbedarf oder Abwesenheit/Verspätung in den letzten 30 Tagen"
                  : "Tekrar ihtiyacı veya son 30 günde devamsızlık/geç kalma kaydı bulunan öğrenciler"
                : de
                  ? "Kein Schüler mit Wiederholungsbedarf oder Abwesenheit/Verspätung in den letzten 30 Tagen"
                  : "Tekrar ihtiyacı veya son 30 günde devamsızlık/geç kalma kaydı olan öğrenci yok"}
            </p>

            {hasAttention && (
              <span className="mt-3 inline-flex items-center gap-2 text-xs font-black text-amber-700">
                {de ? "Details anzeigen" : "Takip detaylarını göster"}
                <span
                  aria-hidden="true"
                  className={`inline-block h-0 w-0 border-x-[5px] border-x-transparent border-t-[6px] border-t-current transition-transform ${
                    attentionOpen ? "rotate-180" : ""
                  }`}
                />
              </span>
            )}
          </button>

          {attentionOpen && props.summary.attentionStudents.length > 0 && (
            <div
              id="teacher-attention-details"
              className="mt-4 space-y-2 border-t border-amber-200 pt-4"
            >
              {props.summary.attentionStudents.map((student) => (
                <div
                  key={student.id}
                  className="rounded-xl border border-amber-200 bg-amber-50/70 p-3"
                >
                  <Link
                    href={`/ogrenciler/${student.id}/gelisim-pasaportu`}
                    className="font-black text-slate-900 transition hover:text-amber-800 hover:underline focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-200"
                  >
                    {student.firstName} {student.lastName}
                  </Link>

                  <div className="mt-2 flex flex-wrap gap-2">
                    {student.reasons.map((reason) => (
                      <span
                        key={reason}
                        className="rounded-full border border-amber-200 bg-white px-2.5 py-1 text-[11px] font-black text-amber-800"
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
        </article>
      </div>

      {props.canViewCurriculum && (
        <section
          aria-labelledby="weekly-assessment-title"
          data-testid="weekly-assessment-summary"
          className="mx-4 mt-5 rounded-2xl border border-teal-200 bg-gradient-to-br from-teal-50 to-white p-5 shadow-sm sm:mx-5"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h3
                id="weekly-assessment-title"
                className="text-lg font-black text-slate-950"
              >
                {de
                  ? "Wöchentlicher Lernfortschritt"
                  : "Haftalık Kazanım Takibi"}
              </h3>
              <p className="mt-1 text-sm font-medium text-slate-600">
                {de
                  ? "Fortschritt der erfassten Fachbewertungen"
                  : "Kaydedilen kazanım değerlendirmelerinin ilerlemesi"}
              </p>
            </div>

            {props.summary.weeklyAssessment.status === "ready" &&
              props.summary.weeklyAssessment.weekNumber !== null && (
                <span className="rounded-full border border-teal-200 bg-white px-3 py-1 text-xs font-black text-teal-800">
                  {de
                    ? `Woche ${props.summary.weeklyAssessment.weekNumber}`
                    : `${props.summary.weeklyAssessment.weekNumber}. hafta`}
                </span>
              )}
          </div>

          {props.summary.weeklyAssessment.status === "ready" ? (
            <div className="mt-5 space-y-4">
              <div className="flex flex-wrap items-baseline gap-3">
                <strong className="text-3xl font-black text-teal-800">
                  %{props.summary.weeklyAssessment.completionPercentage}
                </strong>
                <span className="text-sm font-bold text-slate-700">
                  {props.summary.weeklyAssessment.assessedCount}/
                  {props.summary.weeklyAssessment.totalCount}{" "}
                  {de
                    ? "Bewertungen erfasst"
                    : "değerlendirme kaydedildi"}
                </span>
              </div>

              <div
                role="progressbar"
                aria-label={
                  de
                    ? "Erfassungsfortschritt der Bewertungen"
                    : "Değerlendirme kayıt ilerlemesi"
                }
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={
                  props.summary.weeklyAssessment.completionPercentage
                }
                className="h-3 overflow-hidden rounded-full bg-teal-100"
              >
                <div
                  className="h-full rounded-full bg-teal-600"
                  style={{
                    width: `${props.summary.weeklyAssessment.completionPercentage}%`,
                  }}
                />
              </div>

              <p className="text-sm font-semibold text-slate-600">
                {props.summary.weeklyAssessment.studentCount}{" "}
                {de ? "aktive Schüler" : "aktif öğrenci"}
                {" · "}
                {de ? "4 Fachbereiche" : "4 kazanım alanı"}
              </p>

              {props.summary.weeklyAssessment.weekId && (
                <Link
                  href={`/siniflar/${props.classId}/mufredat/${props.summary.weeklyAssessment.weekId}/degerlendirmeler`}
                  className="inline-flex min-h-11 items-center rounded-xl bg-[#264253] px-4 py-3 text-sm font-black text-white transition hover:bg-[#31596f] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-teal-300"
                >
                  {de
                    ? "Wochenbewertungen öffnen"
                    : "Haftalık Değerlendirmeleri Aç"}
                </Link>
              )}
            </div>
          ) : (
            <div className="mt-4 rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-sm font-semibold text-slate-700">
                {props.summary.weeklyAssessment.status === "no_week"
                  ? de
                    ? "Keine aktuelle Lehrplanwoche für Bewertungen vorhanden."
                    : "Değerlendirilecek güncel müfredat haftası bulunmuyor."
                  : de
                    ? "Bewertungsdaten sind derzeit nicht verfügbar."
                    : "Değerlendirme verileri şu anda alınamıyor."}
              </p>
            </div>
          )}
        </section>
      )}

      {primaryTools.length > 0 && (
        <div className="p-4 pb-2 sm:p-5 sm:pb-2">
          <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-[11px] font-black uppercase tracking-[0.14em] text-[#264253]">
                {de ? "HEUTE ARBEITEN" : "ÖNCELİKLİ İŞLEMLER"}
              </p>
              <h3 className="mt-1 text-lg font-black text-slate-950">
                {de ? "Direkte Klassenarbeit" : "Sınıfla doğrudan çalış"}
              </h3>
            </div>
            <p className="text-xs font-bold text-slate-500">
              {de ? "Die wichtigsten Lehreraktionen" : "Öğretmenin en sık kullandığı işlemler"}
            </p>
          </div>

          <div className="grid items-stretch gap-4 md:grid-cols-2 xl:grid-cols-3">
            {primaryTools.map(renderToolCard)}
          </div>
        </div>
      )}

      {secondaryTools.length > 0 && (
        <div className="p-4 pt-3 sm:p-5 sm:pt-3">
          <div className="mb-4">
            <p className="text-[11px] font-black uppercase tracking-[0.14em] text-slate-500">
              {de ? "WERKZEUGE & PLANUNG" : "ARAÇLAR & PLANLAMA"}
            </p>
            <h3 className="mt-1 text-base font-black text-slate-900">
              {de ? "Unterricht unterstützen" : "Dersi destekleyen araçlar"}
            </h3>
          </div>

          <div className="grid items-stretch gap-4 md:grid-cols-2 xl:grid-cols-3">
            {secondaryTools.map(renderToolCard)}
          </div>
        </div>
      )}
    </section>
  );
}
