"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  addClassCurriculumResourceLink,
  removeClassCurriculumResourceLink,
  updateClassCurriculumResourceLink,
} from "@/app/siniflar/[id]/mufredat/[weekId]/ders-hazirligi/class-resource-actions";
import SubmitButton from "@/components/ui/SubmitButton";
import ToastNotification from "@/components/ui/ToastNotification";
import type {
  CurriculumLibraryResourceView,
  CurriculumResourceLinkView,
} from "@/lib/curriculum/class-resource-links";

type AppLocale = "tr" | "de";

type Props = {
  locale: AppLocale;
  classId: string;
  weekId: string;
  globalResources: CurriculumResourceLinkView[];
  classResources: CurriculumResourceLinkView[];
  selectableResources: CurriculumLibraryResourceView[];
  loadError: boolean;
  resourceStatus: string | null;
  notice: string | null;
  selectedResourceId: string | null;
};

const SUBJECT_AREAS = [
  "general",
  "itikat",
  "siyer",
  "ahlak",
  "ibadet",
] as const;

type SubjectArea = (typeof SUBJECT_AREAS)[number];

const copy = {
  tr: {
    global: {
      eyebrow: "KUBIFO ÖNERİLEN KAYNAKLAR",
      title: "Bu haftanın ortak kaynakları",
      description:
        "Yönetim tarafından bu müfredat haftası için belirlenen kaynaklar. Aynı müfredatı kullanan ilgili sınıflarda ortak görünür.",
      empty:
        "Bu hafta için yönetim tarafından henüz ortak kaynak önerilmedi.",
      readOnly: "KUBIFO önerisi",
    },
    classResources: {
      eyebrow: "SINIFIM İÇİN KAYNAKLAR",
      title: "Bu sınıfa özel kaynaklar",
      description:
        "Bu sınıfa atanmış öğretmenler ve yöneticiler bu hafta için kaynak seçebilir, kullanım notunu değiştirebilir veya bağlantıyı kaldırabilir.",
      empty:
        "Bu sınıfın bu haftasına henüz Kaynak Kütüphanesi'nden materyal bağlanmadı.",
      addTitle: "Kaynak Kütüphanesinden ekle",
      addDescription:
        "Kendi aktif kaynaklarını veya KUBIFO'nun onaylı ortak kaynaklarını bu sınıf haftasına bağlayabilirsin.",
      library: "Kaynak Kütüphanesini Aç",
      newResource: "Yeni Kaynak Oluştur",
      noSelectable:
        "Şu anda bağlanabilecek kaynak bulunmuyor. Önce Kaynak Kütüphanesi'nde kendi kaynağını oluşturabilirsin.",
    },
    form: {
      resource: "Kaynak",
      resourcePlaceholder: "Kaynak seç",
      subject: "Bu haftadaki kullanım alanı",
      note: "Kullanım notu",
      notePlaceholder:
        "Örn. Dersin ikinci bölümünde grup çalışması olarak kullan.",
      sortOrder: "Sıra",
      add: "Sınıfa Ekle",
      adding: "Ekleniyor...",
      edit: "Düzenle",
      cancel: "Vazgeç",
      save: "Değişiklikleri Kaydet",
      saving: "Kaydediliyor...",
      remove: "Bağlantıyı Kaldır",
      removing: "Kaldırılıyor...",
    },
    resource: {
      open: "Kaynağı Aç",
      owner: "Kaynak sahibi",
      age: "Yaş",
      personal: "Kişisel kaynak",
      central: "KUBIFO ortak kaynağı",
      inactive: "Kaynak şu anda aktif değil.",
    },
    subjects: {
      general: "GENEL",
      itikat: "İTİKAT",
      siyer: "SİYER",
      ahlak: "AHLAK",
      ibadet: "İBADET",
    },
    types: {
      image: "Resim",
      word: "Word",
      excel: "Excel",
      pdf: "PDF",
      presentation: "Sunum",
      video: "Video",
      website: "Web sitesi",
      youtube: "YouTube",
      other: "Dosya",
    },
    categories: {
      lesson_plan: "Ders planı",
      worksheet: "Çalışma kağıdı",
      game: "Oyun",
      visual: "Görsel",
      video: "Video",
      teacher_guide: "Öğretmen rehberi",
      classroom_material: "Sınıf materyali",
      family_activity: "Aile etkinliği",
      other: "Diğer",
    },
    toast: {
      successTitle: "Kaynak bağlantısı güncellendi",
      errorTitle: "İşlem tamamlanamadı",
      messages: {
        created:
          "Yeni kaynak oluşturuldu. Kullanım alanını kontrol edip sınıfa ekleyebilirsin.",
        linked:
          "Kaynak bu sınıfın müfredat haftasına bağlandı.",
        updated:
          "Sınıfa özel kaynak bilgileri güncellendi.",
        removed:
          "Kaynak bağlantısı bu sınıftan kaldırıldı.",
        "invalid-subject":
          "Seçilen ders alanı geçerli değil.",
        "note-too-long":
          "Kullanım notu en fazla 1500 karakter olabilir.",
        "invalid-sort-order":
          "Sıra değeri 0 ile 999 arasında olmalıdır.",
        "context-missing":
          "Sınıf, müfredat ataması veya hafta bulunamadı.",
        "resource-not-found":
          "Seçilen kaynak bulunamadı.",
        "resource-not-allowed":
          "Bu kaynağı ilgili sınıfa bağlama yetkin bulunmuyor.",
        "already-linked":
          "Bu kaynak aynı hafta ve ders alanına zaten bağlı.",
        "mapping-not-found":
          "Sınıfa ait kaynak bağlantısı bulunamadı.",
        "save-failed":
          "Kaynak sınıfa bağlanamadı.",
        "update-failed":
          "Kaynak bağlantısı güncellenemedi.",
        "remove-failed":
          "Kaynak bağlantısı kaldırılamadı.",
      },
    },
    loadError:
      "Kaynak bilgilerinin bir bölümü alınamadı. Sayfayı yenileyip tekrar deneyebilirsin.",
  },
  de: {
    global: {
      eyebrow: "VON KUBIFO EMPFOHLENE MATERIALIEN",
      title: "Gemeinsame Materialien dieser Woche",
      description:
        "Von der Verwaltung für diese Lehrplanwoche festgelegte Materialien. Sie werden in den betreffenden Klassen desselben Lehrplans gemeinsam angezeigt.",
      empty:
        "Für diese Woche wurden noch keine gemeinsamen Materialien empfohlen.",
      readOnly: "KUBIFO-Empfehlung",
    },
    classResources: {
      eyebrow: "MATERIALIEN FÜR MEINE KLASSE",
      title: "Klassenspezifische Materialien",
      description:
        "Zugeordnete Lehrkräfte und Administratoren können Materialien auswählen, Nutzungshinweise ändern oder die Zuordnung entfernen.",
      empty:
        "Für diese Klasse wurden in dieser Woche noch keine Materialien aus der Materialbibliothek verknüpft.",
      addTitle: "Aus der Materialbibliothek hinzufügen",
      addDescription:
        "Du kannst eigene aktive Materialien oder freigegebene gemeinsame KUBIFO-Materialien mit dieser Klassenwoche verknüpfen.",
      library: "Materialbibliothek öffnen",
      newResource: "Neues Material erstellen",
      noSelectable:
        "Derzeit steht kein Material zur Auswahl. Du kannst zuerst ein eigenes Material in der Materialbibliothek erstellen.",
    },
    form: {
      resource: "Material",
      resourcePlaceholder: "Material auswählen",
      subject: "Einsatzbereich in dieser Woche",
      note: "Nutzungshinweis",
      notePlaceholder:
        "z. B. im zweiten Unterrichtsteil als Gruppenarbeit einsetzen.",
      sortOrder: "Reihenfolge",
      add: "Zur Klasse hinzufügen",
      adding: "Wird hinzugefügt...",
      edit: "Bearbeiten",
      cancel: "Abbrechen",
      save: "Änderungen speichern",
      saving: "Wird gespeichert...",
      remove: "Zuordnung entfernen",
      removing: "Wird entfernt...",
    },
    resource: {
      open: "Material öffnen",
      owner: "Eigentümer",
      age: "Alter",
      personal: "Persönliches Material",
      central: "Gemeinsames KUBIFO-Material",
      inactive: "Dieses Material ist derzeit nicht aktiv.",
    },
    subjects: {
      general: "ALLGEMEIN",
      itikat: "GLAUBENSLEHRE",
      siyer: "SIYER",
      ahlak: "ETHIK",
      ibadet: "GOTTESDIENST",
    },
    types: {
      image: "Bild",
      word: "Word",
      excel: "Excel",
      pdf: "PDF",
      presentation: "Präsentation",
      video: "Video",
      website: "Webseite",
      youtube: "YouTube",
      other: "Datei",
    },
    categories: {
      lesson_plan: "Unterrichtsplan",
      worksheet: "Arbeitsblatt",
      game: "Spiel",
      visual: "Visualisierung",
      video: "Video",
      teacher_guide: "Lehrkraft-Leitfaden",
      classroom_material: "Unterrichtsmaterial",
      family_activity: "Familienaktivität",
      other: "Sonstiges",
    },
    toast: {
      successTitle: "Materialzuordnung aktualisiert",
      errorTitle: "Vorgang fehlgeschlagen",
      messages: {
        created:
          "Das neue Material wurde erstellt. Prüfe den Einsatzbereich und füge es der Klasse hinzu.",
        linked:
          "Das Material wurde mit dieser Klassenwoche verknüpft.",
        updated:
          "Die klassenspezifische Materialzuordnung wurde aktualisiert.",
        removed:
          "Die Materialzuordnung wurde aus dieser Klasse entfernt.",
        "invalid-subject":
          "Der gewählte Unterrichtsbereich ist ungültig.",
        "note-too-long":
          "Der Nutzungshinweis darf höchstens 1500 Zeichen lang sein.",
        "invalid-sort-order":
          "Die Reihenfolge muss zwischen 0 und 999 liegen.",
        "context-missing":
          "Klasse, Lehrplanzuweisung oder Woche wurde nicht gefunden.",
        "resource-not-found":
          "Das gewählte Material wurde nicht gefunden.",
        "resource-not-allowed":
          "Du darfst dieses Material nicht mit der Klasse verknüpfen.",
        "already-linked":
          "Dieses Material ist bereits mit demselben Bereich dieser Woche verknüpft.",
        "mapping-not-found":
          "Die Materialzuordnung dieser Klasse wurde nicht gefunden.",
        "save-failed":
          "Das Material konnte nicht mit der Klasse verknüpft werden.",
        "update-failed":
          "Die Materialzuordnung konnte nicht aktualisiert werden.",
        "remove-failed":
          "Die Materialzuordnung konnte nicht entfernt werden.",
      },
    },
    loadError:
      "Ein Teil der Materialdaten konnte nicht geladen werden. Bitte lade die Seite erneut.",
  },
} as const;

