"use client";

import { useMemo, useState } from "react";
import { useLocale } from "next-intl";
import { createCampaign } from "@/app/kampanyalar/actions";
import { updateDraftCampaign } from "@/app/kampanyalar/[id]/edit/actions";

type ClassOption = {
  id: string;
  name: string;
  academic_year: string | null;
};

export type CampaignEditorInitialData = {
  id: string;
  category:
    | "reading"
    | "spiritual"
    | "social_responsibility"
    | "family"
    | "values"
    | "custom";
  startsOn: string;
  endsOn: string;
  titleTr: string;
  titleDe: string;
  descriptionTr: string;
  descriptionDe: string;
  targetMode: "all_students" | "classes";
  selectedClassIds: string[];
  tasks: Array<{
    id: string;
    taskType: "check" | "counter";
    targetValue: number | null;
    unitTr: string;
    unitDe: string;
    titleTr: string;
    titleDe: string;
    descriptionTr: string;
    descriptionDe: string;
  }>;
};

type TaskDraft = {
  id: string;
  taskType: "check" | "counter";
  titleTr: string;
  titleDe: string;
  descriptionTr: string;
  descriptionDe: string;
  targetValue: string;
  unitTr: string;
  unitDe: string;
};

type EditorIconType =
  | "info"
  | "target"
  | "tasks"
  | "translate"
  | "people"
  | "classes"
  | "check"
  | "counter";

const controlClass =
  "min-h-12 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-950 outline-none transition placeholder:text-slate-400 focus:border-[#264253] focus:ring-4 focus:ring-[#264253]/10";

