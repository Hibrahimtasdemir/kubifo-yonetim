"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { createCalendarEvent } from "@/app/takvim/actions";
import TimeField24h from "@/components/ui/TimeField24h";

type ClassOption = {
  id: string;
  name: string;
  academicYear: string | null;
};

type CalendarIconType =
  | "scope"
  | "association"
  | "class"
  | "event"
  | "translate"
  | "save";

const controlClass =
  "min-h-12 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-950 outline-none transition placeholder:text-slate-400 focus:border-[#264253] focus:ring-4 focus:ring-[#264253]/10";

function CalendarIcon({
  type,
  className = "h-5 w-5",
}: {
  type: CalendarIconType;
  className?: string;
}) {
  const common = {
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 2,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    className,
    "aria-hidden": true,
  };

  if (type === "association") {
    return (
      <svg {...common}>
        <path d="M3 21h18M5 21V8l7-5 7 5v13" />
        <path d="M9 12h2M13 12h2M9 16h2M13 16h2" />
      </svg>
    );
  }

  if (type === "class") {
    return (
      <svg {...common}>
        <rect x="3" y="5" width="18" height="14" rx="2" />
        <path d="M7 9h10M7 13h6" />
      </svg>
    );
  }

  if (type === "event") {
    return (
      <svg {...common}>
        <rect x="3" y="5" width="18" height="16" rx="2" />
        <path d="M8 3v4M16 3v4M3 10h18" />
        <path d="M8 14h3M13 14h3M8 17h3" />
      </svg>
    );
  }

  if (type === "translate") {
    return (
      <svg {...common}>
        <path d="M4 5h8M8 3v2M6 5c0 4 2 7 6 9" />
        <path d="M10 10c-1.5 2-3.5 3.5-6 4" />
        <path d="m14 19 4-9 4 9M15.5 16h5" />
      </svg>
    );
  }

  if (type === "save") {
    return (
      <svg {...common}>
        <path d="M5 4h12l2 2v14H5z" />
        <path d="M8 4v6h8V4M8 16h8" />
      </svg>
    );
  }

  return (
    <svg {...common}>
      <circle cx="12" cy="12" r="8" />
      <path d="M12 8v8M8 12h8" />
    </svg>
  );
}

