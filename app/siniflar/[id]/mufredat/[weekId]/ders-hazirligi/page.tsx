import Link from "next/link";
import { notFound } from "next/navigation";
import { getLocale } from "next-intl/server";
import { requireClassLessonPreparationAccess } from "@/lib/auth";
import {
  LESSON_RESOURCE_BUCKET,
  type LessonPreparationResourceView,
  type LessonPreparationStatus,
  type LessonResourceCategory,
  type LessonResourceTopicTag,
  type LessonResourceType,
} from "@/lib/curriculum/lesson-preparation";
import { supabaseAdmin } from "@/lib/supabase/admin";
import LessonPreparationForm from "@/components/curriculum/LessonPreparationForm";
import PageHeader from "@/components/ui/PageHeader";
import ClassCurriculumResourceWorkspace from "@/components/curriculum/ClassCurriculumResourceWorkspace";
import {
  getLessonPreparationResourceWorkspace,
} from "@/lib/curriculum/class-resource-links";

type AppLocale = "tr" | "de";
type ScheduleStatus = "planned" | "cancelled" | "unscheduled";

type ClassRoom = {
  id: string;
  name: string;
  academic_year: string;
  meeting_day: string;
  start_time: string;
  end_time: string;
};

type CurriculumAssignment = {
  id: string;
  curriculum_program_id: string;
};

type CurriculumProgram = {
  id: string;
  title: string;
};

type CurriculumWeek = {
  id: string;
  week_number: number;
  main_theme: string;
  itikat_content: string;
  siyer_content: string;
  ahlak_content: string;
  ibadet_content: string;
  weekly_hadith: string | null;
  drive_folder_url: string | null;
  drive_folder_id: string | null;
};

type LessonSchedule = {
  planned_date: string | null;
  schedule_status: ScheduleStatus;
};

type PreparationRow = {
  id: string;
  status: LessonPreparationStatus;
  created_by_user_id: string | null;
  last_updated_by_user_id: string | null;
  completed_by_user_id: string | null;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
};

type PreparationResourceRow = {
  id: string;
  resource_category: LessonResourceCategory;
  resource_type: LessonResourceType;
  topic_tag: LessonResourceTopicTag;
  title: string;
  external_url: string | null;
  storage_bucket: string | null;
  storage_path: string | null;
  original_file_name: string | null;
  mime_type: string | null;
  file_size_bytes: number | null;
  usage_note: string | null;
};

type UserProfile = {
  id: string;
  full_name: string;
};

