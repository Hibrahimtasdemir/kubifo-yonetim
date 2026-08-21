"use client";

import {
  useMemo,
  useRef,
  useState,
  useTransition,
  type FormEvent,
} from "react";
import { useRouter } from "next/navigation";
import {
  createEducationLinkResource,
  createEducationResourceUploadTicket,
  deleteEducationResource,
  finalizeEducationResourceUpload,
  reviewEducationResource,
  submitEducationResourceForApproval,
  updateEducationResource,
} from "@/app/kaynaklar/actions";
import {
  EDUCATION_RESOURCE_BUCKET,
  EDUCATION_RESOURCE_CATEGORIES,
  EDUCATION_RESOURCE_SUBJECT_AREAS,
  EDUCATION_RESOURCE_TYPES,
  MAX_EDUCATION_RESOURCE_BYTES,
  getAgeRangeLabel,
  type EducationResourceCategory,
  type EducationResourceSubjectArea,
  type EducationResourceType,
  type EducationResourceView,
} from "@/lib/education/resources";
import type { ResourceLibraryScope } from "@/lib/education/resource-library";
import { createClient } from "@/lib/supabase/client";
import ToastNotification from "@/components/ui/ToastNotification";

type AppLocale = "tr" | "de";

type Filters = {
  q: string;
  subject: EducationResourceSubjectArea | "all";
  category: EducationResourceCategory | "all";
  type: EducationResourceType | "all";
  age: string;
};

type Props = {
  locale: AppLocale;
  currentUserId: string;
  canManageOwn: boolean;
  canManageAll: boolean;
  canReview: boolean;
  activeScope: ResourceLibraryScope;
  initialItems: EducationResourceView[];
  loadError: boolean;
  initialFilters: Filters;
};

type ToastState = {
  id: number;
  type: "success" | "error" | "warning" | "info";
  title: string;
  description: string;
};

type EditorState =
  | { mode: "create"; resource: null }
  | { mode: "edit"; resource: EducationResourceView }
  | null;