function SectionHeading({
  eyebrow,
  title,
  description,
  icon,
  tone = "brand",
}: {
  eyebrow: string;
  title: string;
  description?: string;
  icon: CalendarIconType;
  tone?: "brand" | "sky" | "emerald";
}) {
  const toneClass =
    tone === "sky"
      ? "border-sky-200 bg-sky-50 text-sky-700"
      : tone === "emerald"
        ? "border-emerald-200 bg-emerald-50 text-emerald-700"
        : "border-[#264253]/20 bg-[#edf4f7] text-[#264253]";

  return (
    <div className="mb-5 flex items-start gap-3">
      <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-2xl border shadow-sm ${toneClass}`}>
        <CalendarIcon type={icon} />
      </span>
      <div className="min-w-0">
        <p className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-slate-500">
          {eyebrow}
        </p>
        <h2 className="mt-1 text-xl font-black tracking-[-0.02em] text-slate-950">
          {title}
        </h2>
        {description && (
          <p className="mt-1 text-sm font-semibold leading-6 text-slate-500">
            {description}
          </p>
        )}
      </div>
    </div>
  );
}

export default function CalendarEventForm({
  classes,
  canManageAll,
}: {
  classes: ClassOption[];
  canManageAll: boolean;
}) {
  const locale = useLocale() === "de" ? "de" : "tr";
  const tAudit = useTranslations("FinalI18nAudit");
  const tAudit7 = useTranslations("FinalI18nAudit7");
  const isGerman = locale === "de";
  const [scope, setScope] = useState<"association" | "class">(
    canManageAll ? "association" : "class",
  );
  const [isAllDay, setIsAllDay] = useState(false);
  const [showTranslation, setShowTranslation] = useState(false);

  const primaryTitleName = isGerman ? "titleDe" : "titleTr";
  const primaryDescriptionName = isGerman ? "descriptionDe" : "descriptionTr";

  return (
    <form action={createCalendarEvent} className="space-y-6">
      <input type="hidden" name="editorLocale" value={locale} />

      <section className="rounded-3xl border border-slate-300 bg-white p-5 shadow-sm sm:p-6">
        <SectionHeading
          eyebrow={isGerman ? "01 · BEREICH" : "01 · KAPSAM"}
          title={isGerman ? "Für wen ist der Termin?" : "Etkinlik kimi ilgilendiriyor?"}
          description={
            isGerman
              ? "Vereinsweit oder gezielt für eine oder mehrere Klassen planen."
              : "Etkinliği dernek geneli veya belirli sınıflar için planla."
          }
          icon="scope"
        />

        {canManageAll ? (
          <div className="grid gap-3 sm:grid-cols-2">
            <label
              className={`cursor-pointer rounded-2xl border p-4 transition ${
                scope === "association"
                  ? "border-[#264253]/35 bg-[#edf4f7] shadow-sm"
                  : "border-slate-300 bg-white hover:border-[#264253]/25 hover:bg-slate-50"
              }`}
            >
              <span className="flex items-start gap-3">
                <span
                  className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl border ${
                    scope === "association"
                      ? "border-[#264253]/20 bg-[#264253] text-white"
                      : "border-slate-300 bg-slate-50 text-slate-500"
                  }`}
                >
                  <CalendarIcon type="association" />
                </span>
                <span className="min-w-0 flex-1">
                  <input
                    type="radio"
                    name="scope"
                    value="association"
                    checked={scope === "association"}
                    onChange={() => setScope("association")}
                    className="sr-only"
                  />
                  <span className="block font-black text-slate-950">
                    {isGerman ? "Vereinsweit" : "Dernek geneli"}
                  </span>
                  <span className="mt-1 block text-xs font-semibold leading-5 text-slate-500">
                    {isGerman
                      ? "Termin für die ausgewählte Vereinszielgruppe."
                      : "Etkinliği seçilen dernek hedef kitlesine göster."}
                  </span>
                </span>
              </span>
            </label>

            <label
              className={`cursor-pointer rounded-2xl border p-4 transition ${
                scope === "class"
                  ? "border-[#264253]/35 bg-[#edf4f7] shadow-sm"
                  : "border-slate-300 bg-white hover:border-[#264253]/25 hover:bg-slate-50"
              }`}
            >
              <span className="flex items-start gap-3">
                <span
                  className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl border ${
                    scope === "class"
                      ? "border-[#264253]/20 bg-[#264253] text-white"
                      : "border-slate-300 bg-slate-50 text-slate-500"
                  }`}
                >
                  <CalendarIcon type="class" />
                </span>
                <span className="min-w-0 flex-1">
                  <input
                    type="radio"
                    name="scope"
                    value="class"
                    checked={scope === "class"}
                    onChange={() => setScope("class")}
                    className="sr-only"
                  />
                  <span className="block font-black text-slate-950">
                    {isGerman ? "Bestimmte Klassen" : "Belirli sınıflar"}
                  </span>
                  <span className="mt-1 block text-xs font-semibold leading-5 text-slate-500">
                    {isGerman
                      ? "Eine oder mehrere Klassen gezielt auswählen."
                      : "Bir veya birden fazla sınıfı hedefle."}
                  </span>
                </span>
              </span>
            </label>
          </div>
        ) : (
          <>
            <input type="hidden" name="scope" value="class" />
            <div className="rounded-2xl border border-sky-200 bg-sky-50 p-4 shadow-sm">
              <div className="flex items-start gap-3">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-sky-200 bg-white text-sky-700">
                  <CalendarIcon type="class" />
                </span>
                <div>
                  <p className="font-black text-sky-950">
                    {isGerman ? "Deine Klassen" : "Kendi sınıfların"}
                  </p>
                  <p className="mt-1 text-sm font-semibold leading-6 text-sky-800">
                    {isGerman
                      ? "Als Lehrkraft kannst du Termine nur für deine zugewiesenen Klassen erstellen."
                      : "Öğretmen olarak yalnız sana atanmış sınıflar için etkinlik oluşturabilirsin."}
                  </p>
                </div>
              </div>
            </div>
          </>
        )}

        {scope === "association" && canManageAll ? (
          <label className="mt-4 grid gap-2">
            <span className="text-sm font-black text-slate-700">
              {isGerman ? "Zielgruppe" : "Hedef kitle"}
            </span>
            <select name="audience" defaultValue="all" className={controlClass}>
              <option value="all">{isGerman ? "Alle" : "Herkes"}</option>
              <option value="teachers">{tAudit7("calendar.teachers")}</option>
              <option value="guardians">{isGerman ? "Eltern" : "Veliler"}</option>
            </select>
          </label>
        ) : (
          <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {classes.map((item) => (
              <label
                key={item.id}
                className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-300 bg-slate-50 p-3 transition hover:border-[#264253]/30 hover:bg-[#edf4f7]/60"
              >
                <input
                  type="checkbox"
                  name="classId"
                  value={item.id}
                  className="mt-1 h-4 w-4 accent-[#264253]"
                />
                <span>
                  <span className="block text-sm font-black text-slate-900">{item.name}</span>
                  {item.academicYear && (
                    <span className="text-xs font-semibold text-slate-500">
                      {item.academicYear}
                    </span>
                  )}
                </span>
              </label>
            ))}
          </div>
        )}
      </section>

      <section className="rounded-3xl border border-slate-300 bg-white p-5 shadow-sm sm:p-6">
        <SectionHeading
          eyebrow={isGerman ? "02 · TERMIN" : "02 · ETKİNLİK"}
          title={isGerman ? "Grunddaten" : "Temel bilgiler"}
          description={
            isGerman
              ? "Kategorie, Datum, Uhrzeit und Inhalt des Termins festlegen."
              : "Kategori, tarih, saat ve etkinlik içeriğini belirle."
          }
          icon="event"
          tone="sky"
        />

        <div className="grid gap-4 md:grid-cols-2">
          <label className="grid gap-2">
            <span className="text-sm font-black text-slate-700">
              {isGerman ? "Kategorie" : "Kategori"}
            </span>
            <select name="category" defaultValue="general" className={controlClass}>
              <option value="general">{isGerman ? "Allgemein" : "Genel"}</option>
              <option value="meeting">{tAudit("calendar.meeting")}</option>
              <option value="trip">{isGerman ? "Ausflug" : "Gezi"}</option>
              <option value="special_program">{tAudit("calendar.specialProgram")}</option>
              <option value="assessment">{tAudit("calendar.assessment")}</option>
              <option value="class_activity">{tAudit("calendar.classActivity")}</option>
              <option value="deadline">{isGerman ? "Frist / Ziel" : "Son tarih / Hedef"}</option>
              <option value="custom">{tAudit("calendar.custom")}</option>
            </select>
          </label>

          <label className="grid gap-2">
            <span className="text-sm font-black text-slate-700">
              {isGerman ? "Ort" : "Yer"}
            </span>
            <input
              name="location"
              maxLength={500}
              placeholder={isGerman ? "z. B. KUBIFO Saal" : "Örn. KUBIFO salonu"}
              className={controlClass}
            />
          </label>

          <label className="grid gap-2">
            <span className="text-sm font-black text-slate-700">
              {isGerman ? "Startdatum" : "Başlangıç tarihi"}
            </span>
            <input required type="date" name="startDate" className={controlClass} />
          </label>

          <label className="grid gap-2">
            <span className="text-sm font-black text-slate-700">
              {isGerman ? "Enddatum" : "Bitiş tarihi"}
            </span>
            <input required type="date" name="endDate" className={controlClass} />
          </label>
        </div>

        <label
          className={`mt-4 flex cursor-pointer items-center gap-3 rounded-xl border p-3 transition ${
            isAllDay
              ? "border-[#264253]/30 bg-[#edf4f7]"
              : "border-slate-300 bg-slate-50 hover:border-[#264253]/25"
          }`}
        >
          <input
            type="checkbox"
            name="isAllDay"
            checked={isAllDay}
            onChange={(event) => setIsAllDay(event.target.checked)}
            className="h-4 w-4 accent-[#264253]"
          />
          <span className="text-sm font-black text-slate-800">
            {isGerman ? "Ganztägig" : "Tüm gün"}
          </span>
        </label>

        {!isAllDay && (
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <TimeField24h
              id="calendar-start"
              name="startTime"
              label={isGerman ? "Beginn" : "Başlangıç saati"}
              required
            />
            <TimeField24h
              id="calendar-end"
              name="endTime"
              label={isGerman ? "Ende" : "Bitiş saati"}
              required
            />
          </div>
        )}

        <div className="mt-5 rounded-2xl border border-slate-300 bg-slate-50/80 p-4 sm:p-5">
          <input
            required
            name={primaryTitleName}
            maxLength={250}
            placeholder={isGerman ? "Titel des Termins" : "Etkinlik başlığı"}
            className={controlClass}
          />
          <textarea
            name={primaryDescriptionName}
            maxLength={5000}
            rows={4}
            placeholder={isGerman ? "Beschreibung" : "Açıklama"}
            className={`${controlClass} mt-3 min-h-28 py-3`}
          />

          <button
            type="button"
            onClick={() => setShowTranslation((value) => !value)}
            className="mt-3 inline-flex items-center gap-2 rounded-xl border border-[#264253]/20 bg-[#edf4f7] px-3 py-2 text-sm font-black text-[#264253] transition hover:border-[#264253]/35 hover:bg-[#dfecef]"
          >
            <CalendarIcon type="translate" className="h-4 w-4" />
            {showTranslation
              ? isGerman
                ? "Türkische Übersetzung ausblenden"
                : "Almanca çeviriyi gizle"
              : isGerman
                ? "Türkische Übersetzung"
                : "Almanca çeviri"}
          </button>

          {showTranslation && (
            <div className="mt-4 space-y-3 rounded-xl border border-[#264253]/20 bg-[#edf4f7]/70 p-4">
              <p className="flex items-center gap-2 text-[11px] font-black uppercase tracking-[0.1em] text-[#264253]">
                <CalendarIcon type="translate" className="h-4 w-4" />
                {isGerman ? "OPTIONAL · TÜRKÇE" : "İSTEĞE BAĞLI · DEUTSCH"}
              </p>
              <input
                name={isGerman ? "titleTr" : "titleDe"}
                maxLength={250}
                placeholder={isGerman ? "Türkçe başlık" : "Deutscher Titel"}
                className={controlClass}
              />
              <textarea
                name={isGerman ? "descriptionTr" : "descriptionDe"}
                maxLength={5000}
                rows={3}
                placeholder={isGerman ? "Türkçe açıklama" : "Deutsche Beschreibung"}
                className={`${controlClass} min-h-24 py-3`}
              />
            </div>
          )}
        </div>
      </section>

      <section className="rounded-3xl border border-slate-300 bg-white p-5 shadow-sm sm:p-6">
        <SectionHeading
          eyebrow={isGerman ? "03 · SPEICHERN" : "03 · KAYIT"}
          title={isGerman ? "Speichern als" : "Kayıt şekli"}
          description={
            isGerman
              ? "Als Entwurf weiter vorbereiten oder direkt veröffentlichen."
              : "Taslak olarak sakla veya etkinliği doğrudan yayınla."
          }
          icon="save"
          tone="emerald"
        />

        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <button
            type="submit"
            name="status"
            value="draft"
            className="inline-flex min-h-12 items-center justify-center rounded-xl border border-slate-300 bg-white px-5 text-sm font-black text-slate-700 transition hover:border-slate-400 hover:bg-slate-50"
          >
            {isGerman ? "Als Entwurf speichern" : "Taslak kaydet"}
          </button>
          <button
            type="submit"
            name="status"
            value="published"
            className="inline-flex min-h-12 items-center justify-center rounded-xl bg-gradient-to-r from-[#264253] to-[#31596f] px-5 text-sm font-black text-white shadow-sm transition hover:from-[#1d3542] hover:to-[#264253]"
          >
            {isGerman ? "Veröffentlichen" : "Yayınla"}
          </button>
        </div>
      </section>
    </form>
  );
}
