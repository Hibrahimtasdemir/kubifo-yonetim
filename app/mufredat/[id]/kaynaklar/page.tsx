import Link from "next/link";
import { notFound } from "next/navigation";
import { getLocale } from "next-intl/server";
import { requireAnyRole } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import CurriculumResourceMappingManager from "@/components/curriculum/CurriculumResourceMappingManager";
import PageHeader from "@/components/ui/PageHeader";
import StatCard from "@/components/ui/StatCard";
import ToastNotification from "@/components/ui/ToastNotification";

type AppLocale = "tr" | "de";

type PageProps = {
  params: Promise<{
    id: string;
  }>;
  searchParams: Promise<{
    week?: string;
    status?: string;
    notice?: string;
  }>;
};

type CurriculumProgram = {
  id: string;
  title: string;
  total_weeks: number;
};

type CurriculumWeek = {
  id: string;
  week_number: number;
  main_theme: string;
};

type ResourceRow = {
  id: string;
  title: string;
  description: string | null;
  resource_type: string;
  resource_category: string;
  subject_area: string;
  age_min: number | null;
  age_max: number | null;
  original_file_name: string | null;
  external_url: string | null;
};

type ResourceLinkRow = {
  id: string;
  curriculum_week_id: string;
  education_resource_id: string;
  subject_area: string;
  usage_note: string | null;
  sort_order: number;
};

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const copy = {
  tr: {
    eyebrow: "MÜFREDAT KAYNAKLARI",
    title: "Önerilen Kaynak Eşleştirmesi",
    description:
      "Merkezi Kaynak Kütüphanesi'ndeki onaylı materyalleri müfredat haftalarına bağla.",
    back: "Müfredata Dön",
    library: "Kaynak Kütüphanesi",
    totalLinks: "TOPLAM EŞLEŞTİRME",
    totalLinksDescription:
      "Müfredat programındaki kaynak bağlantıları",
    linkedWeeks: "KAYNAKLI HAFTA",
    linkedWeeksDescription:
      "En az bir önerilen kaynağı bulunan hafta",
    centralResources: "MERKEZİ KAYNAKLAR",
    centralResourcesDescription:
      "Eşleştirmeye uygun onaylı aktif kaynak",
    totalWeeks: "MÜFREDAT HAFTASI",
    totalWeeksDescription:
      "Yıllık programdaki toplam hafta",
    databaseErrorTitle:
      "Kaynak eşleştirme verilerinin bir bölümü alınamadı.",
    databaseErrorDescription:
      "Supabase bağlantısını ve migration durumunu kontrol edip yeniden deneyin.",
    statuses: {
      linked: "Kaynak müfredat haftasına başarıyla bağlandı.",
      updated: "Kaynak eşleştirmesi güncellendi.",
      removed: "Kaynak bağlantısı müfredat haftasından kaldırıldı.",
      "already-linked":
        "Bu kaynak aynı hafta ve ders alanına zaten bağlı.",
      "invalid-subject":
        "Seçilen ders alanı geçerli değil.",
      "note-too-long":
        "Kullanım notu en fazla 1500 karakter olabilir.",
      "invalid-sort-order":
        "Sıra değeri 0 ile 999 arasında olmalıdır.",
      "week-not-found":
        "Seçilen müfredat haftası bulunamadı.",
      "resource-not-available":
        "Seçilen kaynak merkezi, onaylı ve aktif olmadığı için bağlanamaz.",
      "mapping-not-found":
        "Kaynak eşleştirmesi bulunamadı.",
      "save-failed":
        "Kaynak eşleştirmesi kaydedilemedi.",
      "update-failed":
        "Kaynak eşleştirmesi güncellenemedi.",
      "remove-failed":
        "Kaynak eşleştirmesi kaldırılamadı.",
    },
  },
  de: {
    eyebrow: "LEHRPLANMATERIALIEN",
    title: "Empfohlene Materialien zuordnen",
    description:
      "Verknüpfe freigegebene Materialien aus der zentralen Materialbibliothek mit einzelnen Lehrplanwochen.",
    back: "Zurück zum Lehrplan",
    library: "Materialbibliothek",
    totalLinks: "ZUORDNUNGEN",
    totalLinksDescription:
      "Materialverknüpfungen im Lehrplanprogramm",
    linkedWeeks: "WOCHEN MIT MATERIAL",
    linkedWeeksDescription:
      "Wochen mit mindestens einem empfohlenen Material",
    centralResources: "ZENTRALE MATERIALIEN",
    centralResourcesDescription:
      "Aktive und freigegebene Materialien",
    totalWeeks: "LEHRPLANWOCHEN",
    totalWeeksDescription:
      "Gesamtzahl der Wochen im Jahresplan",
    databaseErrorTitle:
      "Ein Teil der Materialzuordnungen konnte nicht geladen werden.",
    databaseErrorDescription:
      "Prüfe die Supabase-Verbindung und den Migrationsstand.",
    statuses: {
      linked:
        "Das Material wurde erfolgreich mit der Lehrplanwoche verknüpft.",
      updated:
        "Die Materialzuordnung wurde aktualisiert.",
      removed:
        "Die Materialverknüpfung wurde entfernt.",
      "already-linked":
        "Dieses Material ist bereits mit demselben Bereich dieser Woche verknüpft.",
      "invalid-subject":
        "Der gewählte Unterrichtsbereich ist ungültig.",
      "note-too-long":
        "Der Nutzungshinweis darf höchstens 1500 Zeichen lang sein.",
      "invalid-sort-order":
        "Die Reihenfolge muss zwischen 0 und 999 liegen.",
      "week-not-found":
        "Die gewählte Lehrplanwoche wurde nicht gefunden.",
      "resource-not-available":
        "Das Material ist nicht zentral, freigegeben und aktiv.",
      "mapping-not-found":
        "Die Materialzuordnung wurde nicht gefunden.",
      "save-failed":
        "Die Materialzuordnung konnte nicht gespeichert werden.",
      "update-failed":
        "Die Materialzuordnung konnte nicht aktualisiert werden.",
      "remove-failed":
        "Die Materialzuordnung konnte nicht entfernt werden.",
    },
  },
} as const;

