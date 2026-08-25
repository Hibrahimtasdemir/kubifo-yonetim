"use client";

import { useState } from "react";
import { useLocale } from "next-intl";
import { createCalendarEvent } from "@/app/takvim/actions";
import TimeField24h from "@/components/ui/TimeField24h";

type ClassOption = {
  id: string;
  name: string;
  academicYear: string | null;
};

export default function CalendarEventForm({
  classes,
  canManageAll,
}: {
  classes: ClassOption[];
  canManageAll: boolean;
}) {
  const locale = useLocale() === "de" ? "de" : "tr";
  const isGerman = locale === "de";
  const [scope, setScope] = useState<"association" | "class">(
    canManageAll ? "association" : "class",
  );
  const [isAllDay, setIsAllDay] = useState(false);
  const [showTranslation, setShowTranslation] = useState(false);

  const primaryTitleName =
    isGerman ? "titleDe" : "titleTr";
  const primaryDescriptionName =
    isGerman ? "descriptionDe" : "descriptionTr";

  return (
    <form action={createCalendarEvent} className="space-y-6">
      <input
        type="hidden"
        name="editorLocale"
        value={locale}
      />

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <p className="text-xs font-black uppercase tracking-[0.18em] text-violet-600">
          {isGerman ? "BEREICH" : "KAPSAM"}
        </p>
        <h2 className="mt-1 text-lg font-black text-slate-950">
          {isGerman
            ? "Für wen ist der Termin?"
            : "Etkinlik kimi ilgilendiriyor?"}
        </h2>

        {canManageAll ? (
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <label className={`cursor-pointer rounded-2xl border p-4 ${scope === "association" ? "border-violet-300 bg-violet-50" : "border-slate-200"}`}>
              <input
                type="radio"
                name="scope"
                value="association"
                checked={scope === "association"}
                onChange={() => setScope("association")}
                className="mr-2"
              />
              <span className="font-black text-slate-900">
                {isGerman
                  ? "Vereinsweit"
                  : "Dernek geneli"}
              </span>
            </label>

            <label className={`cursor-pointer rounded-2xl border p-4 ${scope === "class" ? "border-violet-300 bg-violet-50" : "border-slate-200"}`}>
              <input
                type="radio"
                name="scope"
                value="class"
                checked={scope === "class"}
                onChange={() => setScope("class")}
                className="mr-2"
              />
              <span className="font-black text-slate-900">
                {isGerman
                  ? "Bestimmte Klassen"
                  : "Belirli sınıflar"}
              </span>
            </label>
          </div>
        ) : (
          <>
            <input type="hidden" name="scope" value="class" />
            <div className="mt-4 rounded-2xl border border-sky-200 bg-sky-50 p-4">
              <p className="font-black text-sky-950">
                {isGerman
                  ? "Deine Klassen"
                  : "Kendi sınıfların"}
              </p>
              <p className="mt-1 text-sm font-semibold leading-6 text-sky-800">
                {isGerman
                  ? "Als Lehrkraft kannst du Termine nur für deine zugewiesenen Klassen erstellen."
                  : "Öğretmen olarak yalnız sana atanmış sınıflar için etkinlik oluşturabilirsin."}
              </p>
            </div>
          </>
        )}

        {scope === "association" && canManageAll ? (
          <label className="mt-4 grid gap-2">
            <span className="text-sm font-black text-slate-700">
              {isGerman ? "Zielgruppe" : "Hedef kitle"}
            </span>
            <div className="relative">
              <select
                name="audience"
                defaultValue="all"
                className="min-h-11 w-full appearance-none rounded-xl border border-slate-300 bg-white px-3 pr-10 text-sm font-semibold"
              >
                <option value="all">
                  {isGerman ? "Alle" : "Herkes"}
                </option>
                <option value="teachers">
                  {isGerman ? "Lehrkräfte" : "Öğretmenler"}
                </option>
                <option value="guardians">
                  {isGerman ? "Eltern" : "Veliler"}
                </option>
              </select>
              <span
                aria-hidden="true"
                className="pointer-events-none absolute right-3 top-1/2 inline-block h-0 w-0 -translate-y-1/2 border-x-[6px] border-x-transparent border-t-[7px] border-t-slate-950"
              />
            </div>
          </label>
        ) : (
          <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {classes.map((item) => (
              <label
                key={item.id}
                className="flex items-start gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3"
              >
                <input
                  type="checkbox"
                  name="classId"
                  value={item.id}
                  className="mt-1"
                />
                <span>
                  <span className="block text-sm font-black text-slate-900">
                    {item.name}
                  </span>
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

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <p className="text-xs font-black uppercase tracking-[0.18em] text-sky-600">
          {isGerman ? "TERMIN" : "ETKİNLİK"}
        </p>
        <h2 className="mt-1 text-lg font-black text-slate-950">
          {isGerman ? "Grunddaten" : "Temel bilgiler"}
        </h2>

        <div className="mt-5 grid gap-4 md:grid-cols-2">
          <label className="grid gap-2">
            <span className="text-sm font-black text-slate-700">
              {isGerman ? "Kategorie" : "Kategori"}
            </span>
            <div className="relative">
              <select
                name="category"
                defaultValue="general"
                className="min-h-11 w-full appearance-none rounded-xl border border-slate-300 bg-white px-3 pr-10 text-sm font-semibold"
              >
                <option value="general">{isGerman ? "Allgemein" : "Genel"}</option>
                <option value="meeting">{isGerman ? "Besprechung" : "Toplantı"}</option>
                <option value="trip">{isGerman ? "Ausflug" : "Gezi"}</option>
                <option value="special_program">{isGerman ? "Sonderprogramm" : "Özel program"}</option>
                <option value="assessment">{isGerman ? "Prüfung / Bewertung" : "Sınav / Değerlendirme"}</option>
                <option value="class_activity">{isGerman ? "Klassenaktivität" : "Sınıf etkinliği"}</option>
                <option value="deadline">{isGerman ? "Frist / Ziel" : "Son tarih / Hedef"}</option>
                <option value="custom">{isGerman ? "Sonstiges" : "Diğer"}</option>
              </select>
              <span
                aria-hidden="true"
                className="pointer-events-none absolute right-3 top-1/2 inline-block h-0 w-0 -translate-y-1/2 border-x-[6px] border-x-transparent border-t-[7px] border-t-slate-950"
              />
            </div>
          </label>

          <label className="grid gap-2">
            <span className="text-sm font-black text-slate-700">
              {isGerman ? "Ort" : "Yer"}
            </span>
            <input
              name="location"
              maxLength={500}
              placeholder={isGerman ? "z. B. KUBIFO Saal" : "Örn. KUBIFO salonu"}
              className="min-h-11 rounded-xl border border-slate-300 px-3 text-sm font-semibold"
            />
          </label>

          <label className="grid gap-2">
            <span className="text-sm font-black text-slate-700">
              {isGerman ? "Startdatum" : "Başlangıç tarihi"}
            </span>
            <input
              required
              type="date"
              name="startDate"
              className="min-h-11 rounded-xl border border-slate-300 px-3 text-sm font-semibold"
            />
          </label>

          <label className="grid gap-2">
            <span className="text-sm font-black text-slate-700">
              {isGerman ? "Enddatum" : "Bitiş tarihi"}
            </span>
            <input
              required
              type="date"
              name="endDate"
              className="min-h-11 rounded-xl border border-slate-300 px-3 text-sm font-semibold"
            />
          </label>
        </div>

        <label className="mt-4 flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
          <input
            type="checkbox"
            name="isAllDay"
            checked={isAllDay}
            onChange={(event) => setIsAllDay(event.target.checked)}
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

        <div className="mt-5 rounded-2xl border border-slate-200 bg-slate-50 p-4">
          <input
            required
            name={primaryTitleName}
            maxLength={250}
            placeholder={isGerman ? "Titel des Termins" : "Etkinlik başlığı"}
            className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm font-semibold"
          />
          <textarea
            name={primaryDescriptionName}
            maxLength={5000}
            rows={4}
            placeholder={isGerman ? "Beschreibung" : "Açıklama"}
            className="mt-3 w-full rounded-xl border border-slate-300 bg-white p-3 text-sm font-semibold"
          />

          <button
            type="button"
            onClick={() => setShowTranslation((value) => !value)}
            className="mt-3 text-sm font-black text-violet-700 underline decoration-violet-300 underline-offset-4"
          >
            {showTranslation
              ? isGerman
                ? "Türkische Übersetzung ausblenden"
                : "Almanca çeviriyi gizle"
              : isGerman
                ? "+ Türkische Übersetzung"
                : "+ Almanca çeviri"}
          </button>

          {showTranslation && (
            <div className="mt-4 space-y-3 rounded-xl border border-violet-200 bg-violet-50 p-4">
              <input
                name={isGerman ? "titleTr" : "titleDe"}
                maxLength={250}
                placeholder={isGerman ? "Türkçe başlık" : "Deutscher Titel"}
                className="min-h-11 w-full rounded-xl border border-violet-200 bg-white px-3 text-sm font-semibold"
              />
              <textarea
                name={isGerman ? "descriptionTr" : "descriptionDe"}
                maxLength={5000}
                rows={3}
                placeholder={isGerman ? "Türkçe açıklama" : "Deutsche Beschreibung"}
                className="w-full rounded-xl border border-violet-200 bg-white p-3 text-sm font-semibold"
              />
            </div>
          )}
        </div>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <p className="text-sm font-black text-slate-900">
          {isGerman ? "Speichern als" : "Kayıt şekli"}
        </p>
        <div className="mt-3 flex flex-wrap gap-3">
          <button
            type="submit"
            name="status"
            value="draft"
            className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-300 bg-white px-5 text-sm font-black text-slate-700 transition hover:bg-slate-50"
          >
            {isGerman ? "Als Entwurf speichern" : "Taslak kaydet"}
          </button>
          <button
            type="submit"
            name="status"
            value="published"
            className="inline-flex min-h-11 items-center justify-center rounded-xl bg-[#264253] px-5 text-sm font-black text-white transition hover:bg-[#1b3140]"
          >
            {isGerman ? "Veröffentlichen" : "Yayınla"}
          </button>
        </div>
      </section>
    </form>
  );
}