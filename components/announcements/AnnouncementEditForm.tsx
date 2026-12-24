"use client";

import { useState } from "react";
import { useFormStatus } from "react-dom";
import { updateAnnouncement } from "@/app/duyurular/[id]/actions";
import TimeField24h from "@/components/ui/TimeField24h";

type ClassOption = {
  id: string;
  name: string;
};

type InitialValues = {
  titleTr: string;
  bodyTr: string;
  titleDe: string;
  bodyDe: string;
  priority: "normal" | "important" | "urgent";
  publishDate: string;
  publishTime: string;
  expiresDate: string;
  expiresTime: string;
  targetMode: "all" | "teachers" | "guardians" | "classes";
  classAudience: "all" | "teachers" | "guardians";
  selectedClassIds: string[];
};

type Labels = {
  content: {
    eyebrow: string;
    title: string;
    description: string;
    turkish: string;
    german: string;
    optional: string;
    titleLabel: string;
    titlePlaceholderTr: string;
    titlePlaceholderDe: string;
    bodyLabel: string;
    bodyPlaceholderTr: string;
    bodyPlaceholderDe: string;
    previewEyebrow: string;
    previewTitle: string;
    previewDescription: string;
    previewEmptyTitle: string;
    previewEmptyBody: string;
    previewLanguage: string;
  };
  settings: {
    eyebrow: string;
    title: string;
    description: string;
    priority: string;
    priorities: {
      normal: string;
      important: string;
      urgent: string;
    };
    publishDate: string;
    publishTime: string;
    publishHint: string;
    expiresDate: string;
    expiresTime: string;
    expiresHint: string;
  };
  targeting: {
    eyebrow: string;
    title: string;
    description: string;
    all: string;
    allDescription: string;
    teachers: string;
    teachersDescription: string;
    guardians: string;
    guardiansDescription: string;
    classes: string;
    classesDescription: string;
    classAudience: string;
    relatedAll: string;
    relatedTeachers: string;
    relatedGuardians: string;
    chooseClasses: string;
    futureGuardianNote: string;
  };
  actions: {
    save: string;
    saving: string;
    hint: string;
  };
};

type Props = {
  announcementId: string;
  classes: ClassOption[];
  initialValues: InitialValues;
  labels: Labels;
};

function SaveButton({
  saveLabel,
  savingLabel,
}: {
  saveLabel: string;
  savingLabel: string;
}) {
  const { pending } = useFormStatus();

  return (
    <button
      type="submit"
      disabled={pending}
      className="inline-flex min-h-11 items-center justify-center rounded-xl bg-[#264253] px-5 py-3 text-sm font-black text-white transition hover:bg-[#1b3140] disabled:cursor-not-allowed disabled:bg-slate-300"
    >
      {pending ? savingLabel : saveLabel}
    </button>
  );
}