type PageProps = {
  params: Promise<{
    id: string;
    weekId: string;
  }>;
  searchParams: Promise<{
  resourceStatus?: string;
  notice?: string;
  selectedResourceId?: string;
}>;
};

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const copyByLocale = {
  tr: {
    header: {
      eyebrow: "DERS PLANI VE KAYNAKLAR",
      week: "Hafta",
      back: "Yıllık Plana Dön",
      date: "Ders tarihi",
      dateMissing: "Henüz planlanmadı",
    },
    summary: {
      planReady: "Ders planı yüklendi",
      planMissing: "Ders planı yüklenmedi",
      resourceCount: "Yardımcı kaynak",
      updatedBy: "Son güncelleyen",
      updatedAt: "Güncellenme",
      unknown: "Bilinmiyor",
    },
    curriculum: {
      toggle: "Bu haftanın müfredat içeriğini göster",
      description:
        "İtikat, Siyer, Ahlak ve İbadet başlıkları yıllık müfredattan gelir ve burada değiştirilemez.",
      itikat: "İTİKAT",
      siyer: "SİYER",
      ahlak: "AHLAK",
      ibadet: "İBADET",
      hadith: "Haftanın Hadisi",
      unspecified: "Belirtilmedi",
    },
    officialDrive: {
      eyebrow: "KUBIFO HAZIR DERS PLANI",
      title: "Bu haftanın resmî Drive klasörü",
      description:
        "KUBIFO tarafından hazırlanan ders planı ve haftalık materyaller Google Drive klasöründe bulunur.",
      available: "Drive klasörü hazır",
      unavailable: "Bu hafta için resmî Drive klasörü henüz bağlanmadı.",
      open: "Drive’da Haftayı Aç",
      accessHint:
        "Yeni sekmede açılır. Google hesabınızla giriş yapmanız veya erişim istemeniz gerekebilir.",
    },
    lessonPlan: {
      title: "Kendi Ders Planım",
      description:
        "Bu sınıf için hazırladığınız PDF veya Word ders planını yükleyin. Yeni bir dosya mevcut planın yerini alır.",
      empty: "Ders planı yok",
      current: "Ders planı hazır",
      select: "PDF veya Word dosyası seçin",
      help: "Desteklenen formatlar: PDF, DOC ve DOCX. En fazla 25 MB.",
      upload: "Ders Planını Yükle",
      replace: "Ders Planını Değiştir",
      uploading: "Yükleniyor...",
      open: "Ders Planını Aç",
      remove: "Kaldır",
      removing: "Kaldırılıyor...",
      removeConfirm: "Bu haftanın ders planını kaldırmak istediğinize emin misiniz?",
    },
    resources: {
      title: "Haftanın Yardımcı Kaynakları",
      description:
        "Dört konu başlığının tamamı için dosya, görsel, video, YouTube veya web bağlantılarını tek listede toplayın.",
      empty: "Bu hafta için henüz yardımcı kaynak eklenmedi.",
      fileTabTitle: "Dosya Ekle",
      fileTitle: "Kaynak başlığı",
      fileTitlePlaceholder: "Boş bırakırsanız dosya adı kullanılır.",
      fileInput: "Dosya",
      fileUsageNote: "Derste kullanım notu — isteğe bağlı",
      fileUsageNotePlaceholder:
        "Örn. Dersin başında gösterilecek veya grup etkinliğinde dağıtılacak.",
      fileHelp:
        "Resim, PDF, Word, Excel, PowerPoint ve küçük video dosyaları desteklenir. En fazla 25 MB.",
      topicTag: "Konu etiketi — isteğe bağlı",
      upload: "Dosyayı Ekle",
      uploading: "Yükleniyor...",
      linkTabTitle: "Bağlantı Ekle",
      linkType: "Bağlantı türü",
      website: "Web sitesi",
      youtube: "YouTube",
      linkTitle: "Bağlantı başlığı",
      linkTitlePlaceholder: "Örn. Yardımlaşma animasyonu",
      linkUrl: "Bağlantı",
      linkUrlPlaceholder: "https://...",
      linkUsageNote: "Derste kullanım notu — isteğe bağlı",
      linkUsageNotePlaceholder:
        "Örn. Videonun ilk beş dakikası izletilecek.",
      addLink: "Bağlantıyı Ekle",
      addingLink: "Ekleniyor...",
      open: "Aç",
      delete: "Sil",
      deleting: "Siliniyor...",
      deleteConfirm: "Bu yardımcı kaynağı silmek istediğinize emin misiniz?",
    },
    toast: {
      successTitle: "İşlem tamamlandı",
      errorTitle: "İşlem tamamlanamadı",
      messages: {
        generic: "Beklenmeyen bir hata oluştu.",
        "invalid-context": "Sınıf veya müfredat haftası doğrulanamadı.",
        "context-missing": "Sınıf, müfredat ataması veya hafta bulunamadı.",
        "preparation-create-failed": "Haftalık hazırlık kaydı oluşturulamadı.",
        "file-required": "Lütfen bir dosya seçin.",
        "invalid-file-name": "Dosya adı geçersiz.",
        "invalid-file-size": "Dosya 25 MB sınırını aşıyor.",
        "unsupported-file-type": "Bu dosya türü yardımcı kaynak olarak desteklenmiyor.",
        "unsupported-plan-file-type": "Ders planı yalnızca PDF, DOC veya DOCX olabilir.",
        "upload-ticket-failed": "Güvenli yükleme bağlantısı oluşturulamadı.",
        "storage-upload-failed": "Dosya Supabase Storage alanına yüklenemedi.",
        "invalid-title": "Kaynak başlığı geçersiz.",
        "note-too-long": "Kullanım notu çok uzun.",
        "invalid-file": "Dosya bilgileri doğrulanamadı.",
        "invalid-storage-path": "Dosya yolu güvenlik kontrolünden geçemedi.",
        "metadata-save-failed": "Kaynak veritabanına kaydedilemedi.",
        "invalid-resource-type": "Bağlantı türü geçersiz.",
        "invalid-url": "Geçerli bir web veya YouTube bağlantısı girin.",
        "resource-not-found": "Kaynak bulunamadı veya bu haftaya ait değil.",
        "delete-failed": "Kaynak silinemedi.",
        "plan-added": "Ders planı başarıyla yüklendi.",
        "plan-replaced": "Ders planı yeni dosyayla değiştirildi.",
        "plan-removed": "Ders planı kaldırıldı.",
        "file-added": "Yardımcı dosya eklendi.",
        "link-added": "Yardımcı bağlantı eklendi.",
        deleted: "Yardımcı kaynak silindi.",
      },
    },
    typeLabels: {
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
    topicLabels: {
      general: "Genel",
      itikat: "İtikat",
      siyer: "Siyer",
      ahlak: "Ahlak",
      ibadet: "İbadet",
    },
  },
  de: {
    header: {
      eyebrow: "UNTERRICHTSPLAN UND MATERIALIEN",
      week: "Woche",
      back: "Zum Jahresplan",
      date: "Unterrichtsdatum",
      dateMissing: "Noch nicht geplant",
    },
    summary: {
      planReady: "Unterrichtsplan hochgeladen",
      planMissing: "Kein Unterrichtsplan hochgeladen",
      resourceCount: "Zusatzmaterialien",
      updatedBy: "Zuletzt geändert von",
      updatedAt: "Aktualisiert",
      unknown: "Unbekannt",
    },
    curriculum: {
      toggle: "Lehrplaninhalte dieser Woche anzeigen",
      description:
        "Glaubenslehre, Sira, Ethik und Gottesdienst stammen aus dem Jahreslehrplan und können hier nicht geändert werden.",
      itikat: "GLAUBENSLEHRE",
      siyer: "SIRA",
      ahlak: "ETHIK",
      ibadet: "GOTTESDIENST",
      hadith: "Hadith der Woche",
      unspecified: "Nicht angegeben",
    },
    officialDrive: {
      eyebrow: "OFFIZIELLER KUBIFO-UNTERRICHTSPLAN",
      title: "Offizieller Drive-Ordner dieser Woche",
      description:
        "Der von KUBIFO vorbereitete Unterrichtsplan und die Wochenmaterialien befinden sich im Google-Drive-Ordner.",
      available: "Drive-Ordner verfügbar",
      unavailable: "Für diese Woche wurde noch kein offizieller Drive-Ordner verknüpft.",
      open: "Woche in Drive öffnen",
      accessHint:
        "Wird in einem neuen Tab geöffnet. Eine Anmeldung mit dem Google-Konto oder eine Zugriffsanfrage kann erforderlich sein.",
    },
    lessonPlan: {
      title: "Mein eigener Unterrichtsplan",
      description:
        "Lade deinen PDF- oder Word-Unterrichtsplan für diese Klasse hoch. Eine neue Datei ersetzt den vorhandenen Plan.",
      empty: "Kein Unterrichtsplan",
      current: "Unterrichtsplan bereit",
      select: "PDF- oder Word-Datei auswählen",
      help: "Unterstützt: PDF, DOC und DOCX. Maximal 25 MB.",
      upload: "Unterrichtsplan hochladen",
      replace: "Unterrichtsplan ersetzen",
      uploading: "Wird hochgeladen...",
      open: "Unterrichtsplan öffnen",
      remove: "Entfernen",
      removing: "Wird entfernt...",
      removeConfirm: "Möchtest du den Unterrichtsplan dieser Woche entfernen?",
    },
    resources: {
      title: "Zusatzmaterialien der Woche",
      description:
        "Sammle Dateien, Bilder, Videos, YouTube- und Weblinks für alle vier Themen in einer gemeinsamen Liste.",
      empty: "Für diese Woche wurden noch keine Zusatzmaterialien hinzugefügt.",
      fileTabTitle: "Datei hinzufügen",
      fileTitle: "Titel",
      fileTitlePlaceholder: "Leer lassen, um den Dateinamen zu verwenden.",
      fileInput: "Datei",
      fileUsageNote: "Hinweis zur Verwendung — optional",
      fileUsageNotePlaceholder:
        "Z. B. zu Beginn zeigen oder für die Gruppenarbeit austeilen.",
      fileHelp:
        "Bilder, PDF, Word, Excel, PowerPoint und kleine Videos werden unterstützt. Maximal 25 MB.",
      topicTag: "Themen-Tag — optional",
      upload: "Datei hinzufügen",
      uploading: "Wird hochgeladen...",
      linkTabTitle: "Link hinzufügen",
      linkType: "Linktyp",
      website: "Webseite",
      youtube: "YouTube",
      linkTitle: "Titel",
      linkTitlePlaceholder: "Z. B. Animation zur Hilfsbereitschaft",
      linkUrl: "Link",
      linkUrlPlaceholder: "https://...",
      linkUsageNote: "Hinweis zur Verwendung — optional",
      linkUsageNotePlaceholder:
        "Z. B. die ersten fünf Minuten des Videos zeigen.",
      addLink: "Link hinzufügen",
      addingLink: "Wird hinzugefügt...",
      open: "Öffnen",
      delete: "Löschen",
      deleting: "Wird gelöscht...",
      deleteConfirm: "Möchtest du dieses Zusatzmaterial löschen?",
    },
    toast: {
      successTitle: "Vorgang abgeschlossen",
      errorTitle: "Vorgang fehlgeschlagen",
      messages: {
        generic: "Ein unerwarteter Fehler ist aufgetreten.",
        "invalid-context": "Klasse oder Lehrplanwoche konnte nicht geprüft werden.",
        "context-missing": "Klasse, Lehrplanzuweisung oder Woche wurde nicht gefunden.",
        "preparation-create-failed": "Der Wocheneintrag konnte nicht erstellt werden.",
        "file-required": "Bitte wähle eine Datei aus.",
        "invalid-file-name": "Der Dateiname ist ungültig.",
        "invalid-file-size": "Die Datei überschreitet 25 MB.",
        "unsupported-file-type": "Dieser Dateityp wird nicht unterstützt.",
        "unsupported-plan-file-type": "Der Unterrichtsplan muss PDF, DOC oder DOCX sein.",
        "upload-ticket-failed": "Der sichere Upload-Link konnte nicht erstellt werden.",
        "storage-upload-failed": "Die Datei konnte nicht in Supabase Storage hochgeladen werden.",
        "invalid-title": "Der Titel ist ungültig.",
        "note-too-long": "Der Verwendungshinweis ist zu lang.",
        "invalid-file": "Die Dateiinformationen konnten nicht geprüft werden.",
        "invalid-storage-path": "Der Dateipfad hat die Sicherheitsprüfung nicht bestanden.",
        "metadata-save-failed": "Die Ressource konnte nicht gespeichert werden.",
        "invalid-resource-type": "Der Linktyp ist ungültig.",
        "invalid-url": "Bitte gib einen gültigen Web- oder YouTube-Link ein.",
        "resource-not-found": "Die Ressource wurde nicht gefunden.",
        "delete-failed": "Die Ressource konnte nicht gelöscht werden.",
        "plan-added": "Der Unterrichtsplan wurde hochgeladen.",
        "plan-replaced": "Der Unterrichtsplan wurde ersetzt.",
        "plan-removed": "Der Unterrichtsplan wurde entfernt.",
        "file-added": "Die Zusatzdatei wurde hinzugefügt.",
        "link-added": "Der Zusatzlink wurde hinzugefügt.",
        deleted: "Das Zusatzmaterial wurde gelöscht.",
      },
    },
    typeLabels: {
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
    topicLabels: {
      general: "Allgemein",
      itikat: "Glaubenslehre",
      siyer: "Sira",
      ahlak: "Ethik",
      ibadet: "Gottesdienst",
    },
  },
} as const;

function getAppLocale(locale: string): AppLocale {
  return locale === "de" ? "de" : "tr";
}

function formatDate(value: string, locale: AppLocale) {
  return new Intl.DateTimeFormat(locale === "de" ? "de-DE" : "tr-TR", {
    dateStyle: "long",
  }).format(new Date(`${value}T12:00:00`));
}

function formatDateTime(value: string, locale: AppLocale) {
  return new Intl.DateTimeFormat(locale === "de" ? "de-DE" : "tr-TR", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Europe/Berlin",
  }).format(new Date(value));
}

export default async function LessonPreparationPage({
  params,
  searchParams,
}: PageProps) {
  const [
    { id: classId, weekId },
    resolvedSearchParams,
    rawLocale,
  ] = await Promise.all([
    params,
    searchParams,
    getLocale(),
  ]);
  const locale = getAppLocale(rawLocale);
  const copy = copyByLocale[locale];

  if (!UUID_PATTERN.test(classId) || !UUID_PATTERN.test(weekId)) {
    notFound();
  }

  const currentUser =
    await requireClassLessonPreparationAccess(classId);

  const [classResponse, assignmentResponse] = await Promise.all([
    supabaseAdmin
      .from("classes")
      .select("id, name, academic_year, meeting_day, start_time, end_time")
      .eq("id", classId)
      .eq("is_active", true)
      .maybeSingle(),
    supabaseAdmin
      .from("class_curriculum_assignments")
      .select("id, curriculum_program_id")
      .eq("class_id", classId)
      .eq("is_active", true)
      .maybeSingle(),
  ]);

  if (
    classResponse.error ||
    !classResponse.data ||
    assignmentResponse.error ||
    !assignmentResponse.data
  ) {
    notFound();
  }

  const classRoom = classResponse.data as ClassRoom;
  const assignment = assignmentResponse.data as CurriculumAssignment;

  const [programResponse, weekResponse, scheduleResponse, preparationResponse] =
    await Promise.all([
      supabaseAdmin
        .from("curriculum_programs")
        .select("id, title")
        .eq("id", assignment.curriculum_program_id)
        .maybeSingle(),
      supabaseAdmin
        .from("curriculum_weeks")
        .select(
          "id, week_number, main_theme, itikat_content, siyer_content, ahlak_content, ibadet_content, weekly_hadith, drive_folder_url, drive_folder_id",
        )
        .eq("id", weekId)
        .eq("curriculum_program_id", assignment.curriculum_program_id)
        .maybeSingle(),
      supabaseAdmin
        .from("class_curriculum_lesson_schedule")
        .select("planned_date, schedule_status")
        .eq("class_curriculum_assignment_id", assignment.id)
        .eq("curriculum_week_id", weekId)
        .maybeSingle(),
      supabaseAdmin
        .from("class_curriculum_week_preparations")
        .select(
          "id, status, created_by_user_id, last_updated_by_user_id, completed_by_user_id, completed_at, created_at, updated_at",
        )
        .eq("class_curriculum_assignment_id", assignment.id)
        .eq("curriculum_week_id", weekId)
        .maybeSingle(),
    ]);

  if (
    programResponse.error ||
    !programResponse.data ||
    weekResponse.error ||
    !weekResponse.data
  ) {
    notFound();
  }

  const program = programResponse.data as CurriculumProgram;
  const week = weekResponse.data as CurriculumWeek;
  const schedule = scheduleResponse.data as LessonSchedule | null;
  const preparation = preparationResponse.data as PreparationRow | null;

  let resourceRows: PreparationResourceRow[] = [];

  if (preparation) {
    const resourcesResponse = await supabaseAdmin
      .from("class_curriculum_week_preparation_resources")
      .select(
        "id, resource_category, resource_type, topic_tag, title, external_url, storage_bucket, storage_path, original_file_name, mime_type, file_size_bytes, usage_note",
      )
      .eq("preparation_id", preparation.id)
      .order("resource_category")
      .order("sort_order")
      .order("created_at");

    if (resourcesResponse.error) {
      console.error("[Ders planı ve kaynakları alınamadı]", {
        message: resourcesResponse.error.message,
        code: resourcesResponse.error.code,
      });
    }

    resourceRows = (resourcesResponse.data ?? []) as PreparationResourceRow[];
  }

  const profileIds = Array.from(
    new Set(
      [
        preparation?.created_by_user_id,
        preparation?.last_updated_by_user_id,
        preparation?.completed_by_user_id,
      ].filter((value): value is string => Boolean(value)),
    ),
  );

  let profiles: UserProfile[] = [];

  if (profileIds.length > 0) {
    const profilesResponse = await supabaseAdmin
      .from("user_profiles")
      .select("id, full_name")
      .in("id", profileIds);

    profiles = (profilesResponse.data ?? []) as UserProfile[];
  }

  const profileById = new Map(
    profiles.map((profile) => [profile.id, profile.full_name]),
  );

  const resourcesWithUrls = await Promise.all(
    resourceRows.map(async (resource): Promise<LessonPreparationResourceView> => {
      let signedUrl: string | null = null;

      if (
        resource.storage_bucket === LESSON_RESOURCE_BUCKET &&
        resource.storage_path
      ) {
        const signedUrlResponse = await supabaseAdmin.storage
          .from(LESSON_RESOURCE_BUCKET)
          .createSignedUrl(resource.storage_path, 60 * 60);

        if (signedUrlResponse.error) {
          console.error("[Ders kaynağı imzalı bağlantısı oluşturulamadı]", {
            resourceId: resource.id,
            message: signedUrlResponse.error.message,
          });
        }

        signedUrl = signedUrlResponse.data?.signedUrl ?? null;
      }

      return {
        id: resource.id,
        resourceCategory: resource.resource_category,
        resourceType: resource.resource_type,
        topicTag: resource.topic_tag,
        title: resource.title,
        externalUrl: resource.external_url,
        signedUrl,
        originalFileName: resource.original_file_name,
        mimeType: resource.mime_type,
        fileSizeBytes: resource.file_size_bytes,
        usageNote: resource.usage_note,
      };
    }),
  );

  const lessonPlan =
    resourcesWithUrls.find(
      (resource) => resource.resourceCategory === "lesson_plan",
    ) ?? null;
  const supportingResources = resourcesWithUrls.filter(
    (resource) => resource.resourceCategory === "supporting_resource",
  );
  const curriculumResourceWorkspace =
  await getLessonPreparationResourceWorkspace(
    currentUser,
    assignment.id,
    week.id,
  );

  const resourceStatus =
  typeof resolvedSearchParams.resourceStatus === "string"
    ? resolvedSearchParams.resourceStatus
    : null;

  const resourceNotice =
  typeof resolvedSearchParams.notice === "string"
    ? resolvedSearchParams.notice
    : null;
  const selectedResourceId =
  typeof resolvedSearchParams.selectedResourceId ===
    "string" &&
  UUID_PATTERN.test(
    resolvedSearchParams.selectedResourceId,
  )
    ? resolvedSearchParams.selectedResourceId
    : null;

    return (
    <main className="min-h-screen overflow-x-clip bg-slate-100 p-4 text-slate-900 sm:p-6 md:p-8 lg:p-10">
      <div className="mx-auto max-w-[1400px]">
        <PageHeader
          eyebrow={copy.header.eyebrow}
          title={`${classRoom.name} · ${week.week_number}. ${copy.header.week}`}
          description={
            <div className="space-y-1">
              <p className="font-bold text-slate-700">{week.main_theme}</p>
              <p>
                {program.title} · {copy.header.date}: {" "}
                {schedule?.planned_date
                  ? formatDate(schedule.planned_date, locale)
                  : copy.header.dateMissing}
              </p>
            </div>
          }
          actions={
            <Link
              href={`/siniflar/${classId}/mufredat?week=${week.week_number}#week-${week.week_number}`}
              className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-black text-slate-700 transition hover:bg-slate-50"
            >
              {copy.header.back}
            </Link>
          }
        />

        <section className="mb-6 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-wrap items-center gap-3">
              <span
                className={`inline-flex rounded-full border px-3 py-1 text-xs font-black ${
                  lessonPlan
                    ? "border-emerald-200 bg-emerald-100 text-emerald-800"
                    : "border-slate-200 bg-slate-100 text-slate-700"
                }`}
              >
                {lessonPlan
                  ? copy.summary.planReady
                  : copy.summary.planMissing}
              </span>
              <span className="inline-flex rounded-full border border-violet-200 bg-violet-50 px-3 py-1 text-xs font-black text-violet-800">
                {copy.summary.resourceCount}: {supportingResources.length}
              </span>
            </div>

            {preparation && (
              <div className="grid gap-1 text-sm font-semibold text-slate-600 sm:text-right">
                <p>
                  <span className="font-black text-slate-800">
                    {copy.summary.updatedBy}:
                  </span>{" "}
                  {preparation.last_updated_by_user_id
                    ? profileById.get(preparation.last_updated_by_user_id) ??
                      copy.summary.unknown
                    : copy.summary.unknown}
                </p>
                <p>
                  <span className="font-black text-slate-800">
                    {copy.summary.updatedAt}:
                  </span>{" "}
                  {formatDateTime(preparation.updated_at, locale)}
                </p>
              </div>
            )}
          </div>
        </section>

        <section className="mb-6 overflow-hidden rounded-3xl border border-blue-200 bg-gradient-to-br from-blue-50 via-white to-indigo-50 shadow-sm">
          <div className="flex flex-col gap-5 p-5 sm:p-6 lg:flex-row lg:items-center lg:justify-between">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-3">
                <p className="text-xs font-black tracking-[0.14em] text-blue-700">
                  {copy.officialDrive.eyebrow}
                </p>
                <span
                  className={`inline-flex rounded-full border px-3 py-1 text-xs font-black ${
                    week.drive_folder_url
                      ? "border-emerald-200 bg-emerald-100 text-emerald-800"
                      : "border-slate-200 bg-white text-slate-600"
                  }`}
                >
                  {week.drive_folder_url
                    ? copy.officialDrive.available
                    : copy.officialDrive.unavailable}
                </span>
              </div>

              <h2 className="mt-3 text-xl font-black text-slate-950 sm:text-2xl">
                {copy.officialDrive.title}
              </h2>
              <p className="mt-2 max-w-3xl text-sm font-semibold leading-6 text-slate-600">
                {copy.officialDrive.description}
              </p>
              <p className="mt-2 text-xs font-semibold leading-5 text-slate-500">
                {copy.officialDrive.accessHint}
              </p>
            </div>

            {week.drive_folder_url && (
              <a
                href={week.drive_folder_url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-12 shrink-0 items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-black text-white shadow-sm transition hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-200"
              >
                {copy.officialDrive.open}
                <span aria-hidden="true">↗</span>
              </a>
            )}
          </div>
        </section>

        <details className="group mb-6 overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
          <summary className="cursor-pointer list-none px-5 py-4 font-black text-slate-800 transition hover:bg-slate-50 sm:px-6">
            <span className="flex items-center justify-between gap-4">
              <span>
                {copy.curriculum.toggle}
                <span className="mt-1 block text-sm font-semibold leading-6 text-slate-500">
                  {copy.curriculum.description}
                </span>
              </span>
              <span
                aria-hidden="true"
                className="shrink-0 text-sm transition-transform duration-200 group-open:rotate-180"
              >
                ▼
              </span>
            </span>
          </summary>

          <div className="border-t border-slate-200 p-5 sm:p-6">
            <div className="grid gap-4 md:grid-cols-2">
              <section className="rounded-2xl border border-sky-100 bg-sky-50/70 p-4">
                <h3 className="text-xs font-black tracking-[0.1em] text-sky-800">
                  {copy.curriculum.itikat}
                </h3>
                <p className="mt-2 whitespace-pre-line text-sm font-semibold leading-6 text-slate-800">
                  {week.itikat_content}
                </p>
              </section>

              <section className="rounded-2xl border border-emerald-100 bg-emerald-50/70 p-4">
                <h3 className="text-xs font-black tracking-[0.1em] text-emerald-800">
                  {copy.curriculum.siyer}
                </h3>
                <p className="mt-2 whitespace-pre-line text-sm font-semibold leading-6 text-slate-800">
                  {week.siyer_content}
                </p>
              </section>

              <section className="rounded-2xl border border-amber-100 bg-amber-50/70 p-4">
                <h3 className="text-xs font-black tracking-[0.1em] text-amber-800">
                  {copy.curriculum.ahlak}
                </h3>
                <p className="mt-2 whitespace-pre-line text-sm font-semibold leading-6 text-slate-800">
                  {week.ahlak_content}
                </p>
              </section>

              <section className="rounded-2xl border border-violet-100 bg-violet-50/70 p-4">
                <h3 className="text-xs font-black tracking-[0.1em] text-violet-800">
                  {copy.curriculum.ibadet}
                </h3>
                <p className="mt-2 whitespace-pre-line text-sm font-semibold leading-6 text-slate-800">
                  {week.ibadet_content}
                </p>
              </section>
            </div>

            <div className="mt-4">
              <section className="rounded-2xl border border-rose-100 bg-rose-50/60 p-4">
                <h3 className="text-xs font-black tracking-[0.1em] text-rose-800">
                  {copy.curriculum.hadith}
                </h3>
                <p className="mt-2 whitespace-pre-line text-sm font-semibold leading-6 text-slate-700">
                  {week.weekly_hadith ?? copy.curriculum.unspecified}
                </p>
              </section>
            </div>
          </div>
        </details>
        <ClassCurriculumResourceWorkspace
  locale={locale}
  classId={classId}
  weekId={week.id}
  globalResources={
    curriculumResourceWorkspace.globalResources
  }
  classResources={
    curriculumResourceWorkspace.classResources
  }
  selectableResources={
    curriculumResourceWorkspace.selectableResources
  }
  loadError={
    curriculumResourceWorkspace.error
  }
  resourceStatus={resourceStatus}
  notice={resourceNotice}
  selectedResourceId={
    selectedResourceId
  }
/>


        <LessonPreparationForm
          classId={classId}
          weekId={weekId}
          lessonPlan={lessonPlan}
          resources={supportingResources}
          labels={{
            lessonPlan: copy.lessonPlan,
            resources: copy.resources,
            toast: copy.toast,
            typeLabels: copy.typeLabels,
            topicLabels: copy.topicLabels,
          }}
        />
      </div>
    </main>
  );
}
