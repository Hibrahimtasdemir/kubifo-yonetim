"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { updateCalendarEventDraft } from "@/app/takvim/actions";
import TimeField24h from "@/components/ui/TimeField24h";

type ClassOption = {
  id: string;
  name: string;
  academicYear: string | null;
};

type InitialValues = {
  eventId: string;
  scope: "association" | "class";
  audience: "all" | "teachers" | "guardians";
  classIds: string[];
  category: string;
  location: string;
  startDate: string;
  endDate: string;
  startTime: string;
  endTime: string;
  isAllDay: boolean;
  titleTr: string;
  titleDe: string;
  descriptionTr: string;
  descriptionDe: string;
};

export default function CalendarEventEditForm({
  classes,
  canManageAll,
  initialValues,
}: {
  classes: ClassOption[];
  canManageAll: boolean;
  initialValues: InitialValues;
}) {
  const tAudit4 = useTranslations("FinalI18nAudit4");
  const locale =
    useLocale() === "de" ? "de" : "tr";
  const isGerman = locale === "de";

  const [scope, setScope] = useState<
    "association" | "class"
  >(initialValues.scope);

  const [isAllDay, setIsAllDay] =
    useState(initialValues.isAllDay);

  const [showTranslation, setShowTranslation] =
    useState(
      Boolean(
        isGerman
          ? initialValues.titleTr ||
              initialValues.descriptionTr
          : initialValues.titleDe ||
              initialValues.descriptionDe,
      ),
    );

  return (
    <form
      action={updateCalendarEventDraft}
      className="space-y-6"
    >
      <input
        type="hidden"
        name="eventId"
        value={initialValues.eventId}
      />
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
            <label
              className={`cursor-pointer rounded-2xl border p-4 ${
                scope === "association"
                  ? "border-violet-300 bg-violet-50"
                  : "border-slate-200"
              }`}
            >
              <input
                type="radio"
                name="scope"
                value="association"
                checked={scope === "association"}
                onChange={() =>
                  setScope("association")
                }
                className="mr-2"
              />
              <span className="font-black text-slate-900">
                {isGerman
                  ? "Vereinsweit"
                  : "Dernek geneli"}
              </span>
            </label>

            <label
              className={`cursor-pointer rounded-2xl border p-4 ${
                scope === "class"
                  ? "border-violet-300 bg-violet-50"
                  : "border-slate-200"
              }`}
            >
              <input
                type="radio"
                name="scope"
                value="class"
                checked={scope === "class"}
                onChange={() =>
                  setScope("class")
                }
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
            <input
              type="hidden"
              name="scope"
              value="class"
            />
            <div className="mt-4 rounded-2xl border border-sky-200 bg-sky-50 p-4">
              <p className="font-black text-sky-950">
                {isGerman
                  ? "Deine Klassen"
                  : "Kendi sınıfların"}
              </p>
              <p className="mt-1 text-sm font-semibold leading-6 text-sky-800">
                {isGerman
                  ? "Du kannst nur Termine deiner zugewiesenen Klassen bearbeiten."
                  : "Yalnızca sana atanmış sınıfların etkinliklerini düzenleyebilirsin."}
              </p>
            </div>
          </>
        )}

        {scope === "association" &&
        canManageAll ? (
          <label className="mt-4 grid gap-2">
            <span className="text-sm font-black text-slate-700">
              {isGerman
                ? "Zielgruppe"
                : "Hedef kitle"}
            </span>

            <div className="relative">
              <select
                name="audience"
                defaultValue={
                  initialValues.audience
                }
                className="min-h-11 w-full appearance-none rounded-xl border border-slate-300 bg-white px-3 pr-10 text-sm font-semibold"
              >
                <option value="all">
                  {isGerman
                    ? "Alle"
                    : "Herkes"}
                </option>
                <option value="teachers">
                  {isGerman
                    ? "Lehrkräfte"
                    : "Öğretmenler"}
                </option>
                <option value="guardians">
                  {isGerman
                    ? "Eltern"
                    : "Veliler"}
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
                  defaultChecked={initialValues.classIds.includes(
                    item.id,
                  )}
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
          {isGerman
            ? "Grunddaten"
            : "Temel bilgiler"}
        </h2>

        <div className="mt-5 grid gap-4 md:grid-cols-2">
          <label className="grid gap-2">
            <span className="text-sm font-black text-slate-700">
              {isGerman
                ? "Kategorie"
                : "Kategori"}
            </span>

            <div className="relative">
              <select
                name="category"
                defaultValue={
                  initialValues.category
                }
                className="min-h-11 w-full appearance-none rounded-xl border border-slate-300 bg-white px-3 pr-10 text-sm font-semibold"
              >
                <option value="general">
                  {isGerman
                    ? "Allgemein"
                    : "Genel"}
                </option>
                <option value="meeting">
                  {isGerman
                    ? "Besprechung"
                    : "Toplantı"}
                </option>
                <option value="trip">
                  {isGerman
                    ? "Ausflug"
                    : "Gezi"}
                </option>
                <option value="special_program">
                  {isGerman
                    ? "Sonderprogramm"
                    : "Özel program"}
                </option>
                <option value="assessment">
                  {isGerman
                    ? "Prüfung / Bewertung"
                    : "Sınav / Değerlendirme"}
                </option>
                <option value="class_activity">
                  {isGerman
                    ? "Klassenaktivität"
                    : "Sınıf etkinliği"}
                </option>
                <option value="deadline">
                  {isGerman
                    ? "Frist / Ziel"
                    : "Son tarih / Hedef"}
                </option>
                <option value="custom">
                  {isGerman
                    ? "Sonstiges"
                    : "Diğer"}
                </option>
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
              defaultValue={
                initialValues.location
              }
              className="min-h-11 rounded-xl border border-slate-300 px-3 text-sm font-semibold"
            />
          </label>

          <label className="grid gap-2">
            <span className="text-sm font-black text-slate-700">
              {isGerman
                ? "Startdatum"
                : "Başlangıç tarihi"}
            </span>
            <input
              required
              type="date"
              name="startDate"
              defaultValue={
                initialValues.startDate
              }
              className="min-h-11 rounded-xl border border-slate-300 px-3 text-sm font-semibold"
            />
          </label>

          <label className="grid gap-2">
            <span className="text-sm font-black text-slate-700">
              {isGerman
                ? "Enddatum"
                : "Bitiş tarihi"}
            </span>
            <input
              required
              type="date"
              name="endDate"
              defaultValue={
                initialValues.endDate
              }
              className="min-h-11 rounded-xl border border-slate-300 px-3 text-sm font-semibold"
            />
          </label>
        </div>

        <label className="mt-4 flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
          <input
            type="checkbox"
            name="isAllDay"
            checked={isAllDay}
            onChange={(event) =>
              setIsAllDay(
                event.target.checked,
              )
            }
          />
          <span className="text-sm font-black text-slate-800">
            {isGerman
              ? "Ganztägig"
              : "Tüm gün"}
          </span>
        </label>

        {!isAllDay && (
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <TimeField24h
              id="calendar-edit-start"
              name="startTime"
              label={
                isGerman
                  ? "Beginn"
                  : "Başlangıç saati"
              }
              defaultValue={
                initialValues.startTime
              }
              required
            />
            <TimeField24h
              id="calendar-edit-end"
              name="endTime"
              label={
                isGerman
                  ? "Ende"
                  : "Bitiş saati"
              }
              defaultValue={
                initialValues.endTime
              }
              required
            />
          </div>
        )}

        <div className="mt-5 rounded-2xl border border-slate-200 bg-slate-50 p-4">
          <input
            required={
              locale === "tr"
            }
            name="titleTr"
            maxLength={250}
            defaultValue={
              initialValues.titleTr
            }
            placeholder={tAudit4("calendarEdit.turkishTitle")}
            className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm font-semibold"
          />

          <textarea
            name="descriptionTr"
            maxLength={5000}
            rows={4}
            defaultValue={
              initialValues.descriptionTr
            }
            placeholder={tAudit4("calendarEdit.turkishDescription")}
            className="mt-3 w-full rounded-xl border border-slate-300 bg-white p-3 text-sm font-semibold"
          />

          <button
            type="button"
            onClick={() =>
              setShowTranslation(
                (value) => !value,
              )
            }
            className="mt-3 text-sm font-black text-violet-700 underline decoration-violet-300 underline-offset-4"
          >
            {showTranslation
              ? isGerman
                ? "Türkisch / Deutsch ausblenden"
                : "İkinci dili gizle"
              : isGerman
                ? "+ Türkische Fassung"
                : "+ Almanca sürüm"}
          </button>

          {showTranslation && (
            <div className="mt-4 space-y-3 rounded-xl border border-violet-200 bg-violet-50 p-4">
              <input
                required={
                  locale === "de"
                }
                name="titleDe"
                maxLength={250}
                defaultValue={
                  initialValues.titleDe
                }
                placeholder="Deutscher Titel"
                className="min-h-11 w-full rounded-xl border border-violet-200 bg-white px-3 text-sm font-semibold"
              />
              <textarea
                name="descriptionDe"
                maxLength={5000}
                rows={3}
                defaultValue={
                  initialValues.descriptionDe
                }
                placeholder="Deutsche Beschreibung"
                className="w-full rounded-xl border border-violet-200 bg-white p-3 text-sm font-semibold"
              />
            </div>
          )}
        </div>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-wrap gap-3">
          <button
            type="submit"
            className="inline-flex min-h-11 items-center justify-center rounded-xl bg-[#264253] px-5 text-sm font-black text-white transition hover:bg-[#1b3140]"
          >
            {isGerman
              ? "Änderungen speichern"
              : "Değişiklikleri Kaydet"}
          </button>
        </div>
      </section>
    </form>
  );
}