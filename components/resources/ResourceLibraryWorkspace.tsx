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
  type EducationResourceUsageFilter,
} from "@/lib/education/resources";
import type { ResourceLibraryScope } from "@/lib/education/resource-library";
import { createClient } from "@/lib/supabase/client";
import ToastNotification from "@/components/ui/ToastNotification";
import ResourceUsagePanel from "@/components/resources/ResourceUsagePanel";

type AppLocale = "tr" | "de";

type Filters = {
  q: string;
  subject: EducationResourceSubjectArea | "all";
  category: EducationResourceCategory | "all";
  type: EducationResourceType | "all";
  age: string;
  usage: EducationResourceUsageFilter;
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
  openCreateOnLoad: boolean;
  returnTo: string | null;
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
      showMore: "Daha Fazla Göster",
    },
    filters: {
  search: "Kaynak ara",
  searchPlaceholder:
  "Başlık, açıklama, kullanım notu veya etiket...",
  subject: "Ders alanı",
  category: "Kategori",
  type: "Kaynak türü",
  age: "Yaş",
  usage: "Kullanım",
  used: "Kullanılan",
  unused: "Henüz kullanılmayan",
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
      showing: "kaynak gösteriliyor",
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
      showMore: "Mehr anzeigen",
    },
    filters: {
  search: "Material suchen",
  searchPlaceholder:
  "Titel, Beschreibung, Verwendungshinweis oder Tag...",
  subject: "Fachbereich",
  category: "Kategorie",
  type: "Materialtyp",
  age: "Alter",
  usage: "Verwendung",
  used: "In Verwendung",
  unused: "Noch nicht verwendet",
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
      showing: "Materialien angezeigt",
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
const RESOURCE_PAGE_SIZE = 9;
const controlClassName =
  "min-h-12 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-950 outline-none transition focus:border-[#264253] focus:ring-2 focus:ring-[#264253]/10";
const textareaClassName =
  "w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm font-semibold text-slate-950 outline-none transition focus:border-[#264253] focus:ring-2 focus:ring-[#264253]/10";

function iconBase(size = 18) {
  return {
    width: size,
    height: size,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 2,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
  };
}

function scopeIcon(scope: ResourceLibraryScope) {
  const props = iconBase();

  if (scope === "central") {
    return (
      <svg {...props}>
        <path d="M4 19V7l8-4 8 4v12" />
        <path d="M8 11h8M8 15h8" />
      </svg>
    );
  }

  if (scope === "mine") {
    return (
      <svg {...props}>
        <path d="M4 5h6l2 2h8v12H4z" />
        <path d="M9 12h6M9 15h4" />
      </svg>
    );
  }

  if (scope === "pending") {
    return (
      <svg {...props}>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7v5l3 2" />
      </svg>
    );
  }

  return (
    <svg {...props}>
      <path d="M4 5h6l2 2h8v12H4z" />
      <path d="M7 11h10M7 15h7" />
    </svg>
  );
}

function resourceIcon(type: EducationResourceType) {
  const props = iconBase(21);

  if (type === "video" || type === "youtube") {
    return (
      <svg {...props}>
        <rect x="3" y="5" width="18" height="14" rx="2" />
        <path d="m10 9 5 3-5 3z" />
      </svg>
    );
  }

  if (type === "website") {
    return (
      <svg {...props}>
        <circle cx="12" cy="12" r="9" />
        <path d="M3 12h18M12 3a15 15 0 0 1 0 18M12 3a15 15 0 0 0 0 18" />
      </svg>
    );
  }

  if (type === "image") {
    return (
      <svg {...props}>
        <rect x="3" y="4" width="18" height="16" rx="2" />
        <circle cx="9" cy="9" r="2" />
        <path d="m5 18 5-5 3 3 2-2 4 4" />
      </svg>
    );
  }

  if (type === "presentation") {
    return (
      <svg {...props}>
        <path d="M4 4h16v11H4z" />
        <path d="M12 15v5M8 20h8" />
      </svg>
    );
  }

  if (type === "excel") {
    return (
      <svg {...props}>
        <path d="M5 3h11l3 3v15H5z" />
        <path d="m8 10 5 6M13 10l-5 6" />
      </svg>
    );
  }

  return (
    <svg {...props}>
      <path d="M6 3h9l3 3v15H6z" />
      <path d="M9 11h6M9 15h6" />
    </svg>
  );
}

function filterIcon() {
  const props = iconBase(20);
  return (
    <svg {...props}>
      <path d="M4 5h16M7 12h10M10 19h4" />
    </svg>
  );
}

function editorIcon() {
  const props = iconBase(22);
  return (
    <svg {...props}>
      <path d="M4 5h6l2 2h8v12H4z" />
      <path d="M12 11v5M9.5 13.5h5" />
    </svg>
  );
}

function badgeClass(resource: EducationResourceView) {
  if (resource.status === "inactive") {
    return "border-slate-300 bg-slate-100 text-slate-600";
  }
  if (resource.approvalStatus === "pending") {
    return "border-amber-300 bg-amber-50 text-amber-800";
  }
  if (resource.approvalStatus === "rejected") {
    return "border-red-300 bg-red-50 text-red-700";
  }
  if (resource.visibility === "central") {
    return "border-emerald-300 bg-emerald-50 text-emerald-700";
  }
  return "border-[#264253]/25 bg-[#edf4f7] text-[#264253]";
}

function cardClass(resource: EducationResourceView) {
  if (resource.status === "inactive") {
    return "border-slate-300 bg-slate-50";
  }
  if (resource.approvalStatus === "pending") {
    return "border-amber-300 bg-gradient-to-br from-amber-50/80 via-white to-white";
  }
  if (resource.approvalStatus === "rejected") {
    return "border-red-300 bg-gradient-to-br from-red-50/70 via-white to-white";
  }
  if (resource.visibility === "central") {
    return "border-emerald-300 bg-gradient-to-br from-emerald-50/60 via-white to-white";
  }
  return "border-[#264253]/25 bg-gradient-to-br from-[#edf4f7]/80 via-white to-white";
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
  openCreateOnLoad,
  returnTo,
}: Props) {
  const t = copy[locale];
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const toastIdRef = useRef(0);

  const [editor, setEditor] =
  useState<EditorState>(
    canManageOwn && openCreateOnLoad
      ? {
          mode: "create",
          resource: null,
        }
      : null,
  );
  const [sourceMode, setSourceMode] = useState<"file" | "link">("file");
  const [linkType, setLinkType] = useState<"website" | "youtube">("website");
  const [toast, setToast] = useState<ToastState | null>(null);
  const [reviewing, setReviewing] = useState<EducationResourceView | null>(null);
  const [reviewNote, setReviewNote] = useState("");
  const [isPending, startTransition] = useTransition();
  const [visibleCount, setVisibleCount] =
  useState(RESOURCE_PAGE_SIZE);

  const visibleItems =
  initialItems.slice(0, visibleCount);

  const hasMoreItems =
  visibleCount < initialItems.length;

  const remainingItemCount = Math.min(
  RESOURCE_PAGE_SIZE,
  Math.max(
    0,
    initialItems.length - visibleCount,
  ),
);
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
function finishResourceCreation(
  resourceId: string | undefined,
) {
  if (!resourceId) {
    showToast(
      "error",
      t.error.generic,
    );
    return;
  }

  setEditor(null);

  if (returnTo) {
    const params = new URLSearchParams();

    params.set(
      "resourceStatus",
      "created",
    );
    params.set(
      "selectedResourceId",
      resourceId,
    );
    params.set(
  "notice",
  resourceId,
);

    router.push(
      `${returnTo}?${params.toString()}#class-library-resources`,
    );

    return;
  }

  showToast(
    "success",
    t.success.created,
  );

  router.refresh();
}
  function navigateWith(params: URLSearchParams) {
    const query = params.toString();
    router.push(query ? `/kaynaklar?${query}` : "/kaynaklar");
  }

  function switchScope(
  scope: ResourceLibraryScope,
) {
  const params =
    new URLSearchParams(
      window.location.search,
    );

  params.set("scope", scope);
  params.delete("create");

  navigateWith(params);
}

 function clearFilters() {
  const params = new URLSearchParams();

  params.set("scope", activeScope);

  if (returnTo) {
    params.set("returnTo", returnTo);
  }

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
      ageMin: form.get("ageMin") ? Number(form.get("ageMin")) : null,
      ageMax: form.get("ageMax") ? Number(form.get("ageMax")) : null,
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

        finishResourceCreation(result.id);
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

      finishResourceCreation(result.id);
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

      <section className="overflow-hidden rounded-3xl border border-slate-300 bg-white shadow-sm">
        <div className="border-b border-slate-200 bg-gradient-to-r from-[#edf4f7] via-white to-white p-4 sm:p-5">
          <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
            <div className="flex min-w-0 flex-wrap gap-2">
              {scopes.map((scope) => (
                <button
                  key={scope}
                  type="button"
                  onClick={() => switchScope(scope)}
                  className={`inline-flex min-h-12 items-center gap-2 rounded-xl border px-3.5 py-2 text-sm font-black transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#264253]/20 ${
                    activeScope === scope
                      ? "border-[#264253] bg-[#264253] text-white shadow-sm"
                      : "border-slate-300 bg-white text-slate-700 hover:border-[#264253]/30 hover:bg-[#edf4f7] hover:text-[#264253]"
                  }`}
                >
                  {scopeIcon(scope)}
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
                className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#264253] to-[#31596f] px-4 py-2.5 text-sm font-black text-white shadow-sm transition hover:from-[#1d3542] hover:to-[#264253] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#264253]/20 sm:w-auto"
              >
                <svg {...iconBase()}>
                  <path d="M12 5v14M5 12h14" />
                </svg>
                {t.actions.add}
              </button>
            )}
          </div>
        </div>

        <div className="p-4 sm:p-5">
          <div className="mb-4 flex items-start gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl border border-[#264253]/15 bg-[#edf4f7] text-[#264253]">
              {filterIcon()}
            </span>
            <div>
              <p className="text-[11px] font-extrabold tracking-[0.11em] text-[#264253]">
                {locale === "de" ? "SUCHE & FILTER" : "ARAMA & FİLTRE"}
              </p>
              <p className="mt-1 text-sm font-semibold leading-6 text-slate-500">
                {locale === "de"
                  ? "Materialien nach Fach, Kategorie, Typ oder Alter eingrenzen."
                  : "Kaynakları ders alanı, kategori, tür veya yaşa göre daralt."}
              </p>
            </div>
          </div>

          <form
  action="/kaynaklar"
  method="get"
  className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5"
>
  <input
    type="hidden"
    name="scope"
    value={activeScope}
  />

  {returnTo && (
    <input
      type="hidden"
      name="returnTo"
      value={returnTo}
    />
  )}

  <label className="min-w-0">
    <span className="mb-1.5 block text-xs font-black tracking-wide text-slate-600">
      {t.filters.search}
    </span>

    <input
      name="q"
      defaultValue={initialFilters.q}
      placeholder={t.filters.searchPlaceholder}
      className={controlClassName}
    />
  </label>

  <label className="min-w-0">
    <span className="mb-1.5 block text-xs font-black tracking-wide text-slate-600">
      {t.filters.subject}
    </span>

    <select
      name="subject"
      defaultValue={initialFilters.subject}
      className={controlClassName}
    >
      <option value="all">
        {t.filters.all}
      </option>

      {EDUCATION_RESOURCE_SUBJECT_AREAS.map(
        (value) => (
          <option
            key={value}
            value={value}
          >
            {t.subjects[value]}
          </option>
        ),
      )}
    </select>
  </label>

  <label className="min-w-0">
    <span className="mb-1.5 block text-xs font-black tracking-wide text-slate-600">
      {t.filters.category}
    </span>

    <select
      name="category"
      defaultValue={initialFilters.category}
      className={controlClassName}
    >
      <option value="all">
        {t.filters.all}
      </option>

      {EDUCATION_RESOURCE_CATEGORIES.map(
        (value) => (
          <option
            key={value}
            value={value}
          >
            {t.categories[value]}
          </option>
        ),
      )}
    </select>
  </label>

  <label className="min-w-0">
    <span className="mb-1.5 block text-xs font-black tracking-wide text-slate-600">
      {t.filters.type}
    </span>

    <select
      name="type"
      defaultValue={initialFilters.type}
      className={controlClassName}
    >
      <option value="all">
        {t.filters.all}
      </option>

      {EDUCATION_RESOURCE_TYPES.map(
        (value) => (
          <option
            key={value}
            value={value}
          >
            {t.types[value]}
          </option>
        ),
      )}
    </select>
  </label>

  <label className="min-w-0">
    <span className="mb-1.5 block text-xs font-black tracking-wide text-slate-600">
      {t.filters.age}
    </span>

    <select
      name="age"
      defaultValue={initialFilters.age}
      className={controlClassName}
    >
      <option value="">
        {t.filters.all}
      </option>

      {Array.from(
        { length: 23 },
        (_, index) => index + 3,
      ).map((age) => (
        <option
          key={age}
          value={age}
        >
          {age}
        </option>
      ))}
    </select>
  </label>

  <div className="flex flex-wrap justify-end gap-2 sm:col-span-2 lg:col-span-5">
    <button
      type="button"
      onClick={clearFilters}
      className="inline-flex min-h-12 items-center justify-center rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-bold text-slate-700 transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#264253]/10"
    >
      {t.actions.clear}
    </button>

    <button
      type="submit"
      className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[#264253] px-4 py-2.5 text-sm font-black text-white transition hover:bg-[#1d3542] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#264253]/15"
    >
      {filterIcon()}
      {t.actions.apply}
    </button>
  </div>
</form>
        </div>
      </section>

      {loadError ? (
        <div className="mt-6 rounded-2xl border border-red-300 bg-red-50 p-5 text-sm font-bold text-red-800">
          {t.error.load}
        </div>
      ) : initialItems.length === 0 ? (
        <div className="mt-6 rounded-3xl border border-dashed border-slate-300 bg-slate-50 p-8 text-center sm:p-12">
          <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl border border-slate-300 bg-white text-slate-500">
            {resourceIcon("other")}
          </span>
          <p className="mt-4 text-lg font-black text-slate-900">
            {t.empty.title}
          </p>
          <p className="mx-auto mt-2 max-w-xl text-sm leading-6 text-slate-500">
            {t.empty.description}
          </p>
        </div>
      ) : (
        <section className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {visibleItems.map((resource) => {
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
                className={`group/resource relative flex h-full min-w-0 flex-col overflow-hidden rounded-3xl border p-5 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:shadow-md motion-reduce:transform-none ${cardClass(
  resource,
)}`}
              >
                <span
                  aria-hidden="true"
                  className={`absolute inset-x-0 top-0 h-1 ${
                    resource.approvalStatus === "pending"
                      ? "bg-amber-400"
                      : resource.approvalStatus === "rejected"
                        ? "bg-red-400"
                        : resource.visibility === "central"
                          ? "bg-emerald-500"
                          : "bg-[#264253]"
                  }`}
                />

                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-start gap-3">
                    <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl border border-slate-200 bg-white text-[#264253] shadow-sm">
                      {resourceIcon(resource.resourceType)}
                    </span>
                    <div className="min-w-0">
                      <p className="text-[11px] font-black tracking-[0.1em] text-slate-500">
                        {t.subjects[resource.subjectArea]} ·{" "}
                        {t.categories[resource.resourceCategory]}
                      </p>
                      <h2 className="mt-1.5 break-words text-lg font-black leading-snug text-slate-950">
                        {resource.title}
                      </h2>
                    </div>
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
                  <p className="mt-4 line-clamp-3 text-sm font-semibold leading-6 text-slate-600">
                    {resource.description}
                  </p>
                )}

                <div className="mt-4 flex flex-wrap gap-2 text-xs font-bold text-slate-700">
                  <span className="rounded-lg border border-slate-200 bg-white/90 px-2.5 py-1.5">
                    {t.types[resource.resourceType]}
                  </span>
                  <span className="rounded-lg border border-slate-200 bg-white/90 px-2.5 py-1.5">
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
                  <div className="mt-4 rounded-xl border border-slate-200 bg-white/80 p-3">
                    <p className="mb-1 text-[10px] font-black tracking-[0.1em] text-[#264253]">
                      {locale === "de" ? "VERWENDUNG" : "KULLANIM NOTU"}
                    </p>
                    <p className="text-sm font-semibold leading-6 text-slate-600">
                      {resource.usageNote}
                    </p>
                  </div>
                )}
   <ResourceUsagePanel
  locale={locale}
  usage={resource.usage}
  canManageAll={canManageAll}
/>
                {resource.ownerName && (
                  <p className="mt-4 text-xs text-slate-500">
                    <span className="font-bold">{t.labels.owner}:</span>{" "}
                    {resource.ownerName}
                  </p>
                )}

                <div className="mt-auto flex flex-wrap gap-2 border-t border-slate-200/80 pt-4 mt-5">
                  {href && (
                    <a
                      href={href}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#264253] px-3.5 py-2 text-sm font-black text-white transition hover:bg-[#1d3542]"
                    >
                      <svg {...iconBase(16)}>
                        <path d="M14 4h6v6M20 4l-9 9" />
                        <path d="M18 13v6H5V6h6" />
                      </svg>
                      {t.actions.open}
                    </a>
                  )}

                  {canEdit && (
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => setEditor({ mode: "edit", resource })}
                      className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-bold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
                    >
                      <svg {...iconBase(16)}>
                        <path d="m4 20 4-1 11-11-3-3L5 16z" />
                      </svg>
                      {t.actions.edit}
                    </button>
                  )}

                  {canManageOwn &&
                    isMine &&
                    resource.visibility === "private" &&
                    ["draft", "rejected"].includes(resource.approvalStatus) &&
                    resource.status === "active" && (
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() =>
                          mutate(
                            () => submitEducationResourceForApproval(resource.id),
                            t.success.submitted,
                          )
                        }
                        className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2 text-sm font-black text-amber-800 transition hover:bg-amber-100 disabled:opacity-50"
                      >
                        <svg {...iconBase(16)}>
                          <path d="M12 19V5M7 10l5-5 5 5" />
                        </svg>
                        {t.actions.submit}
                      </button>
                    )}

                  {canReview && resource.approvalStatus === "pending" && (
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
                        className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-3.5 py-2 text-sm font-black text-white transition hover:bg-emerald-700 disabled:opacity-50"
                      >
                        <svg {...iconBase(16)}>
                          <path d="m5 12 4 4L19 6" />
                        </svg>
                        {t.actions.approve}
                      </button>

                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() => {
                          setReviewing(resource);
                          setReviewNote("");
                        }}
                        className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-red-300 bg-red-50 px-3.5 py-2 text-sm font-black text-red-700 transition hover:bg-red-100 disabled:opacity-50"
                      >
                        <svg {...iconBase(16)}>
                          <path d="m6 6 12 12M18 6 6 18" />
                        </svg>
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
        () =>
          deleteEducationResource(
            resource.id,
          ),
        t.success.deleted,
      );
    }}
    className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-red-200 bg-white px-3.5 py-2 text-sm font-black text-red-700 transition hover:bg-red-50 disabled:opacity-50"
  >
    <svg {...iconBase(16)}>
      <path d="M4 7h16M9 7V4h6v3M7 7l1 13h8l1-13" />
    </svg>
    {t.actions.delete}
  </button>
)}
                </div>
              </article>
            );
          })}

          <div className="flex flex-col items-center justify-center gap-3 pt-2 md:col-span-2 xl:col-span-3">
            <p className="text-xs font-bold text-slate-500">
              {Math.min(
                visibleCount,
                initialItems.length,
              )}{" "}
              / {initialItems.length}{" "}
              {t.labels.showing}
            </p>

            {hasMoreItems && (
              <button
                type="button"
                onClick={() =>
                  setVisibleCount(
                    (current) =>
                      current +
                      RESOURCE_PAGE_SIZE,
                  )
                }
                className="inline-flex min-h-11 items-center justify-center rounded-xl border border-[#264253]/20 bg-white px-5 py-2.5 text-sm font-black text-[#264253] shadow-sm transition hover:bg-[#edf4f7] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#264253]/10"
              >
                {t.actions.showMore}
                {" · "}
                +{remainingItemCount}
              </button>
            )}
          </div>
        </section>
      )}

      {editor && (
        <div
          className="fixed inset-0 z-[90] flex items-end justify-center bg-slate-950/55 p-0 backdrop-blur-sm sm:items-center sm:p-4"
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
            className="max-h-[92vh] w-full overflow-y-auto rounded-t-3xl border border-slate-300 bg-white shadow-2xl sm:max-w-3xl sm:rounded-3xl"
          >
            <div className="border-b border-slate-200 bg-gradient-to-r from-[#edf4f7] via-white to-white p-5 sm:p-6">
              <div className="flex items-start justify-between gap-4">
                <div className="flex min-w-0 items-start gap-3">
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-[#264253] text-white shadow-sm">
                    {editorIcon()}
                  </span>
                  <div>
                    <p className="text-[11px] font-extrabold tracking-[0.11em] text-[#264253]">
                      {locale === "de" ? "MATERIAL VERWALTEN" : "KAYNAK YÖNETİMİ"}
                    </p>
                    <h2
                      id="resource-editor-title"
                      className="mt-1 text-xl font-black text-slate-950 sm:text-2xl"
                    >
                      {editor.mode === "create"
                        ? t.form.newTitle
                        : t.form.editTitle}
                    </h2>
                    <p className="mt-2 max-w-2xl text-sm font-semibold leading-6 text-slate-500">
                      {t.form.intro}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => setEditor(null)}
                  aria-label={t.actions.close}
                  className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-slate-300 bg-white text-xl text-slate-500 transition hover:bg-slate-50"
                >
                  ×
                </button>
              </div>

              {editor.mode === "create" && (
                <div className="mt-5 grid grid-cols-2 gap-2 rounded-2xl border border-slate-200 bg-white/80 p-1.5">
                  <button
                    type="button"
                    onClick={() => setSourceMode("file")}
                    className={`inline-flex min-h-12 items-center justify-center gap-2 rounded-xl px-3 py-2 text-sm font-black transition ${
                      sourceMode === "file"
                        ? "bg-[#264253] text-white shadow-sm"
                        : "text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    {resourceIcon("pdf")}
                    {t.form.file}
                  </button>
                  <button
                    type="button"
                    onClick={() => setSourceMode("link")}
                    className={`inline-flex min-h-12 items-center justify-center gap-2 rounded-xl px-3 py-2 text-sm font-black transition ${
                      sourceMode === "link"
                        ? "bg-[#264253] text-white shadow-sm"
                        : "text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    {resourceIcon("website")}
                    {t.form.link}
                  </button>
                </div>
              )}
            </div>

            <form
              onSubmit={handleEditorSubmit}
              className="grid grid-cols-1 gap-4 p-5 sm:grid-cols-2 sm:p-6"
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
                    editor.mode === "edit" ? editor.resource.title : ""
                  }
                  className={controlClassName}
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
                  className={textareaClassName}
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
                  className={controlClassName}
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
                  className={controlClassName}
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
                  className={controlClassName}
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
                  className={controlClassName}
                />
              </label>

              {editor.mode === "create" && sourceMode === "file" && (
                <label className="sm:col-span-2">
                  <span className="mb-1.5 block text-sm font-bold text-slate-700">
                    {t.form.fileInput}
                  </span>
                  <div className="rounded-2xl border border-dashed border-[#264253]/30 bg-[#edf4f7]/70 p-4">
                    <input
                      ref={fileInputRef}
                      type="file"
                      required
                      accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm,video/quicktime"
                      className="block w-full text-sm font-semibold text-slate-700 file:mr-3 file:rounded-xl file:border-0 file:bg-[#264253] file:px-4 file:py-2.5 file:text-sm file:font-black file:text-white"
                    />
                    <span className="mt-2 block text-xs font-semibold text-slate-500">
                      {t.form.fileHint}
                    </span>
                  </div>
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
                      className={controlClassName}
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
                      className={controlClassName}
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
                  className={textareaClassName}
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
                  className={controlClassName}
                />
              </label>

              <div className="flex flex-col-reverse gap-2 border-t border-slate-200 pt-4 sm:col-span-2 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => setEditor(null)}
                  className="min-h-12 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-bold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
                >
                  {t.actions.cancel}
                </button>
                <button
                  type="submit"
                  disabled={isPending}
                  className="min-h-12 rounded-xl bg-gradient-to-r from-[#264253] to-[#31596f] px-5 py-2.5 text-sm font-black text-white transition hover:from-[#1d3542] hover:to-[#264253] disabled:opacity-50"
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
        <div className="fixed inset-0 z-[95] flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-sm">
          <div
            role="dialog"
            aria-modal="true"
            className="w-full max-w-lg overflow-hidden rounded-3xl border border-red-200 bg-white shadow-2xl"
          >
            <div className="border-b border-red-200 bg-red-50 p-5 sm:p-6">
              <div className="flex items-start gap-3">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-red-600 text-white">
                  <svg {...iconBase(19)}>
                    <path d="m6 6 12 12M18 6 6 18" />
                  </svg>
                </span>
                <div>
                  <p className="text-[11px] font-black tracking-[0.1em] text-red-700">
                    {locale === "de" ? "FREIGABEPRÜFUNG" : "ONAY DEĞERLENDİRMESİ"}
                  </p>
                  <h2 className="mt-1 text-xl font-black text-slate-950">
                    {t.actions.reject}: {reviewing.title}
                  </h2>
                </div>
              </div>
            </div>

            <div className="p-5 sm:p-6">
              <label className="block">
                <span className="mb-1.5 block text-sm font-bold text-slate-700">
                  {t.form.reviewNote}
                </span>
                <textarea
                  value={reviewNote}
                  onChange={(event) => setReviewNote(event.target.value)}
                  maxLength={2000}
                  rows={4}
                  placeholder={t.form.reviewPlaceholder}
                  className={textareaClassName}
                />
              </label>

              <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => setReviewing(null)}
                  className="min-h-12 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-bold text-slate-700 transition hover:bg-slate-50"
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
                  className="min-h-12 rounded-xl bg-red-600 px-4 py-2.5 text-sm font-black text-white transition hover:bg-red-700 disabled:opacity-50"
                >
                  {t.actions.reject}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