const copy = {
  tr: {
    scopes: {
      all: "Tümü",
      central: "Ortak Kaynaklar",
      mine: "Kaynaklarım",
      pending: "Onay Bekleyenler",
    },
    actions: {
      add: "Kaynak Ekle",
      open: "Aç",
      edit: "Düzenle",
      submit: "Ortak Kütüphaneye Öner",
      delete: "Sil",
      approve: "Onayla",
      reject: "Reddet",
      clear: "Filtreleri Temizle",
      apply: "Filtrele",
      cancel: "Vazgeç",
      save: "Kaydet",
      create: "Kaynağı Oluştur",
      close: "Kapat",
    },
    filters: {
      search: "Kaynak ara",
      searchPlaceholder: "Başlık, açıklama veya kullanım notu...",
      subject: "Ders alanı",
      category: "Kategori",
      type: "Kaynak türü",
      age: "Yaş",
      all: "Tümü",
    },
    form: {
      newTitle: "Yeni Kaynak",
      editTitle: "Kaynağı Düzenle",
      intro:
        "Dosya yükleyebilir ya da web/YouTube bağlantısı ekleyebilirsin. Kaynak önce sana özel kaydedilir.",
      source: "Kaynak biçimi",
      file: "Dosya",
      link: "Bağlantı",
      website: "Web sitesi",
      youtube: "YouTube",
      title: "Başlık",
      description: "Açıklama",
      category: "Kategori",
      subject: "Ders alanı",
      ageMin: "En küçük yaş",
      ageMax: "En büyük yaş",
      usageNote: "Kullanım notu",
      tags: "Etiketler",
      tagsHint: "Virgülle ayır: namaz, oyun, grup çalışması",
      fileInput: "Dosya seç",
      fileHint: "PDF, Word, Excel, PowerPoint, görsel veya video · en fazla 25 MB",
      url: "Bağlantı",
      reviewNote: "Değerlendirme notu",
      reviewPlaceholder: "İsteğe bağlı açıklama...",
    },
    status: {
      private: "Kişisel",
      central: "Ortak",
      draft: "Taslak",
      pending: "Onay bekliyor",
      approved: "Onaylandı",
      rejected: "Reddedildi",
      inactive: "Pasif",
    },
    empty: {
      title: "Bu filtrelerde kaynak yok",
      description:
        "Filtreleri değiştir veya kendi materyalini ekleyerek kaynak kütüphanesini oluşturmaya başla.",
    },
    error: {
      load: "Kaynaklar yüklenirken bir sorun oluştu.",
      generic: "İşlem tamamlanamadı.",
    },
    success: {
      created: "Kaynak oluşturuldu.",
      updated: "Kaynak güncellendi.",
      submitted: "Kaynak onaya gönderildi.",
      approved: "Kaynak ortak kütüphaneye eklendi.",
      rejected: "Kaynak önerisi reddedildi.",
      deleted: "Kaynak silindi.",
    },
    labels: {
      owner: "Sahibi",
      allAges: "Tüm yaşlar",
      tags: "Etiketler",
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
    subjects: {
      general: "Genel",
      itikat: "İtikat",
      siyer: "Siyer",
      ahlak: "Ahlak",
      ibadet: "İbadet",
      quran: "Kur'an",
      tajweed: "Tecvid",
      turkish: "Türkçe",
    },
    types: {
      image: "Görsel",
      word: "Word",
      excel: "Excel",
      pdf: "PDF",
      presentation: "Sunum",
      video: "Video",
      website: "Web sitesi",
      youtube: "YouTube",
      other: "Dosya",
    },
  },
  de: {
    scopes: {
      all: "Alle",
      central: "Gemeinsame Materialien",
      mine: "Meine Materialien",
      pending: "Zur Freigabe",
    },
    actions: {
      add: "Material hinzufügen",
      open: "Öffnen",
      edit: "Bearbeiten",
      submit: "Für gemeinsame Bibliothek vorschlagen",
      delete: "Löschen",
      approve: "Freigeben",
      reject: "Ablehnen",
      clear: "Filter zurücksetzen",
      apply: "Filtern",
      cancel: "Abbrechen",
      save: "Speichern",
      create: "Material erstellen",
      close: "Schließen",
    },
    filters: {
      search: "Material suchen",
      searchPlaceholder: "Titel, Beschreibung oder Verwendungshinweis...",
      subject: "Fachbereich",
      category: "Kategorie",
      type: "Materialtyp",
      age: "Alter",
      all: "Alle",
    },
    form: {
      newTitle: "Neues Material",
      editTitle: "Material bearbeiten",
      intro:
        "Datei hochladen oder Web-/YouTube-Link hinzufügen. Das Material wird zunächst privat gespeichert.",
      source: "Quelle",
      file: "Datei",
      link: "Link",
      website: "Webseite",
      youtube: "YouTube",
      title: "Titel",
      description: "Beschreibung",
      category: "Kategorie",
      subject: "Fachbereich",
      ageMin: "Mindestalter",
      ageMax: "Höchstalter",
      usageNote: "Verwendungshinweis",
      tags: "Tags",
      tagsHint: "Mit Kommas trennen: Gebet, Spiel, Gruppenarbeit",
      fileInput: "Datei auswählen",
      fileHint: "PDF, Word, Excel, PowerPoint, Bild oder Video · max. 25 MB",
      url: "Link",
      reviewNote: "Prüfnotiz",
      reviewPlaceholder: "Optionale Begründung...",
    },
    status: {
      private: "Privat",
      central: "Gemeinsam",
      draft: "Entwurf",
      pending: "Freigabe ausstehend",
      approved: "Freigegeben",
      rejected: "Abgelehnt",
      inactive: "Inaktiv",
    },
    empty: {
      title: "Keine Materialien für diese Filter",
      description:
        "Filter ändern oder ein eigenes Material hinzufügen.",
    },
    error: {
      load: "Materialien konnten nicht geladen werden.",
      generic: "Vorgang konnte nicht abgeschlossen werden.",
    },
    success: {
      created: "Material wurde erstellt.",
      updated: "Material wurde aktualisiert.",
      submitted: "Material wurde zur Freigabe eingereicht.",
      approved: "Material wurde zur gemeinsamen Bibliothek hinzugefügt.",
      rejected: "Materialvorschlag wurde abgelehnt.",
      deleted: "Material wurde gelöscht.",
    },
    labels: {
      owner: "Besitzer",
      allAges: "Alle Altersgruppen",
      tags: "Tags",
    },
    categories: {
      lesson_plan: "Unterrichtsplan",
      worksheet: "Arbeitsblatt",
      game: "Spiel",
      visual: "Visualisierung",
      video: "Video",
      teacher_guide: "Lehrkraft-Leitfaden",
      classroom_material: "Klassenmaterial",
      family_activity: "Familienaktivität",
      other: "Sonstiges",
    },
    subjects: {
      general: "Allgemein",
      itikat: "Glaubenslehre",
      siyer: "Sira",
      ahlak: "Ethik",
      ibadet: "Gottesdienst",
      quran: "Koran",
      tajweed: "Tadschwid",
      turkish: "Türkisch",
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
  },
} as const;

function badgeClass(resource: EducationResourceView) {
  if (resource.status === "inactive") {
    return "border-slate-200 bg-slate-100 text-slate-600";
  }
  if (resource.approvalStatus === "pending") {
    return "border-amber-200 bg-amber-50 text-amber-700";
  }
  if (resource.approvalStatus === "rejected") {
    return "border-red-200 bg-red-50 text-red-700";
  }
  if (resource.visibility === "central") {
    return "border-emerald-200 bg-emerald-50 text-emerald-700";
  }
  return "border-violet-200 bg-violet-50 text-violet-700";
}

function cardClass(resource: EducationResourceView) {
  if (resource.status === "inactive") {
    return "border-slate-200 bg-slate-50";
  }
  if (resource.approvalStatus === "pending") {
    return "border-amber-200 bg-amber-50/50";
  }
  if (resource.approvalStatus === "rejected") {
    return "border-red-200 bg-red-50/40";
  }
  if (resource.visibility === "central") {
    return "border-emerald-200 bg-emerald-50/30";
  }
  return "border-violet-200 bg-violet-50/30";
}

export default function ResourceLibraryWorkspace({
  locale,
  currentUserId,
  canManageOwn,
  canManageAll,
  canReview,
  activeScope,
  initialItems,
  loadError,
  initialFilters,
}: Props) {
  const t = copy[locale];
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const toastIdRef = useRef(0);

  const [editor, setEditor] = useState<EditorState>(null);
  const [sourceMode, setSourceMode] = useState<"file" | "link">("file");
  const [linkType, setLinkType] = useState<"website" | "youtube">("website");
  const [toast, setToast] = useState<ToastState | null>(null);
  const [reviewing, setReviewing] = useState<EducationResourceView | null>(null);
  const [reviewNote, setReviewNote] = useState("");
  const [isPending, startTransition] = useTransition();

  const scopes = useMemo(() => {
    const result: ResourceLibraryScope[] = ["all", "central", "mine"];
    if (canReview) result.push("pending");
    return result;
  }, [canReview]);

  function showToast(
    type: ToastState["type"],
    description: string,
  ) {
    toastIdRef.current += 1;

    setToast({
      id: toastIdRef.current,
      type,
      title:
        type === "success"
          ? locale === "de"
            ? "Erledigt"
            : "İşlem tamamlandı"
          : locale === "de"
            ? "Fehler"
            : "İşlem tamamlanamadı",
      description,
    });
  }

  function navigateWith(params: URLSearchParams) {
    const query = params.toString();
    router.push(query ? `/kaynaklar?${query}` : "/kaynaklar");
  }

  function switchScope(scope: ResourceLibraryScope) {
    const params = new URLSearchParams(window.location.search);
    params.set("scope", scope);
    navigateWith(params);
  }

  function clearFilters() {
    const params = new URLSearchParams();
    params.set("scope", activeScope);
    navigateWith(params);
  }

  async function handleEditorSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);

    const common = {
      title: String(form.get("title") ?? ""),
      description: String(form.get("description") ?? ""),
      resourceCategory: String(form.get("resourceCategory") ?? ""),
      subjectArea: String(form.get("subjectArea") ?? ""),
      ageMin: form.get("ageMin")
        ? Number(form.get("ageMin"))
        : null,
      ageMax: form.get("ageMax")
        ? Number(form.get("ageMax"))
        : null,
      usageNote: String(form.get("usageNote") ?? ""),
      tags: String(form.get("tags") ?? "")
        .split(",")
        .map((value) => value.trim())
        .filter(Boolean),
    };

    startTransition(async () => {
      if (editor?.mode === "edit") {
        const result = await updateEducationResource(
          editor.resource.id,
          common,
        );

        if (!result.ok) {
          showToast("error", `${t.error.generic} (${result.code})`);
          return;
        }

        setEditor(null);
        showToast("success", t.success.updated);
        router.refresh();
        return;
      }

      if (sourceMode === "link") {
        const result = await createEducationLinkResource({
          ...common,
          resourceType: linkType,
          externalUrl: String(form.get("externalUrl") ?? ""),
        });

        if (!result.ok) {
          showToast("error", `${t.error.generic} (${result.code})`);
          return;
        }

        setEditor(null);
        showToast("success", t.success.created);
        router.refresh();
        return;
      }

      const file = fileInputRef.current?.files?.[0];

      if (!file) {
        showToast(
          "error",
          locale === "de" ? "Bitte eine Datei auswählen." : "Lütfen bir dosya seç.",
        );
        return;
      }

      if (file.size > MAX_EDUCATION_RESOURCE_BYTES) {
        showToast(
          "error",
          locale === "de"
            ? "Die Datei ist größer als 25 MB."
            : "Dosya 25 MB sınırını aşıyor.",
        );
        return;
      }

      const ticket = await createEducationResourceUploadTicket({
        fileName: file.name,
        mimeType: file.type,
        fileSizeBytes: file.size,
      });

      if (!ticket.ok) {
        showToast("error", `${t.error.generic} (${ticket.code})`);
        return;
      }

      const supabase = createClient();
      const upload = await supabase.storage
        .from(EDUCATION_RESOURCE_BUCKET)
        .uploadToSignedUrl(ticket.path, ticket.token, file, {
          contentType: ticket.contentType,
          upsert: false,
        });

      if (upload.error) {
        showToast(
          "error",
          locale === "de"
            ? "Datei konnte nicht hochgeladen werden."
            : "Dosya yüklenemedi.",
        );
        return;
      }

      const result = await finalizeEducationResourceUpload({
        ...common,
        storagePath: ticket.path,
        originalFileName: file.name,
        mimeType: ticket.contentType,
        fileSizeBytes: file.size,
      });

      if (!result.ok) {
        showToast("error", `${t.error.generic} (${result.code})`);
        return;
      }

      setEditor(null);
      showToast("success", t.success.created);
      router.refresh();
    });
  }

  function mutate(
    operation: () => Promise<{ ok: true } | { ok: false; code: string }>,
    successMessage: string,
  ) {
    startTransition(async () => {
      const result = await operation();

      if (!result.ok) {
        showToast("error", `${t.error.generic} (${result.code})`);
        return;
      }

      showToast("success", successMessage);
      router.refresh();
    });
  }

  function openHref(resource: EducationResourceView) {
    return resource.externalUrl ?? resource.signedUrl;
  }

  return (
    <>
      {toast && (
        <ToastNotification
          key={toast.id}
          type={toast.type}
          title={toast.title}
          description={toast.description}
        />
      )}

      <section className="rounded-3xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
          <div className="flex min-w-0 flex-wrap gap-2">
            {scopes.map((scope) => (
              <button
                key={scope}
                type="button"
                onClick={() => switchScope(scope)}
                className={`rounded-xl border px-3.5 py-2 text-sm font-bold transition ${
                  activeScope === scope
                    ? "border-[#264253] bg-[#264253] text-white"
                    : "border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50"
                }`}
              >
                {t.scopes[scope]}
              </button>
            ))}
          </div>

          {canManageOwn && (
            <button
              type="button"
              onClick={() => {
                setSourceMode("file");
                setEditor({ mode: "create", resource: null });
              }}
              className="w-full rounded-xl bg-[#264253] px-4 py-2.5 text-sm font-black text-white shadow-sm transition hover:bg-[#1f3644] sm:w-auto"
            >
              + {t.actions.add}
            </button>
          )}
        </div>

        <form
          action="/kaynaklar"
          method="get"
          className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6"
        >
          <input type="hidden" name="scope" value={activeScope} />

          <label className="sm:col-span-2 lg:col-span-2">
            <span className="mb-1.5 block text-xs font-black tracking-wide text-slate-500">
              {t.filters.search}
            </span>
            <input
              name="q"
              defaultValue={initialFilters.q}
              placeholder={t.filters.searchPlaceholder}
              className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none transition focus:border-[#264253] focus:ring-2 focus:ring-[#264253]/10"
            />
          </label>

          <label>
            <span className="mb-1.5 block text-xs font-black tracking-wide text-slate-500">
              {t.filters.subject}
            </span>
            <select
              name="subject"
              defaultValue={initialFilters.subject}
              className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm"
            >
              <option value="all">{t.filters.all}</option>
              {EDUCATION_RESOURCE_SUBJECT_AREAS.map((value) => (
                <option key={value} value={value}>
                  {t.subjects[value]}
                </option>
              ))}
            </select>
          </label>

          <label>
            <span className="mb-1.5 block text-xs font-black tracking-wide text-slate-500">
              {t.filters.category}
            </span>
            <select
              name="category"
              defaultValue={initialFilters.category}
              className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm"
            >
              <option value="all">{t.filters.all}</option>
              {EDUCATION_RESOURCE_CATEGORIES.map((value) => (
                <option key={value} value={value}>
                  {t.categories[value]}
                </option>
              ))}
            </select>
          </label>

          <label>
            <span className="mb-1.5 block text-xs font-black tracking-wide text-slate-500">
              {t.filters.type}
            </span>
            <select
              name="type"
              defaultValue={initialFilters.type}
              className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm"
            >
              <option value="all">{t.filters.all}</option>
              {EDUCATION_RESOURCE_TYPES.map((value) => (
                <option key={value} value={value}>
                  {t.types[value]}
                </option>
              ))}
            </select>
          </label>

          <label>
            <span className="mb-1.5 block text-xs font-black tracking-wide text-slate-500">
              {t.filters.age}
            </span>
            <input
              name="age"
              type="number"
              min={3}
              max={25}
              defaultValue={initialFilters.age}
              className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm"
            />
          </label>

          <div className="flex gap-2 sm:col-span-2 lg:col-span-6 lg:justify-end">
            <button
              type="button"
              onClick={clearFilters}
              className="flex-1 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-slate-600 hover:bg-slate-50 sm:flex-none"
            >
              {t.actions.clear}
            </button>
            <button
              type="submit"
              className="flex-1 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-black text-white hover:bg-slate-800 sm:flex-none"
            >
              {t.actions.apply}
            </button>
          </div>
        </form>
      </section>

      {loadError ? (
        <div className="mt-6 rounded-2xl border border-red-200 bg-red-50 p-5 text-sm font-bold text-red-800">
          {t.error.load}
        </div>
      ) : initialItems.length === 0 ? (
        <div className="mt-6 rounded-3xl border border-dashed border-slate-300 bg-slate-50 p-8 text-center sm:p-12">
          <p className="text-lg font-black text-slate-900">
            {t.empty.title}
          </p>
          <p className="mx-auto mt-2 max-w-xl text-sm leading-6 text-slate-500">
            {t.empty.description}
          </p>
        </div>
      ) : (
        <section className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {initialItems.map((resource) => {
            const ageLabel =
              getAgeRangeLabel(resource.ageMin, resource.ageMax) ??
              t.labels.allAges;
            const href = openHref(resource);
            const isMine = resource.ownerUserId === currentUserId;
            const canEdit =
              canManageAll ||
              (canManageOwn &&
                isMine &&
                resource.visibility === "private" &&
                resource.approvalStatus !== "pending");

            const canDelete =
              canManageAll ||
              (canManageOwn &&
                isMine &&
                resource.visibility === "private");

            return (
              <article
                key={resource.id}
                className={`flex min-w-0 flex-col rounded-2xl border p-5 shadow-sm ${cardClass(
                  resource,
                )}`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-black tracking-[0.12em] text-slate-500">
                      {t.subjects[resource.subjectArea]} ·{" "}
                      {t.categories[resource.resourceCategory]}
                    </p>
                    <h2 className="mt-2 break-words text-lg font-black leading-snug text-slate-950">
                      {resource.title}
                    </h2>
                  </div>

                  <span
                    className={`shrink-0 rounded-full border px-2.5 py-1 text-[11px] font-black ${badgeClass(
                      resource,
                    )}`}
                  >
                    {resource.status === "inactive"
                      ? t.status.inactive
                      : resource.approvalStatus === "pending"
                        ? t.status.pending
                        : resource.approvalStatus === "rejected"
                          ? t.status.rejected
                          : resource.visibility === "central"
                            ? t.status.central
                            : t.status.private}
                  </span>
                </div>

                {resource.description && (
                  <p className="mt-3 line-clamp-3 text-sm leading-6 text-slate-600">
                    {resource.description}
                  </p>
                )}

                <div className="mt-4 flex flex-wrap gap-2 text-xs font-bold text-slate-600">
                  <span className="rounded-lg bg-white/80 px-2.5 py-1.5">
                    {t.types[resource.resourceType]}
                  </span>
                  <span className="rounded-lg bg-white/80 px-2.5 py-1.5">
                    {ageLabel}
                  </span>
                </div>

                {resource.tags.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {resource.tags.slice(0, 5).map((tag) => (
                      <span
                        key={tag}
                        className="rounded-full border border-slate-200 bg-white/80 px-2 py-1 text-[11px] font-bold text-slate-500"
                      >
                        #{tag}
                      </span>
                    ))}
                  </div>
                )}

                {resource.usageNote && (
                  <p className="mt-4 rounded-xl border border-white/80 bg-white/70 p-3 text-sm leading-6 text-slate-600">
                    {resource.usageNote}
                  </p>
                )}

                {resource.ownerName && (
                  <p className="mt-4 text-xs text-slate-500">
                    <span className="font-bold">{t.labels.owner}:</span>{" "}
                    {resource.ownerName}
                  </p>
                )}

                <div className="mt-auto flex flex-wrap gap-2 pt-5">
                  {href && (
                    <a
                      href={href}
                      target="_blank"
                      rel="noreferrer"
                      className="rounded-xl bg-slate-900 px-3.5 py-2 text-sm font-black text-white hover:bg-slate-800"
                    >
                      {t.actions.open}
                    </a>
                  )}

                  {canEdit && (
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() =>
                        setEditor({ mode: "edit", resource })
                      }
                      className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                    >
                      {t.actions.edit}
                    </button>
                  )}

                  {canManageOwn &&
                    isMine &&
                    resource.visibility === "private" &&
                    ["draft", "rejected"].includes(
                      resource.approvalStatus,
                    ) &&
                    resource.status === "active" && (
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() =>
                          mutate(
                            () =>
                              submitEducationResourceForApproval(
                                resource.id,
                              ),
                            t.success.submitted,
                          )
                        }
                        className="rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2 text-sm font-black text-amber-800 hover:bg-amber-100 disabled:opacity-50"
                      >
                        {t.actions.submit}
                      </button>
                    )}

                  {canReview &&
                    resource.approvalStatus === "pending" && (
                      <>
                        <button
                          type="button"
                          disabled={isPending}
                          onClick={() =>
                            mutate(
                              () =>
                                reviewEducationResource({
                                  resourceId: resource.id,
                                  decision: "approve",
                                }),
                              t.success.approved,
                            )
                          }
                          className="rounded-xl bg-emerald-600 px-3.5 py-2 text-sm font-black text-white hover:bg-emerald-700 disabled:opacity-50"
                        >
                          {t.actions.approve}
                        </button>

                        <button
                          type="button"
                          disabled={isPending}
                          onClick={() => {
                            setReviewing(resource);
                            setReviewNote("");
                          }}
                          className="rounded-xl border border-red-300 bg-red-50 px-3.5 py-2 text-sm font-black text-red-700 hover:bg-red-100 disabled:opacity-50"
                        >
                          {t.actions.reject}
                        </button>
                      </>
                    )}

                  {canDelete && (
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => {
                        const confirmed = window.confirm(
                          locale === "de"
                            ? `"${resource.title}" wirklich dauerhaft löschen?`
                            : `"${resource.title}" kaynağını kalıcı olarak silmek istediğine emin misin?`,
                        );

                        if (!confirmed) {
                          return;
                        }

                        mutate(
                          () => deleteEducationResource(resource.id),
                          t.success.deleted,
                        );
                      }}
                      className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2 text-sm font-black text-red-700 hover:bg-red-100 disabled:opacity-50"
                    >
                      {t.actions.delete}
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </section>
      )}

      {editor && (
        <div
          className="fixed inset-0 z-[90] flex items-end justify-center bg-slate-950/50 p-0 backdrop-blur-sm sm:items-center sm:p-4"
          role="presentation"
          onMouseDown={(event) => {
            if (event.currentTarget === event.target && !isPending) {
              setEditor(null);
            }
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="resource-editor-title"
            className="max-h-[92vh] w-full overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl sm:max-w-3xl sm:rounded-3xl sm:p-6"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2
                  id="resource-editor-title"
                  className="text-xl font-black text-slate-950 sm:text-2xl"
                >
                  {editor.mode === "create"
                    ? t.form.newTitle
                    : t.form.editTitle}
                </h2>
                <p className="mt-2 text-sm leading-6 text-slate-500">
                  {t.form.intro}
                </p>
              </div>

              <button
                type="button"
                disabled={isPending}
                onClick={() => setEditor(null)}
                aria-label={t.actions.close}
                className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-slate-200 text-xl text-slate-500 hover:bg-slate-50"
              >
                ×
              </button>
            </div>

            {editor.mode === "create" && (
              <div className="mt-5 flex gap-2 rounded-2xl bg-slate-100 p-1">
                <button
                  type="button"
                  onClick={() => setSourceMode("file")}
                  className={`flex-1 rounded-xl px-3 py-2 text-sm font-black ${
                    sourceMode === "file"
                      ? "bg-white text-slate-950 shadow-sm"
                      : "text-slate-500"
                  }`}
                >
                  {t.form.file}
                </button>
                <button
                  type="button"
                  onClick={() => setSourceMode("link")}
                  className={`flex-1 rounded-xl px-3 py-2 text-sm font-black ${
                    sourceMode === "link"
                      ? "bg-white text-slate-950 shadow-sm"
                      : "text-slate-500"
                  }`}
                >
                  {t.form.link}
                </button>
              </div>
            )}

            <form
              onSubmit={handleEditorSubmit}
              className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2"
            >
              <label className="sm:col-span-2">
                <span className="mb-1.5 block text-sm font-bold text-slate-700">
                  {t.form.title}
                </span>
                <input
                  name="title"
                  required
                  maxLength={250}
                  defaultValue={
                    editor.mode === "edit"
                      ? editor.resource.title
                      : ""
                  }
                  className="h-11 w-full rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-[#264253] focus:ring-2 focus:ring-[#264253]/10"
                />
              </label>

              <label className="sm:col-span-2">
                <span className="mb-1.5 block text-sm font-bold text-slate-700">
                  {t.form.description}
                </span>
                <textarea
                  name="description"
                  rows={3}
                  maxLength={5000}
                  defaultValue={
                    editor.mode === "edit"
                      ? editor.resource.description ?? ""
                      : ""
                  }
                  className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-[#264253] focus:ring-2 focus:ring-[#264253]/10"
                />
              </label>

              <label>
                <span className="mb-1.5 block text-sm font-bold text-slate-700">
                  {t.form.subject}
                </span>
                <select
                  name="subjectArea"
                  defaultValue={
                    editor.mode === "edit"
                      ? editor.resource.subjectArea
                      : "general"
                  }
                  className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm"
                >
                  {EDUCATION_RESOURCE_SUBJECT_AREAS.map((value) => (
                    <option key={value} value={value}>
                      {t.subjects[value]}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                <span className="mb-1.5 block text-sm font-bold text-slate-700">
                  {t.form.category}
                </span>
                <select
                  name="resourceCategory"
                  defaultValue={
                    editor.mode === "edit"
                      ? editor.resource.resourceCategory
                      : "classroom_material"
                  }
                  className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm"
                >
                  {EDUCATION_RESOURCE_CATEGORIES.map((value) => (
                    <option key={value} value={value}>
                      {t.categories[value]}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                <span className="mb-1.5 block text-sm font-bold text-slate-700">
                  {t.form.ageMin}
                </span>
                <input
                  name="ageMin"
                  type="number"
                  min={3}
                  max={25}
                  defaultValue={
                    editor.mode === "edit"
                      ? editor.resource.ageMin ?? ""
                      : ""
                  }
                  className="h-11 w-full rounded-xl border border-slate-200 px-3 text-sm"
                />
              </label>

              <label>
                <span className="mb-1.5 block text-sm font-bold text-slate-700">
                  {t.form.ageMax}
                </span>
                <input
                  name="ageMax"
                  type="number"
                  min={3}
                  max={25}
                  defaultValue={
                    editor.mode === "edit"
                      ? editor.resource.ageMax ?? ""
                      : ""
                  }
                  className="h-11 w-full rounded-xl border border-slate-200 px-3 text-sm"
                />
              </label>

              {editor.mode === "create" && sourceMode === "file" && (
                <label className="sm:col-span-2">
                  <span className="mb-1.5 block text-sm font-bold text-slate-700">
                    {t.form.fileInput}
                  </span>
                  <input
                    ref={fileInputRef}
                    type="file"
                    required
                    accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm,video/quicktime"
                    className="block w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm"
                  />
                  <span className="mt-1.5 block text-xs text-slate-500">
                    {t.form.fileHint}
                  </span>
                </label>
              )}

              {editor.mode === "create" && sourceMode === "link" && (
                <>
                  <label>
                    <span className="mb-1.5 block text-sm font-bold text-slate-700">
                      {t.form.source}
                    </span>
                    <select
                      value={linkType}
                      onChange={(event) =>
                        setLinkType(
                          event.target.value as "website" | "youtube",
                        )
                      }
                      className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm"
                    >
                      <option value="website">{t.form.website}</option>
                      <option value="youtube">{t.form.youtube}</option>
                    </select>
                  </label>

                  <label>
                    <span className="mb-1.5 block text-sm font-bold text-slate-700">
                      {t.form.url}
                    </span>
                    <input
                      name="externalUrl"
                      type="url"
                      required
                      placeholder="https://..."
                      className="h-11 w-full rounded-xl border border-slate-200 px-3 text-sm"
                    />
                  </label>
                </>
              )}

              <label className="sm:col-span-2">
                <span className="mb-1.5 block text-sm font-bold text-slate-700">
                  {t.form.usageNote}
                </span>
                <textarea
                  name="usageNote"
                  rows={2}
                  maxLength={3000}
                  defaultValue={
                    editor.mode === "edit"
                      ? editor.resource.usageNote ?? ""
                      : ""
                  }
                  className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm"
                />
              </label>

              <label className="sm:col-span-2">
                <span className="mb-1.5 block text-sm font-bold text-slate-700">
                  {t.form.tags}
                </span>
                <input
                  name="tags"
                  defaultValue={
                    editor.mode === "edit"
                      ? editor.resource.tags.join(", ")
                      : ""
                  }
                  placeholder={t.form.tagsHint}
                  className="h-11 w-full rounded-xl border border-slate-200 px-3 text-sm"
                />
              </label>

              <div className="flex flex-col-reverse gap-2 pt-2 sm:col-span-2 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => setEditor(null)}
                  className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-slate-600 hover:bg-slate-50 disabled:opacity-50"
                >
                  {t.actions.cancel}
                </button>
                <button
                  type="submit"
                  disabled={isPending}
                  className="rounded-xl bg-[#264253] px-5 py-2.5 text-sm font-black text-white hover:bg-[#1f3644] disabled:opacity-50"
                >
                  {isPending
                    ? locale === "de"
                      ? "Wird gespeichert..."
                      : "Kaydediliyor..."
                    : editor.mode === "create"
                      ? t.actions.create
                      : t.actions.save}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {reviewing && (
        <div className="fixed inset-0 z-[95] flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm">
          <div
            role="dialog"
            aria-modal="true"
            className="w-full max-w-lg rounded-3xl bg-white p-6 shadow-2xl"
          >
            <h2 className="text-xl font-black text-slate-950">
              {t.actions.reject}: {reviewing.title}
            </h2>

            <label className="mt-5 block">
              <span className="mb-1.5 block text-sm font-bold text-slate-700">
                {t.form.reviewNote}
              </span>
              <textarea
                value={reviewNote}
                onChange={(event) => setReviewNote(event.target.value)}
                maxLength={2000}
                rows={4}
                placeholder={t.form.reviewPlaceholder}
                className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm"
              />
            </label>

            <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                disabled={isPending}
                onClick={() => setReviewing(null)}
                className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-bold text-slate-600"
              >
                {t.actions.cancel}
              </button>

              <button
                type="button"
                disabled={isPending}
                onClick={() =>
                  startTransition(async () => {
                    const result = await reviewEducationResource({
                      resourceId: reviewing.id,
                      decision: "reject",
                      reviewNote,
                    });

                    if (!result.ok) {
                      showToast(
                        "error",
                        `${t.error.generic} (${result.code})`,
                      );
                      return;
                    }

                    setReviewing(null);
                    showToast("success", t.success.rejected);
                    router.refresh();
                  })
                }
                className="rounded-xl bg-red-600 px-4 py-2.5 text-sm font-black text-white hover:bg-red-700 disabled:opacity-50"
              >
                {t.actions.reject}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}