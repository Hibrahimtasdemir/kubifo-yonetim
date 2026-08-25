"use client";

import {
  useMemo,
  useState,
} from "react";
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
  const editorLocale =
    locale === "de" ? "de" : "tr";
  const isGerman = editorLocale === "de";

  const [targetMode, setTargetMode] =
    useState<"all_students" | "classes">(
      initialData?.targetMode ??
        (allowAllStudents
          ? "all_students"
          : "classes"),
    );

  const [showTranslation, setShowTranslation] =
    useState(
      Boolean(
        isGerman
          ? initialData?.titleTr
          : initialData?.titleDe,
      ),
    );

  const [tasks, setTasks] = useState<
    TaskDraft[]
  >(
    initialData?.tasks.length
      ? initialData.tasks.map((task) => ({
          id: task.id,
          taskType: task.taskType,
          titleTr: task.titleTr,
          titleDe: task.titleDe,
          descriptionTr:
            task.descriptionTr,
          descriptionDe:
            task.descriptionDe,
          targetValue:
            task.targetValue === null
              ? ""
              : String(task.targetValue),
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
          descriptionTr:
            task.descriptionTr,
          descriptionDe:
            task.descriptionDe,
          targetValue:
            task.taskType === "counter"
              ? Number(task.targetValue)
              : null,
          unitTr: task.unitTr,
          unitDe: task.unitDe,
        })),
      ),
    [tasks],
  );

  function updateTask(
    id: string,
    patch: Partial<TaskDraft>,
  ) {
    setTasks((current) =>
      current.map((task) =>
        task.id === id
          ? { ...task, ...patch }
          : task,
      ),
    );
  }

  function removeTask(id: string) {
    setTasks((current) =>
      current.length === 1
        ? current
        : current.filter(
            (task) => task.id !== id,
          ),
    );
  }

  const primaryTitleName =
    isGerman ? "titleDe" : "titleTr";
  const primaryDescriptionName =
    isGerman
      ? "descriptionDe"
      : "descriptionTr";

  return (
    <form
      action={
        mode === "edit"
          ? updateDraftCampaign
          : createCampaign
      }
      className="space-y-6"
    >
      {mode === "edit" &&
        initialData && (
          <input
            type="hidden"
            name="campaignId"
            value={initialData.id}
          />
        )}
      <input
        type="hidden"
        name="editorLocale"
        value={editorLocale}
      />
      <input
        type="hidden"
        name="tasksJson"
        value={tasksJson}
      />

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="mb-5">
          <p className="text-xs font-black uppercase tracking-[0.18em] text-violet-600">
            {isGerman
              ? "GRUNDANGABEN"
              : "TEMEL BİLGİLER"}
          </p>
          <h2 className="mt-1 text-lg font-black text-slate-950">
            {isGerman
              ? "Kampagneninformationen"
              : "Kampanya bilgileri"}
          </h2>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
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
                  initialData?.category ??
                  "reading"
                }
                className="min-h-11 w-full appearance-none rounded-xl border border-slate-300 bg-white px-3 pr-10 text-sm font-semibold"
              >
                <option value="reading">
                  {isGerman
                    ? "Lesen / Bücher"
                    : "Kitap / Okuma"}
                </option>
                <option value="spiritual">
                  {isGerman
                    ? "Koran / Gebet / Dhikr"
                    : "Kur'an / İbadet / Zikir"}
                </option>
                <option value="social_responsibility">
                  {isGerman
                    ? "Soziales Engagement"
                    : "Sosyal Sorumluluk"}
                </option>
                <option value="family">
                  {isGerman
                    ? "Familienbeteiligung"
                    : "Aile Katılımı"}
                </option>
                <option value="values">
                  {isGerman
                    ? "Werte / Charakter"
                    : "Ahlak / Değerler"}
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
              {isGerman
                ? "Start"
                : "Başlangıç"}
            </span>
            <input
              required
              type="date"
              name="startsOn"
              defaultValue={
                initialData?.startsOn ?? ""
              }
              className="min-h-11 rounded-xl border border-slate-300 px-3 text-sm font-semibold"
            />
          </label>

          <label className="grid gap-2">
            <span className="text-sm font-black text-slate-700">
              {isGerman
                ? "Ende"
                : "Bitiş"}
            </span>
            <input
              required
              type="date"
              name="endsOn"
              defaultValue={
                initialData?.endsOn ?? ""
              }
              className="min-h-11 rounded-xl border border-slate-300 px-3 text-sm font-semibold"
            />
          </label>
        </div>

        <div className="mt-5 rounded-2xl border border-slate-200 bg-slate-50 p-4">
          <p className="text-sm font-black text-slate-900">
            {isGerman
              ? "Inhalt"
              : "İçerik"}
          </p>

          <div className="mt-4 space-y-4">
            <input
              required
              name={primaryTitleName}
              maxLength={250}
              defaultValue={
                isGerman
                  ? initialData?.titleDe ?? ""
                  : initialData?.titleTr ?? ""
              }
              placeholder={
                isGerman
                  ? "z. B. Ramadan-Gute-Taten-Aktion"
                  : "Örn. Ramazan İyilik Kampanyası"
              }
              className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm font-semibold"
            />

            <textarea
              name={
                primaryDescriptionName
              }
              maxLength={5000}
              rows={4}
              defaultValue={
                isGerman
                  ? initialData?.descriptionDe ?? ""
                  : initialData?.descriptionTr ?? ""
              }
              placeholder={
                isGerman
                  ? "Ziel und kurze Beschreibung"
                  : "Kampanyanın amacı ve kısa açıklaması"
              }
              className="w-full rounded-xl border border-slate-300 bg-white p-3 text-sm font-semibold"
            />
          </div>

          <button
            type="button"
            onClick={() =>
              setShowTranslation(
                (value) => !value,
              )
            }
            className="mt-4 text-sm font-black text-violet-700 underline decoration-violet-300 underline-offset-4"
          >
            {showTranslation
              ? isGerman
                ? "Türkische Übersetzung ausblenden"
                : "Almanca çeviriyi gizle"
              : isGerman
                ? "+ Türkische Übersetzung hinzufügen"
                : "+ Almanca çeviri ekle"}
          </button>

          {showTranslation && (
            <div className="mt-4 space-y-4 rounded-2xl border border-violet-200 bg-violet-50/70 p-4">
              <p className="text-xs font-black uppercase tracking-wide text-violet-700">
                {isGerman
                  ? "OPTIONAL · TÜRKÇE"
                  : "İSTEĞE BAĞLI · DEUTSCH"}
              </p>

              <input
                name={
                  isGerman
                    ? "titleTr"
                    : "titleDe"
                }
                maxLength={250}
                defaultValue={
                  isGerman
                    ? initialData?.titleTr ?? ""
                    : initialData?.titleDe ?? ""
                }
                placeholder={
                  isGerman
                    ? "Türkçe başlık"
                    : "Deutscher Titel"
                }
                className="min-h-11 w-full rounded-xl border border-violet-200 bg-white px-3 text-sm font-semibold"
              />

              <textarea
                name={
                  isGerman
                    ? "descriptionTr"
                    : "descriptionDe"
                }
                maxLength={5000}
                rows={3}
                defaultValue={
                  isGerman
                    ? initialData?.descriptionTr ?? ""
                    : initialData?.descriptionDe ?? ""
                }
                placeholder={
                  isGerman
                    ? "Türkçe kısa açıklama"
                    : "Kurze Beschreibung auf Deutsch"
                }
                className="w-full rounded-xl border border-violet-200 bg-white p-3 text-sm font-semibold"
              />
            </div>
          )}
        </div>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="mb-5">
          <p className="text-xs font-black uppercase tracking-[0.18em] text-sky-600">
            {isGerman
              ? "ZIELGRUPPE"
              : "HEDEF KİTLE"}
          </p>
          <h2 className="mt-1 text-lg font-black text-slate-950">
            {isGerman
              ? "Wer nimmt teil?"
              : "Kimler katılacak?"}
          </h2>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          {allowAllStudents && (
          <label
              className={`cursor-pointer rounded-2xl border p-4 ${
                targetMode ===
                "all_students"
                  ? "border-violet-300 bg-violet-50"
                  : "border-slate-200"
              }`}
            >
              <input
                type="radio"
                name="targetMode"
                value="all_students"
                checked={
                  targetMode ===
                  "all_students"
                }
                onChange={() =>
                  setTargetMode(
                    "all_students",
                  )
                }
                className="mr-2"
              />
              <span className="font-black text-slate-900">
                {isGerman
                  ? "Alle Schüler"
                  : "Tüm öğrenciler"}
              </span>
            </label>
          )}

          <label
            className={`cursor-pointer rounded-2xl border p-4 ${
              targetMode === "classes"
                ? "border-violet-300 bg-violet-50"
                : "border-slate-200"
            }`}
          >
            <input
              type="radio"
              name="targetMode"
              value="classes"
              checked={
                targetMode === "classes"
              }
              onChange={() =>
                setTargetMode("classes")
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

        {targetMode === "classes" && (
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
                  defaultChecked={
                    initialData?.selectedClassIds.includes(
                      item.id,
                    ) ?? false
                  }
                  className="mt-1"
                />
                <span>
                  <span className="block text-sm font-black text-slate-900">
                    {item.name}
                  </span>
                  {item.academic_year && (
                    <span className="text-xs font-semibold text-slate-500">
                      {item.academic_year}
                    </span>
                  )}
                </span>
              </label>
            ))}
          </div>
        )}
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-black uppercase tracking-[0.18em] text-emerald-600">
              {isGerman
                ? "AUFGABEN"
                : "GÖREVLER"}
            </p>
            <h2 className="mt-1 text-lg font-black text-slate-950">
              {isGerman
                ? "Kampagnenaufgaben"
                : "Kampanya görevleri"}
            </h2>
          </div>

          <button
            type="button"
            onClick={() =>
              setTasks((current) => [
                ...current,
                emptyTask(),
              ])
            }
            disabled={
              tasks.length >= 30
            }
            className="inline-flex min-h-10 items-center justify-center rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2 text-sm font-black text-emerald-700 disabled:opacity-50"
          >
            {isGerman
              ? "+ Aufgabe"
              : "+ Görev ekle"}
          </button>
        </div>

        <div className="mt-5 space-y-4">
          {tasks.map(
            (task, index) => {
              const primaryTaskTitle =
                isGerman
                  ? task.titleDe
                  : task.titleTr;

              return (
                <div
                  key={task.id}
                  className="rounded-2xl border border-slate-200 bg-slate-50 p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-black text-slate-900">
                      {isGerman
                        ? `Aufgabe ${index + 1}`
                        : `Görev ${index + 1}`}
                    </p>

                    <button
                      type="button"
                      onClick={() =>
                        removeTask(
                          task.id,
                        )
                      }
                      disabled={
                        tasks.length === 1
                      }
                      className="text-xs font-black text-red-600 disabled:text-slate-300"
                    >
                      {isGerman
                        ? "Entfernen"
                        : "Kaldır"}
                    </button>
                  </div>

                  <div className="mt-4 grid gap-4 md:grid-cols-2">
                    <label className="grid gap-2">
                      <span className="text-xs font-black text-slate-600">
                        {isGerman
                          ? "Aufgabentyp"
                          : "Görev tipi"}
                      </span>
                      <div className="relative">
                        <select
                          value={
                            task.taskType
                          }
                          onChange={(
                            event,
                          ) =>
                            updateTask(
                              task.id,
                              {
                                taskType:
                                  event.target
                                    .value as
                                    | "check"
                                    | "counter",
                              },
                            )
                          }
                          className="min-h-11 w-full appearance-none rounded-xl border border-slate-300 bg-white px-3 pr-10 text-sm font-semibold"
                        >
                          <option value="check">
                            {isGerman
                              ? "Erledigen"
                              : "Tamamla / işaretle"}
                          </option>
                          <option value="counter">
                            {isGerman
                              ? "Zählerziel"
                              : "Sayaç hedefi"}
                          </option>
                        </select>

                        <span
                          aria-hidden="true"
                          className="pointer-events-none absolute right-3 top-1/2 inline-block h-0 w-0 -translate-y-1/2 border-x-[6px] border-x-transparent border-t-[7px] border-t-slate-950"
                        />
                      </div>
                    </label>

                    {task.taskType ===
                      "counter" && (
                      <div className="grid grid-cols-2 gap-2">
                        <label className="grid gap-2">
                          <span className="text-xs font-black text-slate-600">
                            {isGerman
                              ? "Ziel"
                              : "Hedef"}
                          </span>
                          <input
                            required
                            type="number"
                            min={1}
                            value={
                              task.targetValue
                            }
                            onChange={(
                              event,
                            ) =>
                              updateTask(
                                task.id,
                                {
                                  targetValue:
                                    event
                                      .target
                                      .value,
                                },
                              )
                            }
                            className="min-h-11 rounded-xl border border-slate-300 bg-white px-3 text-sm font-semibold"
                          />
                        </label>

                        <label className="grid gap-2">
                          <span className="text-xs font-black text-slate-600">
                            {isGerman
                              ? "Einheit"
                              : "Birim"}
                          </span>
                          <input
                            value={
                              isGerman
                                ? task.unitDe
                                : task.unitTr
                            }
                            onChange={(
                              event,
                            ) =>
                              updateTask(
                                task.id,
                                isGerman
                                  ? {
                                      unitDe:
                                        event
                                          .target
                                          .value,
                                    }
                                  : {
                                      unitTr:
                                        event
                                          .target
                                          .value,
                                    },
                              )
                            }
                            placeholder={
                              isGerman
                                ? "z. B. Seiten"
                                : "Örn. sayfa"
                            }
                            className="min-h-11 rounded-xl border border-slate-300 bg-white px-3 text-sm font-semibold"
                          />
                        </label>
                      </div>
                    )}

                    <label className="grid gap-2 md:col-span-2">
                      <span className="text-xs font-black text-slate-600">
                        {isGerman
                          ? "Aufgabentitel"
                          : "Görev başlığı"}
                      </span>
                      <input
                        required
                        maxLength={250}
                        value={
                          primaryTaskTitle
                        }
                        onChange={(
                          event,
                        ) =>
                          updateTask(
                            task.id,
                            isGerman
                              ? {
                                  titleDe:
                                    event
                                      .target
                                      .value,
                                }
                              : {
                                  titleTr:
                                    event
                                      .target
                                      .value,
                                },
                          )
                        }
                        placeholder={
                          isGerman
                            ? "z. B. 10 Seiten Koran lesen"
                            : "Örn. 10 sayfa Kur'an oku"
                        }
                        className="min-h-11 rounded-xl border border-slate-300 bg-white px-3 text-sm font-semibold"
                      />
                    </label>
                  </div>

                  {showTranslation && (
                    <div className="mt-4 rounded-xl border border-violet-200 bg-violet-50/70 p-3">
                      <p className="mb-2 text-xs font-black uppercase tracking-wide text-violet-700">
                        {isGerman
                          ? "Türkçe çeviri"
                          : "Deutsche Übersetzung"}
                      </p>
                      <input
                        maxLength={250}
                        value={
                          isGerman
                            ? task.titleTr
                            : task.titleDe
                        }
                        onChange={(
                          event,
                        ) =>
                          updateTask(
                            task.id,
                            isGerman
                              ? {
                                  titleTr:
                                    event
                                      .target
                                      .value,
                                }
                              : {
                                  titleDe:
                                    event
                                      .target
                                      .value,
                                },
                          )
                        }
                        placeholder={
                          isGerman
                            ? "Türkçe görev başlığı"
                            : "Deutscher Aufgabentitel"
                        }
                        className="min-h-11 w-full rounded-xl border border-violet-200 bg-white px-3 text-sm font-semibold"
                      />
                    </div>
                  )}
                </div>
              );
            },
          )}
        </div>
      </section>

      <div className="flex flex-wrap justify-end gap-3">
        {mode === "create" ? (
          <>
            <button
              type="submit"
              name="status"
              value="draft"
              className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-300 bg-white px-5 py-2 text-sm font-black text-slate-700"
            >
              {isGerman
                ? "Als Entwurf speichern"
                : "Taslak kaydet"}
            </button>

            <button
              type="submit"
              name="status"
              value="published"
              className="inline-flex min-h-11 items-center justify-center rounded-xl bg-[#264253] px-5 py-2 text-sm font-black text-white"
            >
              {isGerman
                ? "Veröffentlichen"
                : "Yayınla"}
            </button>
          </>
        ) : (
          <button
            type="submit"
            className="inline-flex min-h-11 items-center justify-center rounded-xl bg-[#264253] px-5 py-2 text-sm font-black text-white"
          >
            {isGerman
              ? "Änderungen speichern"
              : "Değişiklikleri kaydet"}
          </button>
        )}
      </div>
    </form>
  );
}