function EditorIcon({ type, className = "h-5 w-5" }: { type: EditorIconType; className?: string }) {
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

  if (type === "info") {
    return (
      <svg {...common}>
        <rect x="3" y="4" width="18" height="16" rx="2" />
        <path d="M8 9h8M8 13h5" />
      </svg>
    );
  }

  if (type === "target") {
    return (
      <svg {...common}>
        <circle cx="12" cy="12" r="8" />
        <circle cx="12" cy="12" r="3" />
        <path d="m15 9 5-5M16 4h4v4" />
      </svg>
    );
  }

  if (type === "tasks") {
    return (
      <svg {...common}>
        <path d="m5 7 2 2 3-4" />
        <path d="M12 7h7" />
        <path d="m5 14 2 2 3-4" />
        <path d="M12 14h7" />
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

  if (type === "people") {
    return (
      <svg {...common}>
        <circle cx="9" cy="8" r="3" />
        <path d="M3 19c0-3 2.5-5 6-5s6 2 6 5" />
        <path d="M16 6a3 3 0 0 1 0 6M18 14c2 .6 3 2.2 3 4" />
      </svg>
    );
  }

  if (type === "classes") {
    return (
      <svg {...common}>
        <path d="M4 5h16v14H4z" />
        <path d="M8 9h8M8 13h5" />
      </svg>
    );
  }

  if (type === "counter") {
    return (
      <svg {...common}>
        <path d="M5 5h14v14H5z" />
        <path d="M8 9h8M8 13h3M14 13h2" />
      </svg>
    );
  }

  return (
    <svg {...common}>
      <circle cx="12" cy="12" r="9" />
      <path d="m8 12 2.5 2.5L16 9" />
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
  icon: EditorIconType;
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
        <EditorIcon type={icon} />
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

function emptyTask(): TaskDraft {
  return {
    id: crypto.randomUUID(),
    taskType: "check",
    titleTr: "",
    titleDe: "",
    descriptionTr: "",
    descriptionDe: "",
    targetValue: "",
    unitTr: "",
    unitDe: "",
  };
}

export default function CampaignEditorForm({
  classes,
  mode = "create",
  initialData = null,
  allowAllStudents = true,
}: {
  classes: ClassOption[];
  mode?: "create" | "edit";
  initialData?: CampaignEditorInitialData | null;
  allowAllStudents?: boolean;
}) {
  const locale = useLocale();
  const editorLocale = locale === "de" ? "de" : "tr";
  const isGerman = editorLocale === "de";

  const [targetMode, setTargetMode] = useState<"all_students" | "classes">(
    initialData?.targetMode ?? (allowAllStudents ? "all_students" : "classes"),
  );

  const [showTranslation, setShowTranslation] = useState(
    Boolean(isGerman ? initialData?.titleTr : initialData?.titleDe),
  );

  const [tasks, setTasks] = useState<TaskDraft[]>(
    initialData?.tasks.length
      ? initialData.tasks.map((task) => ({
          id: task.id,
          taskType: task.taskType,
          titleTr: task.titleTr,
          titleDe: task.titleDe,
          descriptionTr: task.descriptionTr,
          descriptionDe: task.descriptionDe,
          targetValue: task.targetValue === null ? "" : String(task.targetValue),
          unitTr: task.unitTr,
          unitDe: task.unitDe,
        }))
      : [emptyTask()],
  );

  const tasksJson = useMemo(
    () =>
      JSON.stringify(
        tasks.map((task) => ({
          taskType: task.taskType,
          titleTr: task.titleTr,
          titleDe: task.titleDe,
          descriptionTr: task.descriptionTr,
          descriptionDe: task.descriptionDe,
          targetValue: task.taskType === "counter" ? Number(task.targetValue) : null,
          unitTr: task.unitTr,
          unitDe: task.unitDe,
        })),
      ),
    [tasks],
  );

  function updateTask(id: string, patch: Partial<TaskDraft>) {
    setTasks((current) =>
      current.map((task) => (task.id === id ? { ...task, ...patch } : task)),
    );
  }

  function removeTask(id: string) {
    setTasks((current) =>
      current.length === 1 ? current : current.filter((task) => task.id !== id),
    );
  }

  const primaryTitleName = isGerman ? "titleDe" : "titleTr";
  const primaryDescriptionName = isGerman ? "descriptionDe" : "descriptionTr";

  return (
    <form
      action={mode === "edit" ? updateDraftCampaign : createCampaign}
      className="space-y-6"
    >
      {mode === "edit" && initialData && (
        <input type="hidden" name="campaignId" value={initialData.id} />
      )}
      <input type="hidden" name="editorLocale" value={editorLocale} />
      <input type="hidden" name="tasksJson" value={tasksJson} />

      <section className="rounded-3xl border border-slate-300 bg-white p-5 shadow-sm sm:p-6">
        <SectionHeading
          eyebrow={isGerman ? "01 · GRUNDANGABEN" : "01 · TEMEL BİLGİLER"}
          title={isGerman ? "Kampagneninformationen" : "Kampanya bilgileri"}
          description={
            isGerman
              ? "Kategorie, Zeitraum und Kampagneninhalt festlegen."
              : "Kategori, tarih aralığı ve kampanya içeriğini belirle."
          }
          icon="info"
        />

        <div className="grid gap-4 md:grid-cols-3">
          <label className="grid gap-2">
            <span className="text-sm font-black text-slate-700">
              {isGerman ? "Kategorie" : "Kategori"}
            </span>
            <select
              name="category"
              defaultValue={initialData?.category ?? "reading"}
              className={controlClass}
            >
              <option value="reading">{isGerman ? "Lesen / Bücher" : "Kitap / Okuma"}</option>
              <option value="spiritual">{isGerman ? "Koran / Gebet / Dhikr" : "Kur'an / İbadet / Zikir"}</option>
              <option value="social_responsibility">{isGerman ? "Soziales Engagement" : "Sosyal Sorumluluk"}</option>
              <option value="family">{isGerman ? "Familienbeteiligung" : "Aile Katılımı"}</option>
              <option value="values">{isGerman ? "Werte / Charakter" : "Ahlak / Değerler"}</option>
              <option value="custom">{isGerman ? "Sonstiges" : "Diğer"}</option>
            </select>
          </label>

          <label className="grid gap-2">
            <span className="text-sm font-black text-slate-700">
              {isGerman ? "Start" : "Başlangıç"}
            </span>
            <input
              required
              type="date"
              name="startsOn"
              defaultValue={initialData?.startsOn ?? ""}
              className={controlClass}
            />
          </label>

          <label className="grid gap-2">
            <span className="text-sm font-black text-slate-700">
              {isGerman ? "Ende" : "Bitiş"}
            </span>
            <input
              required
              type="date"
              name="endsOn"
              defaultValue={initialData?.endsOn ?? ""}
              className={controlClass}
            />
          </label>
        </div>

        <div className="mt-5 rounded-2xl border border-slate-300 bg-slate-50/80 p-4 sm:p-5">
          <p className="text-sm font-black text-slate-950">
            {isGerman ? "Inhalt" : "İçerik"}
          </p>

          <div className="mt-4 space-y-4">
            <input
              required
              name={primaryTitleName}
              maxLength={250}
              defaultValue={isGerman ? initialData?.titleDe ?? "" : initialData?.titleTr ?? ""}
              placeholder={isGerman ? "z. B. Ramadan-Gute-Taten-Aktion" : "Örn. Ramazan İyilik Kampanyası"}
              className={controlClass}
            />

            <textarea
              name={primaryDescriptionName}
              maxLength={5000}
              rows={4}
              defaultValue={isGerman ? initialData?.descriptionDe ?? "" : initialData?.descriptionTr ?? ""}
              placeholder={isGerman ? "Ziel und kurze Beschreibung" : "Kampanyanın amacı ve kısa açıklaması"}
              className={`${controlClass} min-h-28 py-3`}
            />
          </div>

          <button
            type="button"
            onClick={() => setShowTranslation((value) => !value)}
            className="mt-4 inline-flex items-center gap-2 rounded-xl border border-[#264253]/20 bg-[#edf4f7] px-3 py-2 text-sm font-black text-[#264253] transition hover:border-[#264253]/35 hover:bg-[#dfecef]"
          >
            <EditorIcon type="translate" className="h-4 w-4" />
            {showTranslation
              ? isGerman
                ? "Türkische Übersetzung ausblenden"
                : "Almanca çeviriyi gizle"
              : isGerman
                ? "Türkische Übersetzung hinzufügen"
                : "Almanca çeviri ekle"}
          </button>

          {showTranslation && (
            <div className="mt-4 space-y-4 rounded-2xl border border-[#264253]/20 bg-[#edf4f7]/70 p-4">
              <p className="text-[11px] font-black uppercase tracking-[0.12em] text-[#264253]">
                {isGerman ? "OPTIONAL · TÜRKÇE" : "İSTEĞE BAĞLI · DEUTSCH"}
              </p>

              <input
                name={isGerman ? "titleTr" : "titleDe"}
                maxLength={250}
                defaultValue={isGerman ? initialData?.titleTr ?? "" : initialData?.titleDe ?? ""}
                placeholder={isGerman ? "Türkçe başlık" : "Deutscher Titel"}
                className={controlClass}
              />

              <textarea
                name={isGerman ? "descriptionTr" : "descriptionDe"}
                maxLength={5000}
                rows={3}
                defaultValue={isGerman ? initialData?.descriptionTr ?? "" : initialData?.descriptionDe ?? ""}
                placeholder={isGerman ? "Türkçe kısa açıklama" : "Kurze Beschreibung auf Deutsch"}
                className={`${controlClass} min-h-24 py-3`}
              />
            </div>
          )}
        </div>
      </section>

      <section className="rounded-3xl border border-slate-300 bg-white p-5 shadow-sm sm:p-6">
        <SectionHeading
          eyebrow={isGerman ? "02 · ZIELGRUPPE" : "02 · HEDEF KİTLE"}
          title={isGerman ? "Wer nimmt teil?" : "Kimler katılacak?"}
          description={
            isGerman
              ? "Gesamte Schülerschaft oder konkrete Klassen auswählen."
              : "Tüm öğrencileri veya belirli sınıfları hedefle."
          }
          icon="target"
          tone="sky"
        />

        <div className="grid gap-3 sm:grid-cols-2">
          {allowAllStudents && (
            <label
              className={`group cursor-pointer rounded-2xl border p-4 transition ${
                targetMode === "all_students"
                  ? "border-[#264253]/35 bg-[#edf4f7] shadow-sm"
                  : "border-slate-300 bg-white hover:border-[#264253]/25 hover:bg-slate-50"
              }`}
            >
              <span className="flex items-start gap-3">
                <span
                  className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl border ${
                    targetMode === "all_students"
                      ? "border-[#264253]/20 bg-[#264253] text-white"
                      : "border-slate-300 bg-slate-50 text-slate-500"
                  }`}
                >
                  <EditorIcon type="people" />
                </span>
                <span className="min-w-0 flex-1">
                  <input
                    type="radio"
                    name="targetMode"
                    value="all_students"
                    checked={targetMode === "all_students"}
                    onChange={() => setTargetMode("all_students")}
                    className="sr-only"
                  />
                  <span className="block font-black text-slate-950">
                    {isGerman ? "Alle Schüler" : "Tüm öğrenciler"}
                  </span>
                  <span className="mt-1 block text-xs font-semibold leading-5 text-slate-500">
                    {isGerman ? "Kampagne für alle aktiven Schüler." : "Kampanyayı tüm aktif öğrencilere aç."}
                  </span>
                </span>
              </span>
            </label>
          )}

          <label
            className={`group cursor-pointer rounded-2xl border p-4 transition ${
              targetMode === "classes"
                ? "border-[#264253]/35 bg-[#edf4f7] shadow-sm"
                : "border-slate-300 bg-white hover:border-[#264253]/25 hover:bg-slate-50"
            }`}
          >
            <span className="flex items-start gap-3">
              <span
                className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl border ${
                  targetMode === "classes"
                    ? "border-[#264253]/20 bg-[#264253] text-white"
                    : "border-slate-300 bg-slate-50 text-slate-500"
                }`}
              >
                <EditorIcon type="classes" />
              </span>
              <span className="min-w-0 flex-1">
                <input
                  type="radio"
                  name="targetMode"
                  value="classes"
                  checked={targetMode === "classes"}
                  onChange={() => setTargetMode("classes")}
                  className="sr-only"
                />
                <span className="block font-black text-slate-950">
                  {isGerman ? "Bestimmte Klassen" : "Belirli sınıflar"}
                </span>
                <span className="mt-1 block text-xs font-semibold leading-5 text-slate-500">
                  {isGerman ? "Eine oder mehrere Klassen gezielt auswählen." : "Bir veya birden fazla sınıfı hedefle."}
                </span>
              </span>
            </span>
          </label>
        </div>

        {targetMode === "classes" && (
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
                  defaultChecked={initialData?.selectedClassIds.includes(item.id) ?? false}
                  className="mt-1 h-4 w-4 accent-[#264253]"
                />
                <span>
                  <span className="block text-sm font-black text-slate-900">{item.name}</span>
                  {item.academic_year && (
                    <span className="text-xs font-semibold text-slate-500">{item.academic_year}</span>
                  )}
                </span>
              </label>
            ))}
          </div>
        )}
      </section>

      <section className="rounded-3xl border border-slate-300 bg-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <SectionHeading
            eyebrow={isGerman ? "03 · AUFGABEN" : "03 · GÖREVLER"}
            title={isGerman ? "Kampagnenaufgaben" : "Kampanya görevleri"}
            description={
              isGerman
                ? "Konkrete, messbare Aufgaben für die Kampagne definieren."
                : "Kampanyanın tamamlanabilir ve ölçülebilir görevlerini oluştur."
            }
            icon="tasks"
            tone="emerald"
          />

          <button
            type="button"
            onClick={() => setTasks((current) => [...current, emptyTask()])}
            disabled={tasks.length >= 30}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2 text-sm font-black text-emerald-700 transition hover:bg-emerald-100 disabled:opacity-50"
          >
            <span aria-hidden="true">+</span>
            {isGerman ? "Aufgabe" : "Görev ekle"}
          </button>
        </div>

        <div className="space-y-4">
          {tasks.map((task, index) => {
            const primaryTaskTitle = isGerman ? task.titleDe : task.titleTr;

            return (
              <div
                key={task.id}
                className="relative overflow-hidden rounded-2xl border border-slate-300 bg-slate-50/80 p-4"
              >
                <span aria-hidden="true" className="absolute left-0 top-0 h-full w-1 bg-[#264253]/70" />
                <div className="flex flex-wrap items-center justify-between gap-2 pl-1">
                  <div className="flex items-center gap-3">
                    <span className="grid h-9 w-9 place-items-center rounded-xl border border-[#264253]/15 bg-[#edf4f7] text-xs font-black text-[#264253]">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <div>
                      <p className="font-black text-slate-950">
                        {isGerman ? `Aufgabe ${index + 1}` : `Görev ${index + 1}`}
                      </p>
                      <p className="mt-0.5 text-xs font-semibold text-slate-500">
                        {task.taskType === "counter"
                          ? isGerman
                            ? "Messbares Zählerziel"
                            : "Ölçülebilir sayaç hedefi"
                          : isGerman
                            ? "Einmalige Erledigung"
                            : "Tamamlandı işareti"}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => removeTask(task.id)}
                    disabled={tasks.length === 1}
                    className="rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-black text-red-700 transition hover:bg-red-100 disabled:border-slate-200 disabled:bg-slate-100 disabled:text-slate-300"
                  >
                    {isGerman ? "Entfernen" : "Kaldır"}
                  </button>
                </div>

                <div className="mt-4 grid gap-4 md:grid-cols-2">
                  <label className="grid gap-2">
                    <span className="text-xs font-black text-slate-600">
                      {isGerman ? "Aufgabentyp" : "Görev tipi"}
                    </span>
                    <div className="relative">
                      <span className="pointer-events-none absolute left-3 top-1/2 z-10 -translate-y-1/2 text-slate-400">
                        <EditorIcon type={task.taskType === "counter" ? "counter" : "check"} className="h-4 w-4" />
                      </span>
                      <select
                        value={task.taskType}
                        onChange={(event) =>
                          updateTask(task.id, {
                            taskType: event.target.value as "check" | "counter",
                          })
                        }
                        className={`${controlClass} pl-9`}
                      >
                        <option value="check">{isGerman ? "Erledigen" : "Tamamla / işaretle"}</option>
                        <option value="counter">{isGerman ? "Zählerziel" : "Sayaç hedefi"}</option>
                      </select>
                    </div>
                  </label>

                  {task.taskType === "counter" && (
                    <div className="grid grid-cols-2 gap-2">
                      <label className="grid gap-2">
                        <span className="text-xs font-black text-slate-600">
                          {isGerman ? "Ziel" : "Hedef"}
                        </span>
                        <input
                          required
                          type="number"
                          min={1}
                          value={task.targetValue}
                          onChange={(event) =>
                            updateTask(task.id, { targetValue: event.target.value })
                          }
                          className={controlClass}
                        />
                      </label>

                      <label className="grid gap-2">
                        <span className="text-xs font-black text-slate-600">
                          {isGerman ? "Einheit" : "Birim"}
                        </span>
                        <input
                          value={isGerman ? task.unitDe : task.unitTr}
                          onChange={(event) =>
                            updateTask(
                              task.id,
                              isGerman
                                ? { unitDe: event.target.value }
                                : { unitTr: event.target.value },
                            )
                          }
                          placeholder={isGerman ? "z. B. Seiten" : "Örn. sayfa"}
                          className={controlClass}
                        />
                      </label>
                    </div>
                  )}

                  <label className="grid gap-2 md:col-span-2">
                    <span className="text-xs font-black text-slate-600">
                      {isGerman ? "Aufgabentitel" : "Görev başlığı"}
                    </span>
                    <input
                      required
                      maxLength={250}
                      value={primaryTaskTitle}
                      onChange={(event) =>
                        updateTask(
                          task.id,
                          isGerman
                            ? { titleDe: event.target.value }
                            : { titleTr: event.target.value },
                        )
                      }
                      placeholder={isGerman ? "z. B. 10 Seiten Koran lesen" : "Örn. 10 sayfa Kur'an oku"}
                      className={controlClass}
                    />
                  </label>
                </div>

                {showTranslation && (
                  <div className="mt-4 rounded-xl border border-[#264253]/20 bg-[#edf4f7]/70 p-3">
                    <p className="mb-2 flex items-center gap-2 text-[11px] font-black uppercase tracking-[0.1em] text-[#264253]">
                      <EditorIcon type="translate" className="h-4 w-4" />
                      {isGerman ? "Türkçe çeviri" : "Deutsche Übersetzung"}
                    </p>
                    <input
                      maxLength={250}
                      value={isGerman ? task.titleTr : task.titleDe}
                      onChange={(event) =>
                        updateTask(
                          task.id,
                          isGerman
                            ? { titleTr: event.target.value }
                            : { titleDe: event.target.value },
                        )
                      }
                      placeholder={isGerman ? "Türkçe görev başlığı" : "Deutscher Aufgabentitel"}
                      className={controlClass}
                    />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      <div className="flex flex-col-reverse gap-3 rounded-2xl border border-slate-300 bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-end">
        {mode === "create" ? (
          <>
            <button
              type="submit"
              name="status"
              value="draft"
              className="inline-flex min-h-12 items-center justify-center rounded-xl border border-slate-300 bg-white px-5 py-2 text-sm font-black text-slate-700 transition hover:border-slate-400 hover:bg-slate-50"
            >
              {isGerman ? "Als Entwurf speichern" : "Taslak kaydet"}
            </button>

            <button
              type="submit"
              name="status"
              value="published"
              className="inline-flex min-h-12 items-center justify-center rounded-xl bg-gradient-to-r from-[#264253] to-[#31596f] px-5 py-2 text-sm font-black text-white shadow-sm transition hover:from-[#1d3542] hover:to-[#264253]"
            >
              {isGerman ? "Veröffentlichen" : "Yayınla"}
            </button>
          </>
        ) : (
          <button
            type="submit"
            className="inline-flex min-h-12 items-center justify-center rounded-xl bg-gradient-to-r from-[#264253] to-[#31596f] px-5 py-2 text-sm font-black text-white shadow-sm transition hover:from-[#1d3542] hover:to-[#264253]"
          >
            {isGerman ? "Änderungen speichern" : "Değişiklikleri kaydet"}
          </button>
        )}
      </div>
    </form>
  );
}
