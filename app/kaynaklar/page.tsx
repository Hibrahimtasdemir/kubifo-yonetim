import { getLocale } from "next-intl/server";
import { requirePermission } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";
import {
  EDUCATION_RESOURCE_CATEGORIES,
  EDUCATION_RESOURCE_SUBJECT_AREAS,
  EDUCATION_RESOURCE_TYPES,
  type EducationResourceCategory,
  type EducationResourceSubjectArea,
  type EducationResourceType,
} from "@/lib/education/resources";
import {
  getResourceLibrary,
  type ResourceLibraryScope,
} from "@/lib/education/resource-library";
import PageHeader from "@/components/ui/PageHeader";
import StatCard from "@/components/ui/StatCard";
import ResourceLibraryWorkspace from "@/components/resources/ResourceLibraryWorkspace";

type AppLocale = "tr" | "de";

type PageProps = {
  searchParams: Promise<{
    scope?: string;
    q?: string;
    subject?: string;
    category?: string;
    type?: string;
    age?: string;
  }>;
};

function asScope(value: string | undefined): ResourceLibraryScope {
  return ["all", "central", "mine", "pending"].includes(value ?? "")
    ? (value as ResourceLibraryScope)
    : "all";
}

function asSubject(
  value: string | undefined,
): EducationResourceSubjectArea | "all" {
  return EDUCATION_RESOURCE_SUBJECT_AREAS.includes(
    value as EducationResourceSubjectArea,
  )
    ? (value as EducationResourceSubjectArea)
    : "all";
}

function asCategory(
  value: string | undefined,
): EducationResourceCategory | "all" {
  return EDUCATION_RESOURCE_CATEGORIES.includes(
    value as EducationResourceCategory,
  )
    ? (value as EducationResourceCategory)
    : "all";
}

function asType(
  value: string | undefined,
): EducationResourceType | "all" {
  return EDUCATION_RESOURCE_TYPES.includes(
    value as EducationResourceType,
  )
    ? (value as EducationResourceType)
    : "all";
}

function asAge(value: string | undefined) {
  if (!value) return null;

  const parsed = Number.parseInt(value, 10);

  return Number.isInteger(parsed) && parsed >= 3 && parsed <= 25
    ? parsed
    : null;
}

const copy = {
  tr: {
    eyebrow: "EĞİTİM KAYNAKLARI",
    title: "Kaynak Kütüphanesi",
    description:
      "Kendi ders materyallerini oluştur, kurumun ortak kaynaklarını kullan ve faydalı içerikleri ortak kütüphaneye öner.",
    stats: {
      visible: "GÖRÜNEN KAYNAK",
      central: "ORTAK KAYNAK",
      mine: "KAYNAKLARIM",
      pending: "ONAY BEKLEYEN",
    },
  },
  de: {
    eyebrow: "UNTERRICHTSMATERIALIEN",
    title: "Materialbibliothek",
    description:
      "Eigene Unterrichtsmaterialien verwalten, gemeinsame Ressourcen nutzen und hilfreiche Inhalte für die zentrale Bibliothek vorschlagen.",
    stats: {
      visible: "SICHTBARE MATERIALIEN",
      central: "GEMEINSAME MATERIALIEN",
      mine: "MEINE MATERIALIEN",
      pending: "AUSSTEHENDE FREIGABEN",
    },
  },
} satisfies Record<AppLocale, unknown>;

export default async function ResourceLibraryPage({
  searchParams,
}: PageProps) {
  const currentUser = await requirePermission(
    "education.resources.view",
  );

  const locale = ((await getLocale()) === "de" ? "de" : "tr") as AppLocale;
  const labels = copy[locale] as (typeof copy)["tr"];
  const params = await searchParams;

  const requestedScope = asScope(params.scope);
  const canReview = hasPermission(
    currentUser.role,
    "education.resources.approve",
  );

  const scope =
    requestedScope === "pending" && !canReview
      ? "mine"
      : requestedScope;

  const result = await getResourceLibrary(currentUser, {
    scope,
    search: params.q,
    subjectArea: asSubject(params.subject),
    resourceCategory: asCategory(params.category),
    resourceType: asType(params.type),
    age: asAge(params.age),
    includeInactive:
      scope === "mine" ||
      hasPermission(currentUser.role, "education.resources.manageAll"),
    limit: 150,
  });

  const items = result.items;

  const centralCount = items.filter(
    (item) =>
      item.visibility === "central" &&
      item.approvalStatus === "approved" &&
      item.status === "active",
  ).length;

  const mineCount = items.filter(
    (item) => item.ownerUserId === currentUser.id,
  ).length;

  const pendingCount = items.filter(
    (item) => item.approvalStatus === "pending",
  ).length;

  return (
    <main className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
      <PageHeader
        eyebrow={labels.eyebrow}
        title={labels.title}
        description={labels.description}
      />

      <section className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          title={labels.stats.visible}
          value={items.length}
          tone="blue"
        />
        <StatCard
          title={labels.stats.central}
          value={centralCount}
          tone="emerald"
        />
        <StatCard
          title={labels.stats.mine}
          value={mineCount}
          tone="violet"
        />
        <StatCard
          title={labels.stats.pending}
          value={pendingCount}
          tone="amber"
        />
      </section>

      <ResourceLibraryWorkspace
        locale={locale}
        currentUserId={currentUser.id}
        canManageOwn={hasPermission(
          currentUser.role,
          "education.resources.manageOwn",
        )}
        canManageAll={hasPermission(
          currentUser.role,
          "education.resources.manageAll",
        )}
        canReview={canReview}
        activeScope={scope}
        initialItems={items}
        loadError={result.error}
        initialFilters={{
          q: params.q ?? "",
          subject: asSubject(params.subject),
          category: asCategory(params.category),
          type: asType(params.type),
          age: params.age ?? "",
        }}
      />
    </main>
  );
}