import { getLocale, getTranslations } from "next-intl/server";
import {
  requireClassLessonPreparationAccess,
  requirePermission,
} from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";
import {
  EDUCATION_RESOURCE_CATEGORIES,
  EDUCATION_RESOURCE_SUBJECT_AREAS,
  EDUCATION_RESOURCE_TYPES,
  type EducationResourceCategory,
  type EducationResourceSubjectArea,
  type EducationResourceType,
  type EducationResourceUsageFilter,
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
    usage?: string;
    create?: string;
    returnTo?: string;
  }>;
};

type ResourceStatIconType = "visible" | "central" | "mine" | "pending";

function ResourceStatIcon({ type }: { type: ResourceStatIconType }) {
  const common = {
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 2,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    className: "h-5 w-5",
    "aria-hidden": true,
  };

  if (type === "visible") {
    return (
      <svg {...common}>
        <path d="M3 7h7l2 2h9v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z" />
        <path d="M3 7V5a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2" />
      </svg>
    );
  }

  if (type === "central") {
    return (
      <svg {...common}>
        <circle cx="12" cy="8" r="3" />
        <path d="M5 20a7 7 0 0 1 14 0" />
        <path d="M5 9H3v5h4" />
        <path d="M19 9h2v5h-4" />
      </svg>
    );
  }

  if (type === "mine") {
    return (
      <svg {...common}>
        <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
        <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2Z" />
        <path d="M8 7h7" />
        <path d="M8 11h5" />
      </svg>
    );
  }

  return (
    <svg {...common}>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </svg>
  );
}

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
const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

type LessonPreparationReturnContext = {
  path: string;
  classId: string;
  weekId: string;
};
function asUsage(
  value: string | undefined,
): EducationResourceUsageFilter {
  if (
    value === "used" ||
    value === "unused"
  ) {
    return value;
  }

  return "all";
}
function asLessonPreparationReturnContext(
  value: string | undefined,
): LessonPreparationReturnContext | null {
  if (!value) {
    return null;
  }

  const segments = value.split("/");

  if (
    segments.length !== 6 ||
    segments[0] !== "" ||
    segments[1] !== "siniflar" ||
    segments[3] !== "mufredat" ||
    segments[5] !== "ders-hazirligi"
  ) {
    return null;
  }

  const classId = segments[2];
  const weekId = segments[4];

  if (
    !UUID_PATTERN.test(classId) ||
    !UUID_PATTERN.test(weekId)
  ) {
    return null;
  }

  return {
    path: value,
    classId,
    weekId,
  };
}

const copy = {
  tr: {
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
  const params = await searchParams;

  const currentUser = await requirePermission(
    "education.resources.view",
  );

  const returnContext =
    asLessonPreparationReturnContext(
      params.returnTo,
    );

  if (returnContext) {
    await requireClassLessonPreparationAccess(
      returnContext.classId,
    );
  }

  const [localeValue, auditT] = await Promise.all([
    getLocale(),
    getTranslations("FinalI18nAudit8.resources"),
  ]);
  const locale = (localeValue === "de" ? "de" : "tr") as AppLocale;
  const labels = {
    ...(copy[locale] as (typeof copy)["tr"]),
    eyebrow: auditT("eyebrow"),
  };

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
    usage: asUsage(params.usage),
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
    <main className="min-h-screen bg-transparent p-4 text-slate-900 sm:p-6 md:p-8">
      <div className="mx-auto w-full max-w-[1320px]">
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
            icon={<ResourceStatIcon type="visible" />}
          />
          <StatCard
            title={labels.stats.central}
            value={centralCount}
            tone="emerald"
            icon={<ResourceStatIcon type="central" />}
          />
          <StatCard
            title={labels.stats.mine}
            value={mineCount}
            tone="brand"
            icon={<ResourceStatIcon type="mine" />}
          />
          <StatCard
            title={labels.stats.pending}
            value={pendingCount}
            tone="amber"
            icon={<ResourceStatIcon type="pending" />}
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
          openCreateOnLoad={
  params.create === "1"
}
returnTo={
  returnContext?.path ?? null
}
          initialFilters={{
            q: params.q ?? "",
            subject: asSubject(params.subject),
            category: asCategory(params.category),
            type: asType(params.type),
            age: params.age ?? "",
            usage: asUsage(params.usage),
          }}
        />
      </div>
    </main>
  );
}
