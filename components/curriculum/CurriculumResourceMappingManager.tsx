"use client";

import { useMemo, useState } from "react";
import SubmitButton from "@/components/ui/SubmitButton";
import {
  addCurriculumWeekResourceLink,
  removeCurriculumWeekResourceLink,
  updateCurriculumWeekResourceLink,
} from "@/app/mufredat/[id]/kaynaklar/actions";

type AppLocale = "tr" | "de";

type WeekOption = {
  id: string;
  weekNumber: number;
  mainTheme: string;
};

type ResourceOption = {
  id: string;
  title: string;
  description: string | null;
  resourceType: string;
  resourceCategory: string;
  subjectArea: string;
  ageMin: number | null;
  ageMax: number | null;
  originalFileName: string | null;
  externalUrl: string | null;
  selectable: boolean;
};

type ResourceLink = {
  id: string;
  curriculumWeekId: string;
  educationResourceId: string;
  subjectArea: string;
  usageNote: string | null;
  sortOrder: number;
};

type Props = {
  locale: AppLocale;
  programId: string;
  initialWeekId: string | null;
  weeks: WeekOption[];
  resources: ResourceOption[];
  links: ResourceLink[];
};

const SUBJECT_AREAS = [
  "general",
  "itikat",
  "siyer",
  "ahlak",
  "ibadet",
] as const;

const copy = {
  tr: {
    week: "Müfredat haftası",
    weekPlaceholder: "Hafta seç",
    mappingTitle: "Önerilen kaynak ekle",
    mappingDescription:
      "Merkezi Kaynak Kütüphanesi'ndeki onaylı bir materyali seçilen müfredat haftasına bağla.",
    subject: "Bu haftadaki kullanım alanı",
    resource: "Merkezi kaynak",
    resourcePlaceholder: "Kaynak seç",
    note: "Kullanım notu",
    notePlaceholder:
      "Örn. Dersin ikinci bölümünde grup çalışması olarak kullan.",
    sortOrder: "Sıra",
    add: "Haftaya Ekle",
    adding: "Kaynak ekleniyor...",
    search: "Kaynaklarda ara",
    searchPlaceholder:
      "Başlık, açıklama veya dosya adı...",
    category: "Kategori",
    allCategories: "Tüm kategoriler",
    visibleResources: "Uygun kaynak",
    linkedTitle: "Bu haftaya bağlı kaynaklar",
    linkedDescription:
      "Yönetim tarafından bu müfredat haftası için önerilen merkezi materyaller.",
    noLinks: "Bu haftaya henüz önerilen kaynak bağlanmadı.",
    noWeek: "Kaynakları yönetmek için önce bir hafta seç.",
    noResources:
      "Merkezi ve onaylı aktif kaynak bulunmuyor. Önce Kaynak Kütüphanesi'ne kaynak ekleyin.",
    save: "Değişiklikleri Kaydet",
    saving: "Kaydediliyor...",
    remove: "Bağı Kaldır",
    removing: "Kaldırılıyor...",
    unavailable:
      "Bu kaynak artık merkezi/onaylı/aktif değil. Mevcut bağlantı kaldırılabilir ancak yeni eşleştirmelerde kullanılamaz.",
    sourceSubject: "Kaynak alanı",
    age: "Yaş",
    allAges: "Tüm yaşlar",
    file: "Dosya",
    link: "Bağlantı",
    subjects: {
      general: "GENEL",
      itikat: "İTİKAT",
      siyer: "SİYER",
      ahlak: "AHLAK",
      ibadet: "İBADET",
    },
  },
  de: {
    week: "Lehrplanwoche",
    weekPlaceholder: "Woche auswählen",
    mappingTitle: "Empfohlenes Material hinzufügen",
    mappingDescription:
      "Verknüpfe ein freigegebenes Material aus der zentralen Materialbibliothek mit der gewählten Lehrplanwoche.",
    subject: "Einsatzbereich in dieser Woche",
    resource: "Zentrales Material",
    resourcePlaceholder: "Material auswählen",
    note: "Nutzungshinweis",
    notePlaceholder:
      "z. B. im zweiten Unterrichtsteil als Gruppenarbeit einsetzen.",
    sortOrder: "Reihenfolge",
    add: "Zur Woche hinzufügen",
    adding: "Material wird hinzugefügt...",
    search: "Materialien durchsuchen",
    searchPlaceholder:
      "Titel, Beschreibung oder Dateiname...",
    category: "Kategorie",
    allCategories: "Alle Kategorien",
    visibleResources: "Passende Materialien",
    linkedTitle: "Mit dieser Woche verknüpfte Materialien",
    linkedDescription:
      "Zentrale Materialien, die von der Verwaltung für diese Lehrplanwoche empfohlen werden.",
    noLinks:
      "Für diese Woche wurden noch keine empfohlenen Materialien verknüpft.",
    noWeek:
      "Wähle zuerst eine Woche aus, um Materialien zu verwalten.",
    noResources:
      "Es sind keine aktiven, zentralen und freigegebenen Materialien vorhanden.",
    save: "Änderungen speichern",
    saving: "Wird gespeichert...",
    remove: "Verknüpfung entfernen",
    removing: "Wird entfernt...",
    unavailable:
      "Dieses Material ist nicht mehr zentral/freigegeben/aktiv. Die bestehende Verknüpfung kann entfernt, aber nicht neu angelegt werden.",
    sourceSubject: "Materialbereich",
    age: "Alter",
    allAges: "Alle Altersgruppen",
    file: "Datei",
    link: "Link",
    subjects: {
      general: "ALLGEMEIN",
      itikat: "GLAUBENSLEHRE",
      siyer: "SIYER",
      ahlak: "ETHIK",
      ibadet: "GOTTESDIENST",
    },
  },
} as const;