function isSubjectArea(
  value: string,
): value is SubjectArea {
  return SUBJECT_AREAS.includes(
    value as SubjectArea,
  );
}

function getSubjectLabel(
  locale: AppLocale,
  value: string,
) {
  if (!isSubjectArea(value)) {
    return value;
  }

  return copy[locale].subjects[value];
}

function ResourceMeta({
  locale,
  resource,
}: {
  locale: AppLocale;
  resource: CurriculumLibraryResourceView;
}) {
  const t = copy[locale];

  return (
    <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-semibold text-slate-500">
      <span>
        {t.types[resource.resourceType] ??
          resource.resourceType}
      </span>

      <span aria-hidden="true">·</span>

      <span>
        {t.categories[
          resource.resourceCategory
        ] ?? resource.resourceCategory}
      </span>

      {resource.ageLabel && (
        <>
          <span aria-hidden="true">
            ·
          </span>
          <span>
            {t.resource.age}:{" "}
            {resource.ageLabel}
          </span>
        </>
      )}

      {resource.ownerName && (
        <>
          <span aria-hidden="true">
            ·
          </span>
          <span>
            {t.resource.owner}:{" "}
            {resource.ownerName}
          </span>
        </>
      )}
    </div>
  );
}

function ResourceCard({
  locale,
  link,
  readOnly,
  classId,
  weekId,
}: {
  locale: AppLocale;
  link: CurriculumResourceLinkView;
  readOnly: boolean;
  classId: string;
  weekId: string;
}) {
  const t = copy[locale];
  const resource = link.resource;

  const [isEditing, setIsEditing] =
    useState(false);

  return (
    <article className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap gap-2">
            <span className="inline-flex rounded-full border border-[#264253]/15 bg-[#edf4f7] px-2.5 py-1 text-[11px] font-black text-[#264253]">
              {getSubjectLabel(
                locale,
                link.subjectArea,
              )}
            </span>

            <span
              className={`inline-flex rounded-full border px-2.5 py-1 text-[11px] font-black ${
                resource.visibility ===
                "central"
                  ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                  : "border-violet-200 bg-violet-50 text-violet-800"
              }`}
            >
              {resource.visibility ===
              "central"
                ? t.resource.central
                : t.resource.personal}
            </span>

            {readOnly && (
              <span className="inline-flex rounded-full border border-blue-200 bg-blue-50 px-2.5 py-1 text-[11px] font-black text-blue-800">
                {t.global.readOnly}
              </span>
            )}
          </div>

          <h3 className="mt-3 break-words text-lg font-black text-slate-950">
            {resource.title}
          </h3>

          {resource.description && (
            <p className="mt-2 max-w-3xl text-sm font-semibold leading-6 text-slate-600">
              {resource.description}
            </p>
          )}

          <ResourceMeta
            locale={locale}
            resource={resource}
          />

          {link.usageNote && (
            <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-sm font-semibold leading-6 text-amber-950">
              {link.usageNote}
            </div>
          )}

          {!readOnly && (
            <div className="mt-3 flex flex-wrap gap-2">
              <span className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-bold text-slate-600">
                {t.form.sortOrder}:{" "}
                {link.sortOrder}
              </span>
            </div>
          )}

          {resource.status !==
            "active" && (
            <p className="mt-3 text-sm font-bold text-amber-700">
              {t.resource.inactive}
            </p>
          )}
        </div>

        {resource.openUrl && (
          <a
            href={resource.openUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-xl border border-blue-200 bg-blue-50 px-4 py-2.5 text-sm font-black text-blue-800 transition hover:bg-blue-100 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-100"
          >
            {t.resource.open} ↗
          </a>
        )}
      </div>

      {!readOnly &&
        !isEditing && (
          <div className="mt-4 flex flex-col gap-3 border-t border-slate-200 pt-4 sm:flex-row sm:items-center sm:justify-end">
            <button
              type="button"
              onClick={() =>
                setIsEditing(true)
              }
              className="inline-flex min-h-11 items-center justify-center rounded-xl border border-[#264253]/20 bg-white px-4 py-2.5 text-sm font-black text-[#264253] transition hover:bg-[#edf4f7] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#264253]/10"
            >
              {t.form.edit}
            </button>

            <form
              action={
                removeClassCurriculumResourceLink
              }
            >
              <input
                type="hidden"
                name="classId"
                value={classId}
              />

              <input
                type="hidden"
                name="weekId"
                value={weekId}
              />

              <input
                type="hidden"
                name="linkId"
                value={link.id}
              />

              <SubmitButton
                pendingText={
                  t.form.removing
                }
                variant="danger"
              >
                {t.form.remove}
              </SubmitButton>
            </form>
          </div>
        )}

      {!readOnly &&
        isEditing && (
          <form
            action={
              updateClassCurriculumResourceLink
            }
            className="mt-4 grid gap-4 border-t border-slate-200 pt-4"
          >
            <input
              type="hidden"
              name="classId"
              value={classId}
            />

            <input
              type="hidden"
              name="weekId"
              value={weekId}
            />

            <input
              type="hidden"
              name="linkId"
              value={link.id}
            />

            <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_10rem]">
              <label>
                <span className="text-xs font-black tracking-[0.08em] text-slate-600">
                  {t.form.subject}
                </span>

                <select
                  name="subjectArea"
                  defaultValue={
                    link.subjectArea
                  }
                  className="mt-2 min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-bold text-slate-950 outline-none focus:border-[#264253] focus:ring-4 focus:ring-[#264253]/10"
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

              <label>
                <span className="text-xs font-black tracking-[0.08em] text-slate-600">
                  {t.form.sortOrder}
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
                  className="mt-2 min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-bold text-slate-950 outline-none focus:border-[#264253] focus:ring-4 focus:ring-[#264253]/10"
                />
              </label>
            </div>

            <label>
              <span className="text-xs font-black tracking-[0.08em] text-slate-600">
                {t.form.note}
              </span>

              <textarea
                name="usageNote"
                rows={3}
                maxLength={1500}
                defaultValue={
                  link.usageNote ?? ""
                }
                placeholder={
                  t.form.notePlaceholder
                }
                className="mt-2 w-full resize-y rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm font-semibold leading-6 text-slate-950 outline-none focus:border-[#264253] focus:ring-4 focus:ring-[#264253]/10"
              />
            </label>

            <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() =>
                  setIsEditing(false)
                }
                className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-bold text-slate-700 transition hover:bg-slate-50"
              >
                {t.form.cancel}
              </button>

              <SubmitButton
                pendingText={
                  t.form.saving
                }
                variant="secondary"
              >
                {t.form.save}
              </SubmitButton>
            </div>
          </form>
        )}
    </article>
  );
}