export default function AnnouncementEditForm({
  announcementId,
  classes,
  initialValues,
  labels,
}: Props) {
  const [targetMode, setTargetMode] = useState(
    initialValues.targetMode,
  );
  const [classAudience, setClassAudience] = useState(
    initialValues.classAudience,
  );
  const [selectedClassIds, setSelectedClassIds] = useState(
    new Set(initialValues.selectedClassIds),
  );
  const [previewLocale, setPreviewLocale] = useState<"tr" | "de">(
    initialValues.titleTr || initialValues.bodyTr ? "tr" : "de",
  );
  const [titleTr, setTitleTr] = useState(initialValues.titleTr);
  const [bodyTr, setBodyTr] = useState(initialValues.bodyTr);
  const [titleDe, setTitleDe] = useState(initialValues.titleDe);
  const [bodyDe, setBodyDe] = useState(initialValues.bodyDe);
  const [priority, setPriority] = useState(
    initialValues.priority,
  );

  const previewTitle =
    previewLocale === "tr" ? titleTr : titleDe;
  const previewBody =
    previewLocale === "tr" ? bodyTr : bodyDe;

  const priorityLabel =
    priority === "urgent"
      ? labels.settings.priorities.urgent
      : priority === "important"
        ? labels.settings.priorities.important
        : labels.settings.priorities.normal;

  const priorityClass =
    priority === "urgent"
      ? "border-rose-200 bg-rose-100 text-rose-800"
      : priority === "important"
        ? "border-amber-200 bg-amber-100 text-amber-800"
        : "border-sky-200 bg-sky-100 text-sky-800";

  const toggleClass = (classId: string) => {
    setSelectedClassIds((current) => {
      const next = new Set(current);

      if (next.has(classId)) {
        next.delete(classId);
      } else {
        next.add(classId);
      }

      return next;
    });
  };

  return (
    <form action={updateAnnouncement} className="space-y-6">
      <input
        type="hidden"
        name="announcementId"
        value={announcementId}
      />

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <p className="text-xs font-black tracking-[0.12em] text-violet-600">
          {labels.content.eyebrow}
        </p>
        <h2 className="mt-2 text-xl font-black text-slate-950">
          {labels.content.title}
        </h2>
        <p className="mt-2 text-sm leading-6 text-slate-600">
          {labels.content.description}
        </p>

        <div className="mt-5 grid gap-5 xl:grid-cols-2">
          {[
            {
              locale: "tr",
              heading: labels.content.turkish,
              titleName: "titleTr",
              bodyName: "bodyTr",
              titlePlaceholder: labels.content.titlePlaceholderTr,
              bodyPlaceholder: labels.content.bodyPlaceholderTr,
            },
            {
              locale: "de",
              heading: labels.content.german,
              titleName: "titleDe",
              bodyName: "bodyDe",
              titlePlaceholder: labels.content.titlePlaceholderDe,
              bodyPlaceholder: labels.content.bodyPlaceholderDe,
            },
          ].map((language) => (
            <div
              key={language.locale}
              className="rounded-2xl border border-slate-200 bg-slate-50 p-4"
            >
              <div className="flex items-center justify-between gap-3">
                <h3 className="font-black text-slate-900">
                  {language.heading}
                </h3>
                <span className="rounded-full bg-white px-2.5 py-1 text-[11px] font-black text-slate-500">
                  {labels.content.optional}
                </span>
              </div>

              <label className="mt-4 block">
                <span className="mb-2 block text-sm font-bold text-slate-700">
                  {labels.content.titleLabel}
                </span>
                <input
                  name={language.titleName}
                  type="text"
                  maxLength={250}
                  value={language.locale === "tr" ? titleTr : titleDe}
                  onChange={(event) => {
                    if (language.locale === "tr") {
                      setTitleTr(event.target.value);
                    } else {
                      setTitleDe(event.target.value);
                    }

                    setPreviewLocale(
                      language.locale as "tr" | "de",
                    );
                  }}
                  placeholder={language.titlePlaceholder}
                  className="min-h-12 w-full rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-900 outline-none transition placeholder:text-slate-500 focus:border-violet-500 focus:ring-4 focus:ring-violet-500/10"
                />
              </label>

              <label className="mt-4 block">
                <span className="mb-2 block text-sm font-bold text-slate-700">
                  {labels.content.bodyLabel}
                </span>
                <textarea
                  name={language.bodyName}
                  rows={8}
                  maxLength={12000}
                  value={language.locale === "tr" ? bodyTr : bodyDe}
                  onChange={(event) => {
                    if (language.locale === "tr") {
                      setBodyTr(event.target.value);
                    } else {
                      setBodyDe(event.target.value);
                    }

                    setPreviewLocale(
                      language.locale as "tr" | "de",
                    );
                  }}
                  placeholder={language.bodyPlaceholder}
                  className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-medium leading-6 text-slate-900 outline-none transition placeholder:text-slate-500 focus:border-violet-500 focus:ring-4 focus:ring-violet-500/10"
                />
              </label>
            </div>
          ))}
        </div>

        <div className="mt-6 overflow-hidden rounded-2xl border border-violet-200 bg-violet-50/60">
          <div className="flex flex-col gap-3 border-b border-violet-200 px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-[11px] font-black tracking-[0.12em] text-violet-600">
                {labels.content.previewEyebrow}
              </p>
              <h3 className="mt-1 text-lg font-black text-slate-950">
                {labels.content.previewTitle}
              </h3>
              <p className="mt-1 text-xs font-semibold leading-5 text-slate-500">
                {labels.content.previewDescription}
              </p>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-slate-500">
                {labels.content.previewLanguage}
              </span>
              <div className="inline-flex rounded-xl border border-violet-200 bg-white p-1">
                {(["tr", "de"] as const).map((locale) => (
                  <button
                    key={locale}
                    type="button"
                    onClick={() => setPreviewLocale(locale)}
                    className={`min-h-9 rounded-lg px-3 text-xs font-black transition ${
                      previewLocale === locale
                        ? "bg-violet-600 text-white"
                        : "text-slate-600 hover:bg-violet-50"
                    }`}
                  >
                    {locale.toUpperCase()}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="p-4 sm:p-5">
            <article className="mx-auto max-w-3xl rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`inline-flex rounded-full border px-3 py-1 text-xs font-black ${priorityClass}`}
                >
                  {priorityLabel}
                </span>
                <span className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-black text-slate-500">
                  {previewLocale.toUpperCase()}
                </span>
              </div>

              <h4
                className={`mt-4 break-words text-2xl font-black ${
                  previewTitle ? "text-slate-950" : "text-slate-500"
                }`}
              >
                {previewTitle || labels.content.previewEmptyTitle}
              </h4>

              <p
                className={`mt-3 whitespace-pre-wrap break-words text-sm leading-7 ${
                  previewBody
                    ? "font-medium text-slate-700"
                    : "font-semibold italic text-slate-500"
                }`}
              >
                {previewBody || labels.content.previewEmptyBody}
              </p>
            </article>
          </div>
        </div>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <p className="text-xs font-black tracking-[0.12em] text-sky-600">
          {labels.settings.eyebrow}
        </p>
        <h2 className="mt-2 text-xl font-black text-slate-950">
          {labels.settings.title}
        </h2>
        <p className="mt-2 text-sm leading-6 text-slate-600">
          {labels.settings.description}
        </p>

        <div className="mt-5 grid gap-4 lg:grid-cols-2">
          <label className="block lg:col-span-2">
            <span className="mb-2 block text-sm font-bold text-slate-700">
              {labels.settings.priority}
            </span>
            <select
              name="priority"
              value={priority}
              onChange={(event) =>
                setPriority(
                  event.target.value as
                    | "normal"
                    | "important"
                    | "urgent",
                )
              }
              className="min-h-12 w-full rounded-xl border border-slate-200 bg-white px-4 text-sm font-bold text-slate-900 outline-none transition focus:border-violet-500 focus:ring-4 focus:ring-violet-500/10"
            >
              <option value="normal">
                {labels.settings.priorities.normal}
              </option>
              <option value="important">
                {labels.settings.priorities.important}
              </option>
              <option value="urgent">
                {labels.settings.priorities.urgent}
              </option>
            </select>
          </label>

          <label>
            <span className="mb-2 block text-sm font-bold text-slate-700">
              {labels.settings.publishDate}
            </span>
            <input
              name="publishDate"
              type="date"
              defaultValue={initialValues.publishDate}
              className="min-h-12 w-full rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-900 outline-none transition focus:border-violet-500 focus:ring-4 focus:ring-violet-500/10"
            />
          </label>

          <TimeField24h
            id="announcement-edit-publish-time"
            name="publishTime"
            label={labels.settings.publishTime}
            defaultValue={initialValues.publishTime}
          />

          <p className="-mt-2 text-xs font-semibold leading-5 text-slate-500 lg:col-span-2">
            {labels.settings.publishHint}
          </p>

          <label>
            <span className="mb-2 block text-sm font-bold text-slate-700">
              {labels.settings.expiresDate}
            </span>
            <input
              name="expiresDate"
              type="date"
              defaultValue={initialValues.expiresDate}
              className="min-h-12 w-full rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-900 outline-none transition focus:border-violet-500 focus:ring-4 focus:ring-violet-500/10"
            />
          </label>

          <TimeField24h
            id="announcement-edit-expiry-time"
            name="expiresTime"
            label={labels.settings.expiresTime}
            defaultValue={initialValues.expiresTime}
          />

          <p className="-mt-2 text-xs font-semibold leading-5 text-slate-500 lg:col-span-2">
            {labels.settings.expiresHint}
          </p>
        </div>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <p className="text-xs font-black tracking-[0.12em] text-emerald-600">
          {labels.targeting.eyebrow}
        </p>
        <h2 className="mt-2 text-xl font-black text-slate-950">
          {labels.targeting.title}
        </h2>
        <p className="mt-2 text-sm leading-6 text-slate-600">
          {labels.targeting.description}
        </p>

        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          {[
            ["all", labels.targeting.all, labels.targeting.allDescription],
            [
              "teachers",
              labels.targeting.teachers,
              labels.targeting.teachersDescription,
            ],
            [
              "guardians",
              labels.targeting.guardians,
              labels.targeting.guardiansDescription,
            ],
            [
              "classes",
              labels.targeting.classes,
              labels.targeting.classesDescription,
            ],
          ].map(([value, title, description]) => (
            <label
              key={value}
              className={`cursor-pointer rounded-2xl border p-4 transition ${
                targetMode === value
                  ? "border-emerald-400 bg-emerald-50 ring-2 ring-emerald-100"
                  : "border-slate-200 bg-white hover:bg-slate-50"
              }`}
            >
              <span className="flex items-start gap-3">
                <input
                  type="radio"
                  name="targetMode"
                  value={value}
                  checked={targetMode === value}
                  onChange={() =>
                    setTargetMode(
                      value as
                        | "all"
                        | "teachers"
                        | "guardians"
                        | "classes",
                    )
                  }
                  className="mt-1 h-4 w-4"
                />
                <span>
                  <span className="block font-black text-slate-900">
                    {title}
                  </span>
                  <span className="mt-1 block text-xs font-semibold leading-5 text-slate-500">
                    {description}
                  </span>
                </span>
              </span>
            </label>
          ))}
        </div>

        {targetMode === "guardians" && (
          <p className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-semibold leading-6 text-amber-900">
            {labels.targeting.futureGuardianNote}
          </p>
        )}

        {targetMode === "classes" && (
          <div className="mt-5 rounded-2xl border border-emerald-200 bg-emerald-50/50 p-4">
            <label className="block">
              <span className="mb-2 block text-sm font-black text-emerald-950">
                {labels.targeting.classAudience}
              </span>
              <select
                name="classAudience"
                value={classAudience}
                onChange={(event) =>
                  setClassAudience(
                    event.target.value as
                      | "all"
                      | "teachers"
                      | "guardians",
                  )
                }
                className="min-h-12 w-full rounded-xl border border-emerald-200 bg-white px-4 text-sm font-bold text-slate-900 outline-none transition focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10"
              >
                <option value="all">
                  {labels.targeting.relatedAll}
                </option>
                <option value="teachers">
                  {labels.targeting.relatedTeachers}
                </option>
                <option value="guardians">
                  {labels.targeting.relatedGuardians}
                </option>
              </select>
            </label>

            <p className="mt-4 text-sm font-black text-emerald-950">
              {labels.targeting.chooseClasses}
            </p>

            <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {classes.map((classItem) => (
                <label
                  key={classItem.id}
                  className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border border-emerald-100 bg-white px-3 py-2 text-sm font-bold text-slate-700"
                >
                  <input
                    type="checkbox"
                    name="classId"
                    value={classItem.id}
                    checked={selectedClassIds.has(classItem.id)}
                    onChange={() => toggleClass(classItem.id)}
                    className="h-4 w-4"
                  />
                  <span>{classItem.name}</span>
                </label>
              ))}
            </div>

            <p className="mt-4 text-xs font-semibold leading-5 text-amber-800">
              {labels.targeting.futureGuardianNote}
            </p>
          </div>
        )}
      </section>

      <section className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm font-semibold leading-6 text-slate-500">
          {labels.actions.hint}
        </p>

        <SaveButton
          saveLabel={labels.actions.save}
          savingLabel={labels.actions.saving}
        />
      </section>
    </form>
  );
}