function ageLabel(
  resource: ResourceOption,
  locale: AppLocale,
) {
  if (
    resource.ageMin === null &&
    resource.ageMax === null
  ) {
    return copy[locale].allAges;
  }

  if (
    resource.ageMin !== null &&
    resource.ageMax === null
  ) {
    return `${resource.ageMin}+`;
  }

  if (
    resource.ageMin === null &&
    resource.ageMax !== null
  ) {
    return `≤ ${resource.ageMax}`;
  }

  if (resource.ageMin === resource.ageMax) {
    return String(resource.ageMin);
  }

  return `${resource.ageMin}–${resource.ageMax}`;
}

function categoryLabel(value: string) {
  return value
    .replaceAll("_", " ")
    .replace(/\b\w/g, (character) =>
      character.toUpperCase(),
    );
}

export default function CurriculumResourceMappingManager({
  locale,
  programId,
  initialWeekId,
  weeks,
  resources,
  links,
}: Props) {
  const t = copy[locale];

  const [selectedWeekId, setSelectedWeekId] =
    useState(initialWeekId ?? weeks[0]?.id ?? "");

  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("all");
  const [mappingSubject, setMappingSubject] =
    useState<(typeof SUBJECT_AREAS)[number]>("general");

  const selectedWeek =
    weeks.find(
      (week) => week.id === selectedWeekId,
    ) ?? null;

  const selectableResources = useMemo(
    () => resources.filter((resource) => resource.selectable),
    [resources],
  );

  const categories = useMemo(
    () =>
      Array.from(
        new Set(
          selectableResources.map(
            (resource) => resource.resourceCategory,
          ),
        ),
      ).sort(),
    [selectableResources],
  );

  const filteredResources = useMemo(() => {
    const normalizedSearch = search
      .trim()
      .toLocaleLowerCase(
        locale === "de" ? "de-DE" : "tr-TR",
      );

    return selectableResources
      .filter((resource) => {
        if (
          category !== "all" &&
          resource.resourceCategory !== category
        ) {
          return false;
        }

        if (!normalizedSearch) {
          return true;
        }

        const searchable = [
          resource.title,
          resource.description ?? "",
          resource.originalFileName ?? "",
        ]
          .join(" ")
          .toLocaleLowerCase(
            locale === "de" ? "de-DE" : "tr-TR",
          );

        return searchable.includes(normalizedSearch);
      })
      .sort((first, second) => {
        const firstScore =
          first.subjectArea === mappingSubject
            ? 0
            : first.subjectArea === "general"
              ? 1
              : 2;

        const secondScore =
          second.subjectArea === mappingSubject
            ? 0
            : second.subjectArea === "general"
              ? 1
              : 2;

        if (firstScore !== secondScore) {
          return firstScore - secondScore;
        }

        return first.title.localeCompare(
          second.title,
          locale === "de" ? "de" : "tr",
        );
      });
  }, [
    category,
    locale,
    mappingSubject,
    search,
    selectableResources,
  ]);

  const resourceById = useMemo(
    () =>
      new Map(
        resources.map((resource) => [
          resource.id,
          resource,
        ]),
      ),
    [resources],
  );

  const currentLinks = useMemo(
    () =>
      links
        .filter(
          (link) =>
            link.curriculumWeekId === selectedWeekId,
        )
        .sort((first, second) => {
          if (first.subjectArea !== second.subjectArea) {
            return first.subjectArea.localeCompare(
              second.subjectArea,
            );
          }

          return first.sortOrder - second.sortOrder;
        }),
    [links, selectedWeekId],
  );

  if (weeks.length === 0) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-6 text-sm font-semibold text-slate-600">
        {t.noWeek}
      </div>
    );
  }

  return (
    <div
      id="resource-mapping"
      className="space-y-6 scroll-mt-24"
    >
      <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <label className="block">
          <span className="text-xs font-black tracking-[0.1em] text-[#264253]">
            {t.week}
          </span>

          <select
            value={selectedWeekId}
            onChange={(event) =>
              setSelectedWeekId(event.target.value)
            }
            className="mt-2 min-h-12 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-bold text-slate-950 outline-none transition focus:border-[#264253] focus:ring-4 focus:ring-[#264253]/10"
          >
            <option value="">
              {t.weekPlaceholder}
            </option>

            {weeks.map((week) => (
              <option
                key={week.id}
                value={week.id}
              >
                {week.weekNumber}. {t.week} —{" "}
                {week.mainTheme}
              </option>
            ))}
          </select>
        </label>

        {selectedWeek && (
          <div className="mt-4 rounded-2xl border border-[#264253]/15 bg-[#edf4f7] p-4">
            <p className="text-xs font-black tracking-[0.1em] text-[#264253]">
              {selectedWeek.weekNumber}. {t.week}
            </p>
            <p className="mt-1 text-lg font-black text-slate-950">
              {selectedWeek.mainTheme}
            </p>
          </div>
        )}
      </section>

      {selectedWeek && (
        <>
          <section className="rounded-3xl border border-blue-200 bg-white p-5 shadow-sm sm:p-6">
            <div>
              <p className="text-xs font-black tracking-[0.12em] text-blue-700">
                {t.visibleResources.toUpperCase()}
              </p>
              <h2 className="mt-1 text-xl font-black text-slate-950">
                {t.mappingTitle}
              </h2>
              <p className="mt-2 max-w-4xl text-sm font-semibold leading-6 text-slate-600">
                {t.mappingDescription}
              </p>
            </div>

            {selectableResources.length === 0 ? (
              <div className="mt-5 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm font-semibold text-amber-900">
                {t.noResources}
              </div>
            ) : (
              <>
                <div className="mt-5 grid gap-4 lg:grid-cols-2">
                  <label className="block">
                    <span className="text-xs font-black tracking-[0.08em] text-slate-600">
                      {t.search}
                    </span>
                    <input
                      type="search"
                      value={search}
                      onChange={(event) =>
                        setSearch(event.target.value)
                      }
                      placeholder={t.searchPlaceholder}
                      className="mt-2 min-h-12 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-semibold text-slate-950 outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-100"
                    />
                  </label>

                  <label className="block">
                    <span className="text-xs font-black tracking-[0.08em] text-slate-600">
                      {t.category}
                    </span>
                    <select
                      value={category}
                      onChange={(event) =>
                        setCategory(event.target.value)
                      }
                      className="mt-2 min-h-12 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-semibold text-slate-950 outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-100"
                    >
                      <option value="all">
                        {t.allCategories}
                      </option>

                      {categories.map((item) => (
                        <option
                          key={item}
                          value={item}
                        >
                          {categoryLabel(item)}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <form
                  action={addCurriculumWeekResourceLink}
                  className="mt-5 grid gap-4 rounded-2xl border border-blue-200 bg-blue-50/60 p-4 sm:p-5"
                >
                  <input
                    type="hidden"
                    name="programId"
                    value={programId}
                  />
                  <input
                    type="hidden"
                    name="weekId"
                    value={selectedWeek.id}
                  />

                  <div className="grid gap-4 lg:grid-cols-2">
                    <label className="block">
                      <span className="text-xs font-black tracking-[0.08em] text-slate-600">
                        {t.subject}
                      </span>

                      <select
                        name="subjectArea"
                        value={mappingSubject}
                        onChange={(event) =>
                          setMappingSubject(
                            event.target.value as typeof mappingSubject,
                          )
                        }
                        className="mt-2 min-h-12 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-bold text-slate-950 outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-100"
                      >
                        {SUBJECT_AREAS.map((subject) => (
                          <option
                            key={subject}
                            value={subject}
                          >
                            {t.subjects[subject]}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="block">
                      <span className="text-xs font-black tracking-[0.08em] text-slate-600">
                        {t.sortOrder}
                      </span>

                      <input
                        type="number"
                        name="sortOrder"
                        min={0}
                        max={999}
                        defaultValue={10}
                        required
                        className="mt-2 min-h-12 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-bold text-slate-950 outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-100"
                      />
                    </label>
                  </div>

                  <label className="block">
                    <span className="text-xs font-black tracking-[0.08em] text-slate-600">
                      {t.resource}
                    </span>

                    <select
                      name="educationResourceId"
                      required
                      defaultValue=""
                      className="mt-2 min-h-12 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-semibold text-slate-950 outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-100"
                    >
                      <option value="" disabled>
                        {t.resourcePlaceholder}
                      </option>

                      {filteredResources.map(
                        (resource) => (
                          <option
                            key={resource.id}
                            value={resource.id}
                          >
                            {resource.title} ·{" "}
                            {categoryLabel(
                              resource.resourceCategory,
                            )}{" "}
                            ·{" "}
                            {t.subjects[
                              resource.subjectArea as keyof typeof t.subjects
                            ] ??
                              resource.subjectArea}{" "}
                            · {ageLabel(resource, locale)}
                          </option>
                        ),
                      )}
                    </select>
                  </label>

                  <label className="block">
                    <span className="text-xs font-black tracking-[0.08em] text-slate-600">
                      {t.note}
                    </span>
                    <textarea
                      name="usageNote"
                      rows={3}
                      maxLength={1500}
                      placeholder={t.notePlaceholder}
                      className="mt-2 w-full resize-y rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-semibold leading-6 text-slate-950 outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-100"
                    />
                  </label>

                  <div className="flex justify-end">
                    <SubmitButton
                      pendingText={t.adding}
                      disabled={
                        filteredResources.length === 0
                      }
                    >
                      {t.add}
                    </SubmitButton>
                  </div>
                </form>
              </>
            )}
          </section>

          <section className="rounded-3xl border border-emerald-200 bg-white p-5 shadow-sm sm:p-6">
            <p className="text-xs font-black tracking-[0.12em] text-emerald-700">
              {t.linkedTitle.toUpperCase()}
            </p>
            <h2 className="mt-1 text-xl font-black text-slate-950">
              {selectedWeek.weekNumber}. {t.week} ·{" "}
              {selectedWeek.mainTheme}
            </h2>
            <p className="mt-2 max-w-4xl text-sm font-semibold leading-6 text-slate-600">
              {t.linkedDescription}
            </p>

            {currentLinks.length === 0 ? (
              <div className="mt-5 rounded-2xl border border-slate-200 bg-slate-50 p-5 text-sm font-semibold text-slate-600">
                {t.noLinks}
              </div>
            ) : (
              <div className="mt-5 grid gap-4">
                {currentLinks.map((link) => {
                  const resource =
                    resourceById.get(
                      link.educationResourceId,
                    ) ?? null;

                  return (
                    <article
                      key={link.id}
                      className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 sm:p-5"
                    >
                      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="inline-flex rounded-full border border-[#264253]/15 bg-[#edf4f7] px-2.5 py-1 text-[11px] font-black text-[#264253]">
                              {t.subjects[
                                link.subjectArea as keyof typeof t.subjects
                              ] ?? link.subjectArea}
                            </span>

                            {resource &&
                              !resource.selectable && (
                                <span className="inline-flex rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-black text-amber-800">
                                  !
                                </span>
                              )}
                          </div>

                          <h3 className="mt-3 break-words text-lg font-black text-slate-950">
                            {resource?.title ??
                              link.educationResourceId}
                          </h3>

                          {resource && (
                            <div className="mt-2 flex flex-wrap gap-2 text-xs font-semibold text-slate-500">
                              <span>
                                {categoryLabel(
                                  resource.resourceCategory,
                                )}
                              </span>
                              <span>·</span>
                              <span>
                                {t.sourceSubject}:{" "}
                                {t.subjects[
                                  resource.subjectArea as keyof typeof t.subjects
                                ] ??
                                  resource.subjectArea}
                              </span>
                              <span>·</span>
                              <span>
                                {t.age}:{" "}
                                {ageLabel(
                                  resource,
                                  locale,
                                )}
                              </span>
                            </div>
                          )}

                          {resource &&
                            !resource.selectable && (
                              <p className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs font-semibold leading-5 text-amber-900">
                                {t.unavailable}
                              </p>
                            )}
                        </div>
                      </div>

                      <form
                        action={
                          updateCurriculumWeekResourceLink
                        }
                        className="mt-4 grid gap-4 border-t border-slate-200 pt-4"
                      >
                        <input
                          type="hidden"
                          name="programId"
                          value={programId}
                        />
                        <input
                          type="hidden"
                          name="weekId"
                          value={selectedWeek.id}
                        />
                        <input
                          type="hidden"
                          name="linkId"
                          value={link.id}
                        />

                        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_10rem]">
                          <label className="block">
                            <span className="text-xs font-black tracking-[0.08em] text-slate-600">
                              {t.subject}
                            </span>
                            <select
                              name="subjectArea"
                              defaultValue={
                                link.subjectArea
                              }
                              className="mt-2 min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-bold text-slate-950"
                            >
                              {SUBJECT_AREAS.map(
                                (subject) => (
                                  <option
                                    key={subject}
                                    value={subject}
                                  >
                                    {
                                      t.subjects[
                                        subject
                                      ]
                                    }
                                  </option>
                                ),
                              )}
                            </select>
                          </label>

                          <label className="block">
                            <span className="text-xs font-black tracking-[0.08em] text-slate-600">
                              {t.sortOrder}
                            </span>
                            <input
                              type="number"
                              name="sortOrder"
                              min={0}
                              max={999}
                              required
                              defaultValue={
                                link.sortOrder
                              }
                              className="mt-2 min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-bold text-slate-950"
                            />
                          </label>
                        </div>

                        <label className="block">
                          <span className="text-xs font-black tracking-[0.08em] text-slate-600">
                            {t.note}
                          </span>
                          <textarea
                            name="usageNote"
                            rows={2}
                            maxLength={1500}
                            defaultValue={
                              link.usageNote ?? ""
                            }
                            placeholder={
                              t.notePlaceholder
                            }
                            className="mt-2 w-full resize-y rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm font-semibold leading-6 text-slate-950"
                          />
                        </label>

                        <div className="flex justify-end">
                          <SubmitButton
                            pendingText={t.saving}
                            variant="secondary"
                          >
                            {t.save}
                          </SubmitButton>
                        </div>
                      </form>

                      <form
                        action={
                          removeCurriculumWeekResourceLink
                        }
                        className="mt-3 flex justify-end"
                      >
                        <input
                          type="hidden"
                          name="programId"
                          value={programId}
                        />
                        <input
                          type="hidden"
                          name="weekId"
                          value={selectedWeek.id}
                        />
                        <input
                          type="hidden"
                          name="linkId"
                          value={link.id}
                        />

                        <SubmitButton
                          pendingText={t.removing}
                          variant="danger"
                        >
                          {t.remove}
                        </SubmitButton>
                      </form>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}