export default function ClassCurriculumResourceWorkspace({
  locale,
  classId,
  weekId,
  globalResources,
  classResources,
  selectableResources,
  loadError,
  resourceStatus,
  notice,
  selectedResourceId,
}: Props) {
  const t = copy[locale];

  const returnedResource =
    selectedResourceId
      ? selectableResources.find(
          (resource) =>
            resource.id ===
            selectedResourceId,
        ) ?? null
      : null;

  const initialSubject =
    returnedResource &&
    isSubjectArea(
      returnedResource.subjectArea,
    )
      ? returnedResource.subjectArea
      : "general";

  const [
    selectedSubject,
    setSelectedSubject,
  ] = useState<SubjectArea>(
    initialSubject,
  );

  const resourcesForSelect =
    useMemo(
      () =>
        [...selectableResources].sort(
          (first, second) => {
            const firstScore =
              first.subjectArea ===
              selectedSubject
                ? 0
                : first.subjectArea ===
                    "general"
                  ? 1
                  : 2;

            const secondScore =
              second.subjectArea ===
              selectedSubject
                ? 0
                : second.subjectArea ===
                    "general"
                  ? 1
                  : 2;

            if (
              firstScore !==
              secondScore
            ) {
              return (
                firstScore -
                secondScore
              );
            }

            return first.title.localeCompare(
              second.title,
              locale === "de"
                ? "de"
                : "tr",
            );
          },
        ),
      [
        locale,
        selectableResources,
        selectedSubject,
      ],
    );

  const returnedResourceIsSelectable =
    Boolean(
      selectedResourceId &&
        resourcesForSelect.some(
          (resource) =>
            resource.id ===
            selectedResourceId,
        ),
    );

  const lessonPreparationReturnPath =
    `/siniflar/${classId}/mufredat/${weekId}/ders-hazirligi`;

  const createResourceHref =
    `/kaynaklar?scope=mine` +
    `&create=1` +
    `&returnTo=${encodeURIComponent(
      lessonPreparationReturnPath,
    )}`;

  const toastMessage =
    resourceStatus &&
    resourceStatus in
      t.toast.messages
      ? t.toast.messages[
          resourceStatus as keyof typeof t.toast.messages
        ]
      : null;

  const successStatus =
    resourceStatus === "created" ||
    resourceStatus === "linked" ||
    resourceStatus === "updated" ||
    resourceStatus === "removed";

  return (
    <div className="mb-6 space-y-6">
      {toastMessage && (
        <ToastNotification
          key={
            notice ??
            resourceStatus ??
            "resource-toast"
          }
          type={
            successStatus
              ? "success"
              : "error"
          }
          title={
            successStatus
              ? t.toast.successTitle
              : t.toast.errorTitle
          }
          description={
            toastMessage
          }
        />
      )}

      {loadError && (
        <div
          role="alert"
          className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm font-semibold leading-6 text-amber-900"
        >
          {t.loadError}
        </div>
      )}

      <section className="overflow-hidden rounded-3xl border border-blue-200 bg-gradient-to-br from-blue-50 via-white to-slate-50 shadow-sm">
        <div className="p-5 sm:p-6">
          <p className="text-xs font-black tracking-[0.14em] text-blue-700">
            {t.global.eyebrow}
          </p>

          <h2 className="mt-2 text-xl font-black text-slate-950 sm:text-2xl">
            {t.global.title}
          </h2>

          <p className="mt-2 max-w-4xl text-sm font-semibold leading-6 text-slate-600">
            {t.global.description}
          </p>

          {globalResources.length ===
          0 ? (
            <div className="mt-5 rounded-2xl border border-slate-200 bg-white/80 p-4 text-sm font-semibold text-slate-600">
              {t.global.empty}
            </div>
          ) : (
            <div className="mt-5 grid gap-4">
              {globalResources.map(
                (link) => (
                  <ResourceCard
                    key={link.id}
                    locale={locale}
                    link={link}
                    readOnly
                    classId={
                      classId
                    }
                    weekId={weekId}
                  />
                ),
              )}
            </div>
          )}
        </div>
      </section>

      <section
        id="class-library-resources"
        className="scroll-mt-24 overflow-hidden rounded-3xl border border-emerald-200 bg-white shadow-sm"
      >
        <div className="border-b border-emerald-100 bg-emerald-50/60 p-5 sm:p-6">
          <p className="text-xs font-black tracking-[0.14em] text-emerald-700">
            {
              t.classResources
                .eyebrow
            }
          </p>

          <h2 className="mt-2 text-xl font-black text-slate-950 sm:text-2xl">
            {
              t.classResources
                .title
            }
          </h2>

          <p className="mt-2 max-w-4xl text-sm font-semibold leading-6 text-slate-600">
            {
              t.classResources
                .description
            }
          </p>
        </div>

        <div className="p-5 sm:p-6">
          {classResources.length ===
          0 ? (
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm font-semibold text-slate-600">
              {
                t.classResources
                  .empty
              }
            </div>
          ) : (
            <div className="grid gap-4">
              {classResources.map(
                (link) => (
                  <ResourceCard
                    key={`${link.id}-${notice ?? "initial"}`}
                    locale={locale}
                    link={link}
                    readOnly={false}
                    classId={
                      classId
                    }
                    weekId={weekId}
                  />
                ),
              )}
            </div>
          )}

          <div className="mt-6 rounded-2xl border border-[#264253]/15 bg-[#f7fafb] p-4 sm:p-5">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
              <div>
                <h3 className="text-lg font-black text-slate-950">
                  {
                    t.classResources
                      .addTitle
                  }
                </h3>

                <p className="mt-1 max-w-3xl text-sm font-semibold leading-6 text-slate-600">
                  {
                    t.classResources
                      .addDescription
                  }
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                <Link
                  href="/kaynaklar?scope=mine"
                  className="inline-flex min-h-11 items-center justify-center rounded-xl border border-[#264253]/20 bg-white px-4 py-2.5 text-sm font-black text-[#264253] transition hover:bg-[#edf4f7] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#264253]/10"
                >
                  {
                    t.classResources
                      .library
                  }
                </Link>

                <Link
                  href={
                    createResourceHref
                  }
                  className="inline-flex min-h-11 items-center justify-center rounded-xl bg-[#264253] px-4 py-2.5 text-sm font-black text-white transition hover:bg-[#1d3542] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#264253]/15"
                >
                  +{" "}
                  {
                    t.classResources
                      .newResource
                  }
                </Link>
              </div>
            </div>

            {resourcesForSelect.length ===
            0 ? (
              <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm font-semibold leading-6 text-amber-900">
                {
                  t.classResources
                    .noSelectable
                }
              </div>
            ) : (
              <form
                action={
                  addClassCurriculumResourceLink
                }
                className="mt-5 grid gap-4"
              >
                <input
                  type="hidden"
                  name="classId"
                  value={classId}
                />

                <input
                  type="hidden"
                  name="weekId"
                  value={weekId}
                />

                <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_10rem]">
                  <label>
                    <span className="text-xs font-black tracking-[0.08em] text-slate-600">
                      {
                        t.form
                          .subject
                      }
                    </span>

                    <select
                      name="subjectArea"
                      value={
                        selectedSubject
                      }
                      onChange={(
                        event,
                      ) =>
                        setSelectedSubject(
                          event
                            .target
                            .value as SubjectArea,
                        )
                      }
                      className="mt-2 min-h-12 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-bold text-slate-950 outline-none transition focus:border-[#264253] focus:ring-4 focus:ring-[#264253]/10"
                    >
                      {SUBJECT_AREAS.map(
                        (
                          subject,
                        ) => (
                          <option
                            key={
                              subject
                            }
                            value={
                              subject
                            }
                          >
                            {
                              t
                                .subjects[
                                subject
                              ]
                            }
                          </option>
                        ),
                      )}
                    </select>
                  </label>

                  <label>
                    <span className="text-xs font-black tracking-[0.08em] text-slate-600">
                      {
                        t.form
                          .sortOrder
                      }
                    </span>

                    <input
                      type="number"
                      name="sortOrder"
                      min={0}
                      max={999}
                      required
                      defaultValue={10}
                      className="mt-2 min-h-12 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-bold text-slate-950 outline-none transition focus:border-[#264253] focus:ring-4 focus:ring-[#264253]/10"
                    />
                  </label>
                </div>

                <label>
                  <span className="text-xs font-black tracking-[0.08em] text-slate-600">
                    {
                      t.form
                        .resource
                    }
                  </span>

                  <select
                    name="educationResourceId"
                    required
                    defaultValue={
                      returnedResourceIsSelectable
                        ? selectedResourceId ??
                          ""
                        : ""
                    }
                    className="mt-2 min-h-12 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-semibold text-slate-950 outline-none transition focus:border-[#264253] focus:ring-4 focus:ring-[#264253]/10"
                  >
                    <option
                      value=""
                      disabled
                    >
                      {
                        t.form
                          .resourcePlaceholder
                      }
                    </option>

                    {resourcesForSelect.map(
                      (
                        resource,
                      ) => (
                        <option
                          key={
                            resource.id
                          }
                          value={
                            resource.id
                          }
                        >
                          {
                            resource.title
                          }{" "}
                          ·{" "}
                          {getSubjectLabel(
                            locale,
                            resource.subjectArea,
                          )}{" "}
                          ·{" "}
                          {resource.visibility ===
                          "central"
                            ? t
                                .resource
                                .central
                            : t
                                .resource
                                .personal}
                        </option>
                      ),
                    )}
                  </select>
                </label>

                <label>
                  <span className="text-xs font-black tracking-[0.08em] text-slate-600">
                    {t.form.note}
                  </span>

                  <textarea
                    name="usageNote"
                    rows={3}
                    maxLength={
                      1500
                    }
                    placeholder={
                      t.form
                        .notePlaceholder
                    }
                    className="mt-2 w-full resize-y rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-semibold leading-6 text-slate-950 outline-none transition focus:border-[#264253] focus:ring-4 focus:ring-[#264253]/10"
                  />
                </label>

                <div className="flex justify-end">
                  <SubmitButton
                    pendingText={
                      t.form
                        .adding
                    }
                  >
                    {
                      t.form
                        .add
                    }
                  </SubmitButton>
                </div>
              </form>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}