export default async function CurriculumResourceMappingPage({
  params,
  searchParams,
}: PageProps) {
  await requireAnyRole("admin");

  const [{ id }, resolvedSearchParams, rawLocale] =
    await Promise.all([
      params,
      searchParams,
      getLocale(),
    ]);

  if (!UUID_PATTERN.test(id)) {
    notFound();
  }

  const locale: AppLocale =
    rawLocale === "de" ? "de" : "tr";
  const t = copy[locale];

  const [
    programResponse,
    weeksResponse,
    centralResourcesResponse,
  ] = await Promise.all([
    supabaseAdmin
      .from("curriculum_programs")
      .select("id, title, total_weeks")
      .eq("id", id)
      .maybeSingle(),

    supabaseAdmin
      .from("curriculum_weeks")
      .select("id, week_number, main_theme")
      .eq("curriculum_program_id", id)
      .order("week_number"),

    supabaseAdmin
      .from("education_resources")
      .select(
        "id, title, description, resource_type, resource_category, subject_area, age_min, age_max, original_file_name, external_url",
      )
      .eq("visibility", "central")
      .eq("approval_status", "approved")
      .eq("status", "active")
      .order("title")
      .limit(500),
  ]);

  if (
    !programResponse.data &&
    !programResponse.error
  ) {
    notFound();
  }

  const program =
    programResponse.data as CurriculumProgram | null;
  const weeks =
    (weeksResponse.data ?? []) as CurriculumWeek[];

  if (!program) {
    notFound();
  }

  const weekIds = weeks.map((week) => week.id);

  const linksResponse =
    weekIds.length > 0
      ? await supabaseAdmin
          .from("curriculum_week_resource_links")
          .select(
            "id, curriculum_week_id, education_resource_id, subject_area, usage_note, sort_order",
          )
          .in("curriculum_week_id", weekIds)
          .order("subject_area")
          .order("sort_order")
      : {
          data: [] as ResourceLinkRow[],
          error: null,
        };

  const links =
    (linksResponse.data ?? []) as ResourceLinkRow[];

  const centralResources =
    (centralResourcesResponse.data ??
      []) as ResourceRow[];

  const centralResourceIds = new Set(
    centralResources.map(
      (resource) => resource.id,
    ),
  );

  const missingMappedResourceIds = Array.from(
    new Set(
      links
        .map(
          (link) => link.education_resource_id,
        )
        .filter(
          (resourceId) =>
            !centralResourceIds.has(resourceId),
        ),
    ),
  );

  const missingResourcesResponse =
    missingMappedResourceIds.length > 0
      ? await supabaseAdmin
          .from("education_resources")
          .select(
            "id, title, description, resource_type, resource_category, subject_area, age_min, age_max, original_file_name, external_url",
          )
          .in("id", missingMappedResourceIds)
      : {
          data: [] as ResourceRow[],
          error: null,
        };

  const missingResources =
    (missingResourcesResponse.data ??
      []) as ResourceRow[];

  const databaseError =
    programResponse.error ||
    weeksResponse.error ||
    centralResourcesResponse.error ||
    linksResponse.error ||
    missingResourcesResponse.error;

  if (databaseError) {
    console.error(
      "[Müfredat kaynak eşleştirme verileri alınamadı]",
      {
        programError: programResponse.error,
        weeksError: weeksResponse.error,
        resourcesError:
          centralResourcesResponse.error,
        linksError: linksResponse.error,
        missingResourcesError:
          missingResourcesResponse.error,
      },
    );
  }

  const requestedWeekId =
    typeof resolvedSearchParams.week === "string" &&
    weekIds.includes(resolvedSearchParams.week)
      ? resolvedSearchParams.week
      : weeks[0]?.id ?? null;

  const status =
    typeof resolvedSearchParams.status === "string"
      ? resolvedSearchParams.status
      : null;

  const statusMessage =
    status &&
    status in t.statuses
      ? t.statuses[
          status as keyof typeof t.statuses
        ]
      : null;

  const successStatuses = new Set([
    "linked",
    "updated",
    "removed",
  ]);

  const linkedWeekCount = new Set(
    links.map(
      (link) => link.curriculum_week_id,
    ),
  ).size;

  const resources = [
    ...centralResources.map((resource) => ({
      id: resource.id,
      title: resource.title,
      description: resource.description,
      resourceType: resource.resource_type,
      resourceCategory:
        resource.resource_category,
      subjectArea: resource.subject_area,
      ageMin: resource.age_min,
      ageMax: resource.age_max,
      originalFileName:
        resource.original_file_name,
      externalUrl: resource.external_url,
      selectable: true,
    })),
    ...missingResources.map((resource) => ({
      id: resource.id,
      title: resource.title,
      description: resource.description,
      resourceType: resource.resource_type,
      resourceCategory:
        resource.resource_category,
      subjectArea: resource.subject_area,
      ageMin: resource.age_min,
      ageMax: resource.age_max,
      originalFileName:
        resource.original_file_name,
      externalUrl: resource.external_url,
      selectable: false,
    })),
  ];

  return (
    <main className="min-h-screen bg-slate-100 p-4 text-slate-900 sm:p-6 md:p-10">
      <div className="mx-auto max-w-[1500px]">
        <PageHeader
          eyebrow={t.eyebrow}
          title={t.title}
          description={`${program.title} · ${t.description}`}
          actions={
            <div className="flex flex-wrap gap-3">
              <Link
                href="/kaynaklar"
                className="inline-flex min-h-11 items-center justify-center rounded-xl border border-blue-200 bg-blue-50 px-4 py-2.5 text-sm font-black text-blue-800 transition hover:bg-blue-100"
              >
                {t.library}
              </Link>

              <Link
                href={`/mufredat/${program.id}`}
                className="inline-flex min-h-11 items-center justify-center rounded-xl border border-[#264253]/25 bg-[#edf4f7] px-4 py-2.5 text-sm font-black text-[#264253] transition hover:border-[#264253]/40 hover:bg-[#dfecef]"
              >
                {t.back}
              </Link>
            </div>
          }
        />

        {statusMessage && (
          <ToastNotification
            key={
              resolvedSearchParams.notice ??
              status ??
              "resource-status"
            }
            type={
              status &&
              successStatuses.has(status)
                ? "success"
                : "error"
            }
            title={statusMessage}
          />
        )}

        {databaseError && (
          <div
            role="alert"
            className="mb-6 rounded-2xl border border-red-200 bg-red-50 p-4 text-red-800"
          >
            <p className="font-black">
              {t.databaseErrorTitle}
            </p>
            <p className="mt-1 text-sm leading-6">
              {t.databaseErrorDescription}
            </p>
          </div>
        )}

        <section className="mb-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            title={t.totalLinks}
            value={String(links.length)}
            description={
              t.totalLinksDescription
            }
            tone="brand"
          />

          <StatCard
            title={t.linkedWeeks}
            value={String(linkedWeekCount)}
            description={
              t.linkedWeeksDescription
            }
            tone={
              linkedWeekCount > 0
                ? "emerald"
                : "slate"
            }
          />

          <StatCard
            title={t.centralResources}
            value={String(
              centralResources.length,
            )}
            description={
              t.centralResourcesDescription
            }
            tone="blue"
          />

          <StatCard
            title={t.totalWeeks}
            value={String(program.total_weeks)}
            description={
              t.totalWeeksDescription
            }
            tone="violet"
          />
        </section>

        <CurriculumResourceMappingManager
          locale={locale}
          programId={program.id}
          initialWeekId={requestedWeekId}
          weeks={weeks.map((week) => ({
            id: week.id,
            weekNumber: week.week_number,
            mainTheme: week.main_theme,
          }))}
          resources={resources}
          links={links.map((link) => ({
            id: link.id,
            curriculumWeekId:
              link.curriculum_week_id,
            educationResourceId:
              link.education_resource_id,
            subjectArea: link.subject_area,
            usageNote: link.usage_note,
            sortOrder: link.sort_order,
          }))}
        />
      </div>
    </main>
  );
}