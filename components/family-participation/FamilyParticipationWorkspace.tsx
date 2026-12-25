"use client";

import { useMemo, useState, useTransition } from "react";
import { createClient } from "@/lib/supabase/client";
import {
  acknowledgeFamilyParticipationItem,
  createFamilyParticipationFile,
  createFamilyParticipationLink,
  createFamilyParticipationUploadTicket,
  deleteFamilyParticipationItem,
  reviewFamilyParticipationItem,
  setFamilyParticipationStatus,
  submitFamilyParticipationForApproval,
  updateFamilyParticipationItem,
} from "@/app/aile-katilimi/actions";
import type { FamilyParticipationListItem } from "@/lib/family-participation/service";
import type { FamilyParticipationItemType } from "@/lib/family-participation/types";
import SectionCard from "@/components/ui/SectionCard";
import StatusPill from "@/components/ui/StatusPill";

type Props = {
  locale: "tr" | "de";
  items: FamilyParticipationListItem[];
  classes: Array<{ id: string; name: string }>;
  canManage: boolean;
  canCreate: boolean;
  canApprove: boolean;
  canAcknowledge: boolean;
  focusItemId?: string | null;
  showPendingFirst?: boolean;
};

type StatusFilter =
  | "current"
  | "pending"
  | "drafts"
  | "pending_ack"
  | "history"
  | "archived";

const INITIAL_VISIBLE_COUNT = 6;
const LOAD_MORE_COUNT = 6;

const itemTypes: FamilyParticipationItemType[] = [
  "family_activity",
  "parent_bulletin",
  "tracking_sheet",
  "parent_meeting",
  "family_visit",
  "guide",
  "other",
];

export default function FamilyParticipationWorkspace({
  locale,
  items,
  classes,
  canManage,
  canCreate,
  canApprove,
  canAcknowledge,
  focusItemId = null,
  showPendingFirst = false,
}: Props) {
  const today = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Berlin",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());

  const [query, setQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState<
    "all" | FamilyParticipationItemType
  >("all");
  const [statusFilter, setStatusFilter] =
    useState<StatusFilter>(() => {
      const focusedItem = focusItemId
        ? items.find((item) => item.id === focusItemId)
        : null;

      const isGuardianView =
        canAcknowledge && !canCreate && !canApprove;

      if (!focusedItem) {
        return isGuardianView && showPendingFirst
          ? "pending_ack"
          : "current";
      }

      if (focusedItem.approvalStatus === "pending") {
        return "pending";
      }

      if (focusedItem.status === "archived") {
        return "archived";
      }

      if (
        focusedItem.status === "draft" ||
        focusedItem.approvalStatus === "rejected"
      ) {
        return "drafts";
      }

      // Süresi geçen içerik "Güncel" sekmesinde görünmez.
      if (
        isGuardianView &&
        focusedItem.dueDate &&
        focusedItem.dueDate < today
      ) {
        return "history";
      }

      return "current";
    });
  const [visibleCount, setVisibleCount] = useState(
    INITIAL_VISIBLE_COUNT,
  );
  const [expandedId, setExpandedId] = useState<
    string | null
  >(focusItemId);
  const [showCreate, setShowCreate] = useState(false);
  const [sourceType, setSourceType] = useState<
    "file" | "link"
  >("file");
  const [selectedCreateType, setSelectedCreateType] =
    useState<FamilyParticipationItemType>(
      "family_activity",
    );
  const [createTargetType, setCreateTargetType] =
    useState<"all_guardians" | "class">(
      canManage ? "all_guardians" : "class",
    );
  const [editingItem, setEditingItem] =
    useState<FamilyParticipationListItem | null>(
      null,
    );
  const [editTargetType, setEditTargetType] =
    useState<"all_guardians" | "class">("class");
  const [isPending, startTransition] =
    useTransition();
  const [message, setMessage] = useState<
    string | null
  >(null);

  const ui =
    locale === "de"
      ? {
          library: "INHALTE",
          title: "Familienmaterialien",
          description:
            "Aktuelle Inhalte kompakt durchsuchen und nur bei Bedarf Details öffnen.",
          add: "Inhalt hinzufügen",
          search: "Inhalte durchsuchen…",
          type: "Typ",
          allTypes: "Alle Typen",
          current: "Aktuell",
          pending: "Freigaben",
          drafts: "Entwürfe",
          pendingAck: "Offen",
          history: "Verlauf",
          archived: "Archiv",
          resultCount: "Ergebnisse",
          showMore: "Mehr anzeigen",
          showLess: "Weniger anzeigen",
          details: "Details",
          close: "Schließen",
          createTitle: "Neuen Inhalt anlegen",
          file: "Datei",
          link: "Link",
          titleTr: "Titel (TR)",
          titleDe: "Titel (DE)",
          descTr: "Beschreibung (TR)",
          descDe: "Beschreibung (DE)",
          instructionsTr: "Hinweise (TR)",
          instructionsDe: "Hinweise (DE)",
          visibleFrom: "Sichtbar ab",
          visibleFromHelp:
            "Vor diesem Datum ist der Inhalt für Eltern und Lehrkräfte nicht sichtbar.",
          dueDate: "Fällig bis",
          allGuardians: "Alle Eltern",
          classes: "Klassen",
          teacherTargetHelp:
            "Lehrkräfte können Inhalte nur ihren eigenen Klassen zuordnen.",
          acknowledgement: "Bestätigung erforderlich",
          saveDraft: "Entwurf speichern",
          submitApproval: "Zur Freigabe senden",
          publishNow: "Jetzt veröffentlichen",
          url: "URL",
          chooseFile: "Datei auswählen",
          saving: "Speichert…",
          open: "Öffnen",
          acknowledge: "Gelesen / erledigt",
          acknowledged: "Bestätigt",
          draft: "Entwurf",
          approvalPending: "Freigabe ausstehend",
          rejected: "Abgelehnt",
          published: "Veröffentlicht",
          archive: "Archiviert",
          approve: "Freigeben & veröffentlichen",
          reject: "Ablehnen",
          rejectPrompt: "Optionaler Hinweis für die Lehrkraft:",
          publishAction: "Veröffentlichen",
          archiveAction: "Archivieren",
          restoreDraft: "Als Entwurf",
          edit: "Bearbeiten",
          delete: "Löschen",
          cancel: "Abbrechen",
          update: "Aktualisieren",
          deleteConfirm:
            "Diesen Inhalt wirklich dauerhaft löschen?",
          empty: "Keine passenden Inhalte vorhanden.",
          categoryHelpTitle: "Wofür ist diese Kategorie?",
          reviewNote: "Hinweis der Verwaltung",
          target: "Zielgruppe",
          date: "Datum",
        }
      : {
          library: "İÇERİKLER",
          title: "Aile katılım içerikleri",
          description:
            "İçerikleri kompakt şekilde ara; yalnızca gerektiğinde detayları aç.",
          add: "İçerik Ekle",
          search: "İçerik ara…",
          type: "Tür",
          allTypes: "Tüm türler",
          current: "Güncel",
          pending: "Onay Bekleyen",
          drafts: "Taslaklar",
          pendingAck: "Bekleyenler",
          history: "Geçmiş",
          archived: "Arşiv",
          resultCount: "sonuç",
          showMore: "Daha Fazla Göster",
          showLess: "Daha Az Göster",
          details: "Detay",
          close: "Kapat",
          createTitle: "Yeni aile katılım içeriği",
          file: "Dosya",
          link: "Link",
          titleTr: "Başlık (TR)",
          titleDe: "Başlık (DE)",
          descTr: "Açıklama (TR)",
          descDe: "Açıklama (DE)",
          instructionsTr: "Uygulama notu (TR)",
          instructionsDe: "Uygulama notu (DE)",
          visibleFrom: "Yayın Başlangıç Tarihi",
          visibleFromHelp:
            "Bu tarihten önce içerik veli ve öğretmenlere görünmez.",
          dueDate: "Son tarih",
          allGuardians: "Tüm veliler",
          classes: "Sınıflar",
          teacherTargetHelp:
            "Öğretmen yalnızca kendi atandığı sınıflar için içerik oluşturabilir.",
          acknowledgement:
            "Okudum / tamamladım onayı gerekli",
          saveDraft: "Taslak Kaydet",
          submitApproval: "Onaya Gönder",
          publishNow: "Hemen Yayınla",
          url: "URL",
          chooseFile: "Dosya seç",
          saving: "Kaydediliyor…",
          open: "Aç",
          acknowledge: "Okudum / Tamamladım",
          acknowledged: "Onaylandı",
          draft: "Taslak",
          approvalPending: "Onay Bekliyor",
          rejected: "Reddedildi",
          published: "Yayında",
          archive: "Arşiv",
          approve: "Onayla ve Yayınla",
          reject: "Reddet",
          rejectPrompt:
            "Öğretmene not (isteğe bağlı):",
          publishAction: "Yayınla",
          archiveAction: "Arşivle",
          restoreDraft: "Taslağa Al",
          edit: "Düzenle",
          delete: "Sil",
          cancel: "Vazgeç",
          update: "Güncelle",
          deleteConfirm:
            "Bu içeriği kalıcı olarak silmek istediğine emin misin?",
          empty: "Bu filtrede içerik bulunmuyor.",
          categoryHelpTitle: "Bu kategori ne için?",
          reviewNote: "Yönetici notu",
          target: "Hedef",
          date: "Tarih",
        };

  const detailUi =
    locale === "de"
      ? {
          summary: "Inhaltsübersicht",
          instructions: "Umsetzungshinweis",
          quickInfo: "Kurzinfos",
          actions: "Aktionen",
          actionsHint:
            "Inhalt öffnen, verwalten oder den Freigabeprozess hier steuern.",
        }
      : {
          summary: "İçerik Özeti",
          instructions: "Uygulama Notu",
          quickInfo: "Hızlı Bilgi",
          actions: "Aksiyonlar",
          actionsHint:
            "İçeriği aç, yönet veya onay akışını buradan ilerlet.",
        };

  const typeLabels: Record<
    FamilyParticipationItemType,
    string
  > =
    locale === "de"
      ? {
          family_activity:
            "Haus- / Familienaktivität",
          parent_bulletin: "Elternbulletin",
          tracking_sheet: "Begleitbogen",
          parent_meeting: "Elterntreffen",
          family_visit: "Familienbesuch",
          guide: "Elternratgeber",
          other: "Sonstiges",
        }
      : {
          family_activity: "Ev / Aile Etkinliği",
          parent_bulletin: "Veli Bülteni",
          tracking_sheet: "Takip Çizelgesi",
          parent_meeting: "Veli Toplantısı",
          family_visit: "Aile Ziyareti",
          guide: "Veli Rehberi",
          other: "Diğer",
        };

  const typeDescriptions: Record<
    FamilyParticipationItemType,
    string
  > =
    locale === "de"
      ? {
          family_activity:
            "Kurze Aufgaben oder gemeinsame Aktivitäten, die Eltern mit dem Kind zu Hause durchführen.",
          parent_bulletin:
            "Regelmäßige Informationen für Eltern, zum Beispiel monatliche oder thematische Bulletins.",
          tracking_sheet:
            "Einfache Begleit- und Beobachtungsbögen für Routinen, Verhalten oder häusliche Übungen.",
          parent_meeting:
            "Unterlagen für Elternabende: Tagesordnung, Präsentation, Vorbereitung oder Nachbereitung.",
          family_visit:
            "Planung, Vorbereitung und Informationen rund um Familienbesuche.",
          guide:
            "Pädagogische oder organisatorische Orientierungshilfen speziell für Eltern.",
          other:
            "Nur für Inhalte, die keiner anderen Kategorie sinnvoll zugeordnet werden können.",
        }
      : {
          family_activity:
            "Veli ile çocuğun evde birlikte yapacağı kısa çalışma, görev veya aile etkinlikleri.",
          parent_bulletin:
            "Aylık, dönemlik veya konu bazlı düzenli veli bilgilendirmeleri.",
          tracking_sheet:
            "Davranış, rutin veya evde uygulanan çalışmalar için basit takip çizelgeleri.",
          parent_meeting:
            "Veli toplantısı gündemi, sunumu, hazırlık veya toplantı sonrası bilgilendirme içerikleri.",
          family_visit:
            "Aile ziyareti planı, hazırlık notu ve ziyaretle ilgili bilgilendirmeler.",
          guide:
            "Velilere yönelik pedagojik, eğitsel veya organizasyonel rehber içerikleri.",
          other:
            "Diğer kategorilere gerçekten uymayan istisnai içerikler.",
        };

  const roleTabs = useMemo(() => {
    if (canApprove) {
      return [
        "current",
        "pending",
        "drafts",
        "archived",
      ] as StatusFilter[];
    }

    if (canCreate) {
      return [
        "current",
        "pending",
        "drafts",
      ] as StatusFilter[];
    }

    if (canAcknowledge) {
      return [
        "current",
        "pending_ack",
        "history",
      ] as StatusFilter[];
    }

    return ["current", "history"] as StatusFilter[];
  }, [canAcknowledge, canApprove, canCreate]);

  const statusLabels: Record<StatusFilter, string> = {
    current: ui.current,
    pending: ui.pending,
    drafts: ui.drafts,
    pending_ack: ui.pendingAck,
    history: ui.history,
    archived: ui.archived,
  };

  const filteredItems = items.filter((item) => {
    const normalizedQuery = query.trim().toLocaleLowerCase(
      locale === "de" ? "de-DE" : "tr-TR",
    );

    if (
      typeFilter !== "all" &&
      item.itemType !== typeFilter
    ) {
      return false;
    }

    if (normalizedQuery) {
      const haystack = [
        item.title,
        item.description ?? "",
        item.instructions ?? "",
        item.targetLabel,
        typeLabels[item.itemType],
      ]
        .join(" ")
        .toLocaleLowerCase(
          locale === "de" ? "de-DE" : "tr-TR",
        );

      if (!haystack.includes(normalizedQuery)) {
        return false;
      }
    }

    if (statusFilter === "pending") {
      return item.approvalStatus === "pending";
    }

    if (statusFilter === "drafts") {
      return (
        item.status === "draft" &&
        item.approvalStatus !== "pending"
      );
    }

    if (statusFilter === "archived") {
      return item.status === "archived";
    }

    if (statusFilter === "pending_ack") {
      return (
        item.status === "published" &&
        item.requiresAcknowledgement &&
        !item.acknowledgedAt
      );
    }

    if (statusFilter === "history") {
      return (
        item.status === "published" &&
        Boolean(item.dueDate) &&
        (item.dueDate as string) < today
      );
    }

    return (
      item.status === "published" &&
      (!item.dueDate || item.dueDate >= today)
    );
  });

  const visibleItems = filteredItems.slice(
    0,
    visibleCount,
  );

  function resetListWindow() {
    setVisibleCount(INITIAL_VISIBLE_COUNT);
    setExpandedId(null);
  }

  function formatDate(value: string | null) {
    if (!value) return null;

    return new Intl.DateTimeFormat(
      locale === "de" ? "de-DE" : "tr-TR",
      {
        dateStyle: "medium",
        timeZone: "Europe/Berlin",
      },
    ).format(
      new Date(`${value.slice(0, 10)}T12:00:00`),
    );
  }

  function getCommonInput(formData: FormData) {
    const workflowAction = String(
      formData.get("workflowAction") ?? "draft",
    );

    return {
      itemType: String(
        formData.get("itemType") ?? "",
      ),
      titleTr: String(
        formData.get("titleTr") ?? "",
      ),
      titleDe: String(
        formData.get("titleDe") ?? "",
      ),
      descriptionTr: String(
        formData.get("descriptionTr") ?? "",
      ),
      descriptionDe: String(
        formData.get("descriptionDe") ?? "",
      ),
      instructionsTr: String(
        formData.get("instructionsTr") ?? "",
      ),
      instructionsDe: String(
        formData.get("instructionsDe") ?? "",
      ),
      targetType: canManage
        ? (String(
            formData.get("targetType") ??
              "all_guardians",
          ) as "all_guardians" | "class")
        : ("class" as const),
      classIds: formData
        .getAll("classIds")
        .map(String),
      availableFrom: String(
        formData.get("availableFrom") ?? "",
      ),
      dueDate: String(
        formData.get("dueDate") ?? "",
      ),
      requiresAcknowledgement:
        formData.get("requiresAcknowledgement") ===
        "on",
      publishNow:
        canManage && workflowAction === "publish",
      submitForApproval:
        !canManage && workflowAction === "submit",
    };
  }

  function submitCreate(formData: FormData) {
    setMessage(null);

    startTransition(async () => {
      const common = getCommonInput(formData);
      let result;

      if (sourceType === "link") {
        result =
          await createFamilyParticipationLink({
            ...common,
            externalUrl: String(
              formData.get("externalUrl") ?? "",
            ),
          });
      } else {
        const file = formData.get("file");

        if (
          !(file instanceof File) ||
          file.size < 1
        ) {
          setMessage(
            locale === "de"
              ? "Bitte eine Datei auswählen."
              : "Lütfen bir dosya seç.",
          );
          return;
        }

        const ticket =
          await createFamilyParticipationUploadTicket(
            {
              fileName: file.name,
              mimeType: file.type,
              fileSizeBytes: file.size,
            },
          );

        if (!ticket.ok) {
          setMessage(`Upload: ${ticket.code}`);
          return;
        }

        const supabase = createClient();
        const upload = await supabase.storage
          .from("family-participation")
          .uploadToSignedUrl(
            ticket.path,
            ticket.token,
            file,
            {
              contentType: ticket.contentType,
            },
          );

        if (upload.error) {
          setMessage(upload.error.message);
          return;
        }

        result =
          await createFamilyParticipationFile({
            ...common,
            storagePath: ticket.path,
            originalFileName: file.name,
            mimeType: ticket.contentType,
            fileSizeBytes: file.size,
          });
      }

      if (!result.ok) {
        setMessage(result.code);
        return;
      }

      setShowCreate(false);
      window.location.reload();
    });
  }

  function submitEdit(formData: FormData) {
    if (!editingItem) return;

    setMessage(null);

    startTransition(async () => {
      const result =
        await updateFamilyParticipationItem(
          editingItem.id,
          getCommonInput(formData),
        );

      if (!result.ok) {
        setMessage(result.code);
        return;
      }

      setEditingItem(null);
      window.location.reload();
    });
  }

  function renderClassTargets(
    defaultClassIds: string[] = [],
  ) {
    return (
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {classes.map((classRoom) => (
          <label
            key={classRoom.id}
            className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white p-3 text-sm font-bold"
          >
            <input
              type="checkbox"
              name="classIds"
              value={classRoom.id}
              defaultChecked={defaultClassIds.includes(
                classRoom.id,
              )}
            />
            {classRoom.name}
          </label>
        ))}
      </div>
    );
  }

  function renderDateFields(
    availableFrom = "",
    dueDate = "",
  ) {
    return (
      <>
        <label className="grid gap-1 text-sm font-bold text-slate-700">
          {ui.visibleFrom}
          <input
            type="date"
            name="availableFrom"
            defaultValue={availableFrom}
            className="min-h-12 rounded-xl border border-slate-300 bg-white px-3"
          />
          <span className="text-xs font-semibold text-slate-500">
            {ui.visibleFromHelp}
          </span>
        </label>

        <label className="grid gap-1 text-sm font-bold text-slate-700">
          {ui.dueDate}
          <input
            type="date"
            name="dueDate"
            defaultValue={dueDate}
            className="min-h-12 rounded-xl border border-slate-300 bg-white px-3"
          />
          <span
            className="invisible text-xs font-semibold text-slate-500"
            aria-hidden="true"
          >
            {ui.visibleFromHelp}
          </span>
        </label>
      </>
    );
  }

  function workflowLabel(
    item: FamilyParticipationListItem,
  ) {
    if (item.approvalStatus === "pending") {
      return ui.approvalPending;
    }

    if (item.approvalStatus === "rejected") {
      return ui.rejected;
    }

    if (item.status === "published") {
      return ui.published;
    }

    if (item.status === "archived") {
      return ui.archive;
    }

    return ui.draft;
  }

  function workflowTone(
    item: FamilyParticipationListItem,
  ): "success" | "warning" | "neutral" {
    if (
      item.approvalStatus === "pending" ||
      item.approvalStatus === "rejected"
    ) {
      return "warning";
    }

    if (item.status === "published") {
      return "success";
    }

    return "neutral";
  }

  return (
    <SectionCard
      eyebrow={ui.library}
      title={ui.title}
      description={ui.description}
      actions={
        canCreate ? (
          <button
            type="button"
            onClick={() => {
              setEditingItem(null);
              setShowCreate((value) => !value);
            }}
            className="inline-flex min-h-12 items-center justify-center rounded-xl bg-[#264253] px-4 py-2 text-sm font-black text-white transition hover:bg-[#1f3644]"
          >
            + {ui.add}
          </button>
        ) : undefined
      }
    >
      {message && (
        <div className="mb-4 rounded-xl border border-sky-200 bg-sky-50 p-3 text-sm font-bold text-sky-900">
          {message}
        </div>
      )}

      {showCreate && canCreate && (
        <form
          action={submitCreate}
          className="mb-6 rounded-2xl border border-slate-200 bg-slate-50 p-4 sm:p-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-lg font-black text-slate-950">
              {ui.createTitle}
            </h3>
            <button
              type="button"
              onClick={() => setShowCreate(false)}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-black text-slate-700"
            >
              {ui.close}
            </button>
          </div>

          <div className="mt-4 flex gap-2">
            {(["file", "link"] as const).map(
              (value) => (
                <button
                  key={value}
                  type="button"
                  onClick={() =>
                    setSourceType(value)
                  }
                  className={`rounded-xl px-4 py-2 text-sm font-black ${
                    sourceType === value
                      ? "bg-[#264253] text-white"
                      : "border border-slate-200 bg-white text-slate-700"
                  }`}
                >
                  {value === "file"
                    ? ui.file
                    : ui.link}
                </button>
              ),
            )}
          </div>

          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <input
              name="titleTr"
              required
              placeholder={ui.titleTr}
              className="min-h-12 rounded-xl border border-slate-300 bg-white px-3"
            />
            <input
              name="titleDe"
              required
              placeholder={ui.titleDe}
              className="min-h-12 rounded-xl border border-slate-300 bg-white px-3"
            />
            <textarea
              name="descriptionTr"
              placeholder={ui.descTr}
              className="min-h-24 rounded-xl border border-slate-300 bg-white p-3"
            />
            <textarea
              name="descriptionDe"
              placeholder={ui.descDe}
              className="min-h-24 rounded-xl border border-slate-300 bg-white p-3"
            />
            <textarea
              name="instructionsTr"
              placeholder={ui.instructionsTr}
              className="min-h-24 rounded-xl border border-slate-300 bg-white p-3"
            />
            <textarea
              name="instructionsDe"
              placeholder={ui.instructionsDe}
              className="min-h-24 rounded-xl border border-slate-300 bg-white p-3"
            />

            <select
              name="itemType"
              value={selectedCreateType}
              onChange={(event) =>
                setSelectedCreateType(
                  event.target
                    .value as FamilyParticipationItemType,
                )
              }
              className="min-h-12 rounded-xl border border-slate-300 bg-white px-3"
            >
              {itemTypes.map((type) => (
                <option key={type} value={type}>
                  {typeLabels[type]}
                </option>
              ))}
            </select>

            <div className="rounded-xl border border-sky-200 bg-sky-50 p-3">
              <p className="text-xs font-black uppercase tracking-[0.08em] text-sky-700">
                {ui.categoryHelpTitle}
              </p>
              <p className="mt-1 text-sm font-semibold leading-5 text-sky-900">
                {
                  typeDescriptions[
                    selectedCreateType
                  ]
                }
              </p>
            </div>

            {canManage ? (
              <label className="grid gap-1 text-sm font-bold text-slate-700 md:col-span-2">
                {ui.target}
                <select
                  name="targetType"
                  value={createTargetType}
                  onChange={(event) =>
                    setCreateTargetType(
                      event.target.value as
                        | "all_guardians"
                        | "class",
                    )
                  }
                  className="min-h-12 rounded-xl border border-slate-300 bg-white px-3"
                >
                  <option value="all_guardians">
                    {ui.allGuardians}
                  </option>
                  <option value="class">
                    {ui.classes}
                  </option>
                </select>
              </label>
            ) : (
              <div className="rounded-xl border border-violet-200 bg-violet-50 p-3 text-sm font-bold text-violet-800 md:col-span-2">
                {ui.teacherTargetHelp}
              </div>
            )}

            {(!canManage ||
              createTargetType === "class") && (
              <div className="md:col-span-2">
                {renderClassTargets()}
              </div>
            )}

            {renderDateFields()}

            {sourceType === "file" ? (
              <label className="grid gap-1 text-sm font-bold text-slate-700 md:col-span-2">
                {ui.chooseFile}
                <input
                  type="file"
                  name="file"
                  required
                  className="rounded-xl border border-slate-300 bg-white p-3"
                />
              </label>
            ) : (
              <input
                name="externalUrl"
                type="url"
                required
                placeholder={ui.url}
                className="min-h-12 rounded-xl border border-slate-300 bg-white px-3 md:col-span-2"
              />
            )}

            <label className="flex items-center gap-2 text-sm font-bold text-slate-700 md:col-span-2">
              <input
                type="checkbox"
                name="requiresAcknowledgement"
              />
              {ui.acknowledgement}
            </label>
          </div>

          <div className="mt-5 flex flex-wrap gap-2">
            <button
              type="submit"
              name="workflowAction"
              value="draft"
              disabled={isPending}
              className="inline-flex min-h-12 items-center justify-center rounded-xl border border-slate-300 bg-white px-5 py-2 text-sm font-black text-slate-700 disabled:opacity-60"
            >
              {isPending
                ? ui.saving
                : ui.saveDraft}
            </button>

            {canManage ? (
              <button
                type="submit"
                name="workflowAction"
                value="publish"
                disabled={isPending}
                className="inline-flex min-h-12 items-center justify-center rounded-xl bg-emerald-600 px-5 py-2 text-sm font-black text-white disabled:opacity-60"
              >
                {ui.publishNow}
              </button>
            ) : (
              <button
                type="submit"
                name="workflowAction"
                value="submit"
                disabled={isPending}
                className="inline-flex min-h-12 items-center justify-center rounded-xl bg-amber-700 px-5 py-2 text-sm font-black text-white disabled:opacity-60"
              >
                {ui.submitApproval}
              </button>
            )}
          </div>
        </form>
      )}

      {editingItem && editingItem.canEdit && (
        <form
          action={submitEdit}
          className="mb-6 rounded-2xl border border-violet-200 bg-violet-50/60 p-4 sm:p-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-lg font-black text-slate-950">
              {ui.edit}: {editingItem.title}
            </h3>
            <button
              type="button"
              onClick={() => setEditingItem(null)}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-black text-slate-700"
            >
              {ui.cancel}
            </button>
          </div>

          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <input
              name="titleTr"
              required
              defaultValue={
                editingItem.contentTr.title
              }
              placeholder={ui.titleTr}
              className="min-h-12 rounded-xl border border-slate-300 bg-white px-3"
            />
            <input
              name="titleDe"
              required
              defaultValue={
                editingItem.contentDe.title
              }
              placeholder={ui.titleDe}
              className="min-h-12 rounded-xl border border-slate-300 bg-white px-3"
            />
            <textarea
              name="descriptionTr"
              defaultValue={
                editingItem.contentTr
                  .description ?? ""
              }
              placeholder={ui.descTr}
              className="min-h-24 rounded-xl border border-slate-300 bg-white p-3"
            />
            <textarea
              name="descriptionDe"
              defaultValue={
                editingItem.contentDe
                  .description ?? ""
              }
              placeholder={ui.descDe}
              className="min-h-24 rounded-xl border border-slate-300 bg-white p-3"
            />
            <textarea
              name="instructionsTr"
              defaultValue={
                editingItem.contentTr
                  .instructions ?? ""
              }
              placeholder={ui.instructionsTr}
              className="min-h-24 rounded-xl border border-slate-300 bg-white p-3"
            />
            <textarea
              name="instructionsDe"
              defaultValue={
                editingItem.contentDe
                  .instructions ?? ""
              }
              placeholder={ui.instructionsDe}
              className="min-h-24 rounded-xl border border-slate-300 bg-white p-3"
            />
            <select
              name="itemType"
              defaultValue={editingItem.itemType}
              className="min-h-12 rounded-xl border border-slate-300 bg-white px-3 md:col-span-2"
            >
              {itemTypes.map((type) => (
                <option key={type} value={type}>
                  {typeLabels[type]}
                </option>
              ))}
            </select>

            {canManage ? (
              <label className="grid gap-1 text-sm font-bold text-slate-700 md:col-span-2">
                {ui.target}
                <select
                  name="targetType"
                  value={editTargetType}
                  onChange={(event) =>
                    setEditTargetType(
                      event.target.value as
                        | "all_guardians"
                        | "class",
                    )
                  }
                  className="min-h-12 rounded-xl border border-slate-300 bg-white px-3"
                >
                  <option value="all_guardians">
                    {ui.allGuardians}
                  </option>
                  <option value="class">
                    {ui.classes}
                  </option>
                </select>
              </label>
            ) : (
              <div className="rounded-xl border border-violet-200 bg-violet-50 p-3 text-sm font-bold text-violet-800 md:col-span-2">
                {ui.teacherTargetHelp}
              </div>
            )}

            {(!canManage ||
              editTargetType === "class") && (
              <div className="md:col-span-2">
                {renderClassTargets(
                  editingItem.classIds,
                )}
              </div>
            )}

            {renderDateFields(
              editingItem.availableFrom ?? "",
              editingItem.dueDate ?? "",
            )}

            <label className="flex items-center gap-2 text-sm font-bold text-slate-700 md:col-span-2">
              <input
                type="checkbox"
                name="requiresAcknowledgement"
                defaultChecked={
                  editingItem.requiresAcknowledgement
                }
              />
              {ui.acknowledgement}
            </label>
          </div>

          <div className="mt-5 flex flex-wrap gap-2">
            <button
              type="submit"
              name="workflowAction"
              value={
                canManage &&
                editingItem.status === "published"
                  ? "publish"
                  : "draft"
              }
              disabled={isPending}
              className="inline-flex min-h-12 items-center justify-center rounded-xl bg-violet-600 px-5 py-2 text-sm font-black text-white disabled:opacity-60"
            >
              {isPending ? ui.saving : ui.update}
            </button>

            {!canManage &&
              editingItem.canSubmit && (
                <button
                  type="submit"
                  name="workflowAction"
                  value="submit"
                  disabled={isPending}
                  className="inline-flex min-h-12 items-center justify-center rounded-xl bg-amber-700 px-5 py-2 text-sm font-black text-white disabled:opacity-60"
                >
                  {ui.submitApproval}
                </button>
              )}
          </div>
        </form>
      )}

      <div className="mb-4 grid gap-3 lg:grid-cols-[minmax(0,1fr)_220px]">
        <input
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            resetListWindow();
          }}
          placeholder={ui.search}
          className="min-h-12 rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold"
        />

        <label className="sr-only" htmlFor="family-type-filter">
          {ui.type}
        </label>
        <select
          id="family-type-filter"
          value={typeFilter}
          onChange={(event) => {
            setTypeFilter(
              event.target.value as
                | "all"
                | FamilyParticipationItemType,
            );
            resetListWindow();
          }}
          className="min-h-12 rounded-xl border border-slate-300 bg-white px-3 text-sm font-bold"
        >
          <option value="all">
            {ui.allTypes}
          </option>
          {itemTypes.map((type) => (
            <option key={type} value={type}>
              {typeLabels[type]}
            </option>
          ))}
        </select>
      </div>

      <div className="mb-4 flex flex-wrap gap-2">
        {roleTabs.map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => {
              setStatusFilter(tab);
              resetListWindow();
            }}
            className={`rounded-full px-4 py-2 text-sm font-black transition ${
              statusFilter === tab
                ? tab === "pending"
                  ? "bg-amber-700 text-white"
                  : "bg-[#264253] text-white"
                : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
            }`}
          >
            {statusLabels[tab]}
            {tab === "pending" &&
              items.filter(
                (item) =>
                  item.approvalStatus ===
                  "pending",
              ).length > 0 && (
                <span className="ml-2 rounded-full bg-white/90 px-2 py-0.5 text-[11px] text-amber-800">
                  {
                    items.filter(
                      (item) =>
                        item.approvalStatus ===
                        "pending",
                    ).length
                  }
                </span>
              )}
          </button>
        ))}
      </div>

      <div className="mb-3 flex items-center justify-between gap-3 text-xs font-bold text-slate-500">
        <span>
          {filteredItems.length} {ui.resultCount}
        </span>
        {query && (
          <button
            type="button"
            onClick={() => {
              setQuery("");
              resetListWindow();
            }}
            className="text-violet-700"
          >
            × {ui.close}
          </button>
        )}
      </div>

      {visibleItems.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center text-sm font-bold text-slate-500">
          {ui.empty}
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
          {visibleItems.map((item, index) => {
            const href =
              item.signedUrl ?? item.externalUrl;
            const expanded =
              expandedId === item.id;

            return (
              <article
                key={item.id}
                className={
                  index === 0
                    ? ""
                    : "border-t border-slate-100"
                }
              >
                <div className="grid gap-3 p-4 sm:p-5 lg:grid-cols-[minmax(0,1.4fr)_minmax(180px,.65fr)_auto] lg:items-center">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-black uppercase tracking-[0.08em] text-violet-600">
                        {typeLabels[item.itemType]}
                      </span>
                      <StatusPill
                        tone={workflowTone(item)}
                      >
                        {workflowLabel(item)}
                      </StatusPill>
                    </div>
                    <h3 className="mt-1 truncate text-base font-black text-slate-950 sm:text-lg">
                      {item.title}
                    </h3>
                  </div>

                  <div className="min-w-0 text-xs font-semibold text-slate-500">
                    <p className="truncate">
                      {item.targetLabel || "—"}
                    </p>
                    {(item.dueDate ||
                      item.availableFrom) && (
                      <p className="mt-1">
                        {formatDate(
                          item.dueDate ??
                            item.availableFrom,
                        )}
                      </p>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      setExpandedId(
                        expanded ? null : item.id,
                      )
                    }
                    className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 px-4 py-2 text-sm font-black text-slate-700 hover:bg-slate-100"
                  >
                    {expanded
                      ? ui.close
                      : ui.details}
                    <span className="ml-2">
                      {expanded ? "▲" : "▼"}
                    </span>
                  </button>
                </div>

                {expanded && (
                  <div className="border-t border-slate-200 bg-slate-50/70 p-4 sm:p-5">
                    <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
                      <div className="min-w-0 space-y-3">
                        <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
                          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                            <div className="min-w-0">
                              <p className="text-[11px] font-black uppercase tracking-[0.08em] text-violet-600">
                                {detailUi.summary}
                              </p>
                              <p className="mt-2 text-sm font-semibold leading-7 text-slate-700">
                                {item.description ||
                                  typeDescriptions[item.itemType]}
                              </p>
                            </div>

                            {href && (
                              <a
                                href={href}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex min-h-12 shrink-0 items-center justify-center rounded-xl bg-[#264253] px-5 py-2 text-sm font-black text-white shadow-sm transition hover:bg-[#1d3443]"
                              >
                                {ui.open} →
                              </a>
                            )}
                          </div>
                        </section>

                        {(item.instructions || item.reviewNote) && (
                          <div className="grid gap-3 md:grid-cols-2">
                            {item.instructions && (
                              <section className="rounded-2xl border border-sky-200 bg-sky-50 p-4">
                                <p className="text-[11px] font-black uppercase tracking-[0.08em] text-sky-700">
                                  {detailUi.instructions}
                                </p>
                                <p className="mt-2 text-sm font-semibold leading-6 text-sky-950">
                                  {item.instructions}
                                </p>
                              </section>
                            )}

                            {item.reviewNote && (
                              <section className="rounded-2xl border border-amber-200 bg-amber-50 p-4">
                                <p className="text-[11px] font-black uppercase tracking-[0.08em] text-amber-800">
                                  {ui.reviewNote}
                                </p>
                                <p className="mt-2 text-sm font-semibold leading-6 text-amber-900">
                                  {item.reviewNote}
                                </p>
                              </section>
                            )}
                          </div>
                        )}
                      </div>

                      <aside className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                        <div className="border-b border-slate-100 px-4 py-3">
                          <p className="text-[11px] font-black uppercase tracking-[0.08em] text-slate-500">
                            {detailUi.quickInfo}
                          </p>
                        </div>

                        <dl className="divide-y divide-slate-100">
                          <div className="grid grid-cols-[110px_minmax(0,1fr)] gap-3 px-4 py-3">
                            <dt className="text-[11px] font-black uppercase tracking-[0.06em] text-slate-500">
                              {ui.target}
                            </dt>
                            <dd className="text-right text-sm font-black text-slate-800">
                              {item.targetLabel || "—"}
                            </dd>
                          </div>

                          {item.availableFrom && (
                            <div className="grid grid-cols-[110px_minmax(0,1fr)] gap-3 px-4 py-3">
                              <dt className="text-[11px] font-black uppercase tracking-[0.06em] text-slate-500">
                                {ui.visibleFrom}
                              </dt>
                              <dd className="text-right text-sm font-black text-slate-800">
                                {formatDate(item.availableFrom)}
                              </dd>
                            </div>
                          )}

                          {item.dueDate && (
                            <div className="grid grid-cols-[110px_minmax(0,1fr)] gap-3 bg-amber-50/60 px-4 py-3">
                              <dt className="text-[11px] font-black uppercase tracking-[0.06em] text-amber-700">
                                {ui.dueDate}
                              </dt>
                              <dd className="text-right text-sm font-black text-amber-900">
                                {formatDate(item.dueDate)}
                              </dd>
                            </div>
                          )}
                        </dl>

                        {(canAcknowledge ||
                          item.canEdit ||
                          item.canSubmit ||
                          canApprove ||
                          canManage ||
                          item.canDelete) && (
                          <div className="border-t border-slate-200 bg-slate-50 p-3">
                            <div className="flex flex-wrap justify-end gap-2">
                              {canAcknowledge &&
                                item.requiresAcknowledgement &&
                                item.status === "published" &&
                                (item.acknowledgedAt ? (
                                  <span className="inline-flex min-h-11 items-center justify-center rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-black text-emerald-700">
                                    ✓ {ui.acknowledged}
                                  </span>
                                ) : (
                                  <button
                                    type="button"
                                    disabled={isPending}
                                    onClick={() =>
                                      startTransition(async () => {
                                        const result =
                                          await acknowledgeFamilyParticipationItem(
                                            item.id,
                                          );
                                        if (!result.ok) {
                                          setMessage(result.code);
                                          return;
                                        }
                                        window.location.reload();
                                      })
                                    }
                                    className="inline-flex min-h-11 items-center justify-center rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-black text-emerald-700 transition hover:bg-emerald-100"
                                  >
                                    {ui.acknowledge}
                                  </button>
                                ))}

                              {item.canEdit && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setShowCreate(false);
                                    setEditingItem(item);
                                    setEditTargetType(item.targetType);
                                    window.scrollTo({
                                      top: 0,
                                      behavior: "smooth",
                                    });
                                  }}
                                  className="inline-flex min-h-11 items-center justify-center rounded-xl border border-violet-200 bg-violet-50 px-3 py-2 text-xs font-black text-violet-700 transition hover:bg-violet-100"
                                >
                                  {ui.edit}
                                </button>
                              )}

                              {item.canSubmit && (
                                <button
                                  type="button"
                                  disabled={isPending}
                                  onClick={() =>
                                    startTransition(async () => {
                                      const result =
                                        await submitFamilyParticipationForApproval(
                                          item.id,
                                        );
                                      if (!result.ok) {
                                        setMessage(result.code);
                                        return;
                                      }
                                      window.location.reload();
                                    })
                                  }
                                  className="inline-flex min-h-11 items-center justify-center rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-black text-amber-800 transition hover:bg-amber-100"
                                >
                                  {ui.submitApproval}
                                </button>
                              )}

                              {canApprove &&
                                item.approvalStatus === "pending" && (
                                  <>
                                    <button
                                      type="button"
                                      disabled={isPending}
                                      onClick={() =>
                                        startTransition(async () => {
                                          const result =
                                            await reviewFamilyParticipationItem(
                                              item.id,
                                              "approve",
                                            );
                                          if (!result.ok) {
                                            setMessage(result.code);
                                            return;
                                          }
                                          window.location.reload();
                                        })
                                      }
                                      className="inline-flex min-h-11 items-center justify-center rounded-xl bg-emerald-600 px-3 py-2 text-xs font-black text-white transition hover:bg-emerald-700"
                                    >
                                      {ui.approve}
                                    </button>

                                    <button
                                      type="button"
                                      disabled={isPending}
                                      onClick={() => {
                                        const note =
                                          window.prompt(
                                            ui.rejectPrompt,
                                            "",
                                          );
                                        if (note === null) {
                                          return;
                                        }

                                        startTransition(async () => {
                                          const result =
                                            await reviewFamilyParticipationItem(
                                              item.id,
                                              "reject",
                                              note,
                                            );
                                          if (!result.ok) {
                                            setMessage(result.code);
                                            return;
                                          }
                                          window.location.reload();
                                        });
                                      }}
                                      className="inline-flex min-h-11 items-center justify-center rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-black text-red-700 transition hover:bg-red-100"
                                    >
                                      {ui.reject}
                                    </button>
                                  </>
                                )}

                              {canManage &&
                                item.approvalStatus !== "pending" && (
                                  <>
                                    {item.status === "draft" && (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          startTransition(async () => {
                                            const result =
                                              await setFamilyParticipationStatus(
                                                item.id,
                                                "published",
                                              );
                                            if (!result.ok) {
                                              setMessage(result.code);
                                              return;
                                            }
                                            window.location.reload();
                                          })
                                        }
                                        className="inline-flex min-h-11 items-center justify-center rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-black text-emerald-700 transition hover:bg-emerald-100"
                                      >
                                        {ui.publishAction}
                                      </button>
                                    )}

                                    {item.status === "published" && (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          startTransition(async () => {
                                            const result =
                                              await setFamilyParticipationStatus(
                                                item.id,
                                                "archived",
                                              );
                                            if (!result.ok) {
                                              setMessage(result.code);
                                              return;
                                            }
                                            window.location.reload();
                                          })
                                        }
                                        className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-black text-slate-700 transition hover:bg-slate-50"
                                      >
                                        {ui.archiveAction}
                                      </button>
                                    )}

                                    {item.status === "archived" && (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          startTransition(async () => {
                                            const result =
                                              await setFamilyParticipationStatus(
                                                item.id,
                                                "draft",
                                              );
                                            if (!result.ok) {
                                              setMessage(result.code);
                                              return;
                                            }
                                            window.location.reload();
                                          })
                                        }
                                        className="inline-flex min-h-11 items-center justify-center rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-black text-amber-700 transition hover:bg-amber-100"
                                      >
                                        {ui.restoreDraft}
                                      </button>
                                    )}
                                  </>
                                )}

                              {item.canDelete && (
                                <button
                                  type="button"
                                  disabled={isPending}
                                  onClick={() => {
                                    if (
                                      !window.confirm(
                                        ui.deleteConfirm,
                                      )
                                    ) {
                                      return;
                                    }

                                    startTransition(async () => {
                                      const result =
                                        await deleteFamilyParticipationItem(
                                          item.id,
                                        );

                                      if (!result.ok) {
                                        setMessage(result.code);
                                        return;
                                      }

                                      window.location.reload();
                                    });
                                  }}
                                  className="inline-flex min-h-11 items-center justify-center rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-black text-red-700 transition hover:bg-red-100"
                                >
                                  {ui.delete}
                                </button>
                              )}
                            </div>
                          </div>
                        )}
                      </aside>
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {filteredItems.length >
        INITIAL_VISIBLE_COUNT && (
        <div className="mt-4 flex justify-center">
          <button
            type="button"
            onClick={() =>
              setVisibleCount((current) =>
                current >= filteredItems.length
                  ? INITIAL_VISIBLE_COUNT
                  : Math.min(
                      filteredItems.length,
                      current +
                        LOAD_MORE_COUNT,
                    ),
              )
            }
            className="inline-flex min-h-12 items-center justify-center rounded-xl border border-slate-300 bg-white px-5 py-2 text-sm font-black text-slate-700 hover:bg-slate-50"
          >
            {visibleCount >= filteredItems.length
              ? ui.showLess
              : ui.showMore}
          </button>
        </div>
      )}
    </SectionCard>
  );
}