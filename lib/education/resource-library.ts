import "server-only";

import type { AppUser } from "@/lib/auth";
import {
  getEducationResourceUsageByResourceId,
} from "@/lib/education/resource-usage";
import { hasPermission } from "@/lib/permissions";
import {
  EDUCATION_RESOURCE_BUCKET,
  type EducationResourceApprovalStatus,
  type EducationResourceCategory,
  type EducationResourceSourceOrigin,
  type EducationResourceStatus,
  type EducationResourceSubjectArea,
  type EducationResourceType,
  type EducationResourceUsageFilter,
  type EducationResourceView,
  type EducationResourceVisibility,
} from "@/lib/education/resources";
import { supabaseAdmin } from "@/lib/supabase/admin";

type ResourceRow = {
  id: string;
  title: string;
  description: string | null;
  resource_type: EducationResourceType;
  resource_category: EducationResourceCategory;
  subject_area: EducationResourceSubjectArea;
  age_min: number | null;
  age_max: number | null;
  external_url: string | null;
  storage_bucket: string | null;
  storage_path: string | null;
  original_file_name: string | null;
  mime_type: string | null;
  file_size_bytes: number | null;
  usage_note: string | null;
  owner_user_id: string;
  visibility: EducationResourceVisibility;
  approval_status: EducationResourceApprovalStatus;
  status: EducationResourceStatus;
  source_origin: EducationResourceSourceOrigin;
  created_at: string;
  updated_at: string;
};

type UserProfileRow = {
  id: string;
  full_name: string;
};

type TagRow = {
  id: string;
  name: string;
};

type TagLinkRow = {
  resource_id: string;
  tag_id: string;
};

export type ResourceLibraryScope =
  | "all"
  | "central"
  | "mine"
  | "pending";

export type ResourceLibraryFilters = {
  scope?: ResourceLibraryScope;
  search?: string;

  subjectArea?:
    | EducationResourceSubjectArea
    | "all";

  resourceCategory?:
    | EducationResourceCategory
    | "all";

  resourceType?:
    | EducationResourceType
    | "all";

  age?: number | null;

  usage?: EducationResourceUsageFilter;

  includeInactive?: boolean;

  limit?: number;
};

export type ResourceLibraryResult = {
  items: EducationResourceView[];
  error: boolean;
};

export function canViewEducationResource(
  user: AppUser,
  resource: Pick<
    ResourceRow,
    | "owner_user_id"
    | "visibility"
    | "approval_status"
    | "status"
  >,
) {
  if (
    !hasPermission(
      user.role,
      "education.resources.view",
    )
  ) {
    return false;
  }

  if (
    hasPermission(
      user.role,
      "education.resources.manageAll",
    )
  ) {
    return true;
  }

  if (
    resource.owner_user_id ===
    user.id
  ) {
    return true;
  }

  return (
    resource.visibility ===
      "central" &&
    resource.approval_status ===
      "approved" &&
    resource.status === "active"
  );
}

export function canManageEducationResource(
  user: AppUser,
  resource: Pick<
    ResourceRow,
    | "owner_user_id"
    | "visibility"
    | "approval_status"
  >,
) {
  if (
    hasPermission(
      user.role,
      "education.resources.manageAll",
    )
  ) {
    return true;
  }

  if (
    !hasPermission(
      user.role,
      "education.resources.manageOwn",
    )
  ) {
    return false;
  }

  if (
    resource.owner_user_id !==
    user.id
  ) {
    return false;
  }

  return (
    resource.visibility ===
      "private" &&
    resource.approval_status !==
      "pending"
  );
}

export function canSubmitEducationResource(
  user: AppUser,
  resource: Pick<
    ResourceRow,
    | "owner_user_id"
    | "visibility"
    | "approval_status"
    | "status"
  >,
) {
  if (
    !hasPermission(
      user.role,
      "education.resources.manageOwn",
    )
  ) {
    return false;
  }

  return (
    resource.owner_user_id ===
      user.id &&
    resource.visibility ===
      "private" &&
    resource.status ===
      "active" &&
    [
      "draft",
      "rejected",
    ].includes(
      resource.approval_status,
    )
  );
}

export function canReviewEducationResources(
  user: AppUser,
) {
  return hasPermission(
    user.role,
    "education.resources.approve",
  );
}

function normalizeSearch(
  value: string | undefined,
) {
  return (
    value
      ?.trim()
      .slice(0, 120) ?? ""
  );
}
async function getResourceIdsByTagSearch(
  search: string,
) {
  if (!search) {
    return [] as string[];
  }

  const tagResponse =
    await supabaseAdmin
      .from(
        "education_resource_tags",
      )
      .select("id")
      .ilike(
        "name",
        `%${search}%`,
      )
      .limit(100);

  if (tagResponse.error) {
    console.error(
      "[Kaynak etiket araması yapılamadı]",
      {
        search,
        message:
          tagResponse.error
            .message,
        code:
          tagResponse.error
            .code,
      },
    );

    return [] as string[];
  }

  const tagIds =
    Array.from(
      new Set(
        (
          tagResponse.data ??
          []
        ).map(
          (tag) =>
            String(
              tag.id,
            ),
        ),
      ),
    );

  if (
    tagIds.length === 0
  ) {
    return [] as string[];
  }

  const linkResponse =
    await supabaseAdmin
      .from(
        "education_resource_tag_links",
      )
      .select(
        "resource_id",
      )
      .in(
        "tag_id",
        tagIds,
      )
      .limit(1000);

  if (linkResponse.error) {
    console.error(
      "[Etikete bağlı kaynaklar alınamadı]",
      {
        search,
        message:
          linkResponse.error
            .message,
        code:
          linkResponse.error
            .code,
      },
    );

    return [] as string[];
  }

  return Array.from(
    new Set(
      (
        linkResponse.data ??
        []
      ).map(
        (link) =>
          String(
            link.resource_id,
          ),
      ),
    ),
  );
}

function normalizeLimit(
  value: number | undefined,
) {
  if (
    !value ||
    !Number.isFinite(value)
  ) {
    return 100;
  }

  return Math.min(
    Math.max(
      Math.trunc(value),
      1,
    ),
    250,
  );
}

async function getSignedUrl(
  row: ResourceRow,
) {
  if (
    !row.storage_path ||
    !row.storage_bucket
  ) {
    return null;
  }

  const {
    data,
    error,
  } =
    await supabaseAdmin.storage
      .from(row.storage_bucket)
      .createSignedUrl(
        row.storage_path,
        60 * 60,
      );

  if (error) {
    console.error(
      "[Kaynak dosyası için signed URL oluşturulamadı]",
      {
        resourceId: row.id,
        bucket:
          row.storage_bucket,
        path: row.storage_path,
        message:
          error.message,
      },
    );

    return null;
  }

  return data.signedUrl;
}

async function enrichResources(
  user: AppUser,
  rows: ResourceRow[],
) {
  if (rows.length === 0) {
    return [] as EducationResourceView[];
  }

  const resourceIds =
    rows.map(
      (row) => row.id,
    );

  const ownerIds = Array.from(
    new Set(
      rows.map(
        (row) =>
          row.owner_user_id,
      ),
    ),
  );

  const [
    ownerResponse,
    linkResponse,
    usageResult,
  ] = await Promise.all([
    supabaseAdmin
      .from("user_profiles")
      .select(
        "id, full_name",
      )
      .in("id", ownerIds),

    supabaseAdmin
      .from(
        "education_resource_tag_links",
      )
      .select(
        "resource_id, tag_id",
      )
      .in(
        "resource_id",
        resourceIds,
      ),

    getEducationResourceUsageByResourceId(
      user,
      resourceIds,
    ),
  ]);

  if (ownerResponse.error) {
    console.error(
      "[Kaynak sahipleri alınamadı]",
      {
        message:
          ownerResponse.error
            .message,
        code:
          ownerResponse.error.code,
      },
    );
  }

  if (linkResponse.error) {
    console.error(
      "[Kaynak etiket bağlantıları alınamadı]",
      {
        message:
          linkResponse.error
            .message,
        code:
          linkResponse.error.code,
      },
    );
  }

  const owners =
    (ownerResponse.data ??
      []) as UserProfileRow[];

  const ownerNameById =
    new Map(
      owners.map(
        (owner) => [
          owner.id,
          owner.full_name,
        ],
      ),
    );

  const links =
    (linkResponse.data ??
      []) as TagLinkRow[];

  const tagIds =
    Array.from(
      new Set(
        links.map(
          (link) =>
            link.tag_id,
        ),
      ),
    );

  let tags: TagRow[] = [];

  if (tagIds.length > 0) {
    const tagResponse =
      await supabaseAdmin
        .from(
          "education_resource_tags",
        )
        .select("id, name")
        .in(
          "id",
          tagIds,
        );

    if (tagResponse.error) {
      console.error(
        "[Kaynak etiketleri alınamadı]",
        {
          message:
            tagResponse.error
              .message,
          code:
            tagResponse.error
              .code,
        },
      );
    } else {
      tags =
        (tagResponse.data ??
          []) as TagRow[];
    }
  }

  const tagNameById =
    new Map(
      tags.map(
        (tag) => [
          tag.id,
          tag.name,
        ],
      ),
    );

  const tagsByResourceId =
    new Map<
      string,
      string[]
    >();

  for (const link of links) {
    const name =
      tagNameById.get(
        link.tag_id,
      );

    if (!name) {
      continue;
    }

    const current =
      tagsByResourceId.get(
        link.resource_id,
      ) ?? [];

    current.push(name);

    tagsByResourceId.set(
      link.resource_id,
      current,
    );
  }

  return Promise.all(
    rows.map(
      async (
        row,
      ): Promise<EducationResourceView> => ({
        id: row.id,
        title: row.title,

        description:
          row.description,

        resourceType:
          row.resource_type,

        resourceCategory:
          row.resource_category,

        subjectArea:
          row.subject_area,

        ageMin:
          row.age_min,

        ageMax:
          row.age_max,

        externalUrl:
          row.external_url,

        signedUrl:
          await getSignedUrl(
            row,
          ),

        originalFileName:
          row.original_file_name,

        mimeType:
          row.mime_type,

        fileSizeBytes:
          row.file_size_bytes,

        usageNote:
          row.usage_note,

        ownerUserId:
          row.owner_user_id,

        ownerName:
          ownerNameById.get(
            row.owner_user_id,
          ) ?? null,

        visibility:
          row.visibility,

        approvalStatus:
          row.approval_status,

        status:
          row.status,

        sourceOrigin:
          row.source_origin,

        tags:
          (
            tagsByResourceId.get(
              row.id,
            ) ?? []
          ).sort(
            (
              first,
              second,
            ) =>
              first.localeCompare(
                second,
                "tr",
              ),
          ),

        usage:
          usageResult.byResourceId.get(
            row.id,
          ) ?? {
            globalCount: 0,
            classCount: 0,
            totalCount: 0,
            locations: [],
            loadError:
              usageResult.error,
          },

        createdAt:
          row.created_at,

        updatedAt:
          row.updated_at,
      }),
    ),
  );
}

export async function getEducationResourceById(
  user: AppUser,
  resourceId: string,
) {
  const {
    data,
    error,
  } =
    await supabaseAdmin
      .from(
        "education_resources",
      )
      .select(
        "id, title, description, resource_type, resource_category, subject_area, age_min, age_max, external_url, storage_bucket, storage_path, original_file_name, mime_type, file_size_bytes, usage_note, owner_user_id, visibility, approval_status, status, source_origin, created_at, updated_at",
      )
      .eq(
        "id",
        resourceId,
      )
      .maybeSingle();

  if (error) {
    console.error(
      "[Kaynak alınamadı]",
      {
        resourceId,
        message:
          error.message,
        code:
          error.code,
      },
    );

    return null;
  }

  if (!data) {
    return null;
  }

  const row =
    data as ResourceRow;

  if (
    !canViewEducationResource(
      user,
      row,
    )
  ) {
    return null;
  }

  const [item] =
    await enrichResources(
      user,
      [row],
    );

  return item ?? null;
}

export async function getResourceLibrary(
  user: AppUser,
  filters: ResourceLibraryFilters = {},
): Promise<ResourceLibraryResult> {
  if (
    !hasPermission(
      user.role,
      "education.resources.view",
    )
  ) {
    return {
      items: [],
      error: false,
    };
  }

  const scope =
    filters.scope ?? "all";

 const search =
  normalizeSearch(
    filters.search,
  );

const safeSearch =
  search
    .replace(
      /[%_,()]/g,
      " ",
    )
    .replace(
      /\s+/g,
      " ",
    )
    .trim();

const tagResourceIds =
  safeSearch
    ? await getResourceIdsByTagSearch(
        safeSearch,
      )
    : [];

const limit =
  normalizeLimit(
    filters.limit,
  );

  let query =
    supabaseAdmin
      .from(
        "education_resources",
      )
      .select(
        "id, title, description, resource_type, resource_category, subject_area, age_min, age_max, external_url, storage_bucket, storage_path, original_file_name, mime_type, file_size_bytes, usage_note, owner_user_id, visibility, approval_status, status, source_origin, created_at, updated_at",
      )
      .order(
        "updated_at",
        {
          ascending: false,
        },
      )
      .limit(limit);

  if (
    !filters.includeInactive
  ) {
    query =
      query.eq(
        "status",
        "active",
      );
  }

  if (
    filters.subjectArea &&
    filters.subjectArea !==
      "all"
  ) {
    query =
      query.eq(
        "subject_area",
        filters.subjectArea,
      );
  }

  if (
    filters.resourceCategory &&
    filters.resourceCategory !==
      "all"
  ) {
    query =
      query.eq(
        "resource_category",
        filters.resourceCategory,
      );
  }

  if (
    filters.resourceType &&
    filters.resourceType !==
      "all"
  ) {
    query =
      query.eq(
        "resource_type",
        filters.resourceType,
      );
  }

  if (
    typeof filters.age ===
    "number"
  ) {
    query =
      query
        .or(
          `age_min.is.null,age_min.lte.${filters.age}`,
        )
        .or(
          `age_max.is.null,age_max.gte.${filters.age}`,
        );
  }

  if (safeSearch) {
  const searchFilters = [
    `title.ilike.%${safeSearch}%`,
    `description.ilike.%${safeSearch}%`,
    `usage_note.ilike.%${safeSearch}%`,
  ];

  if (
    tagResourceIds.length >
    0
  ) {
    searchFilters.push(
      `id.in.(${tagResourceIds.join(
        ",",
      )})`,
    );
  }

  query =
    query.or(
      searchFilters.join(
        ",",
      ),
    );
}

  if (
    hasPermission(
      user.role,
      "education.resources.manageAll",
    )
  ) {
    if (
      scope === "central"
    ) {
      query =
        query
          .eq(
            "visibility",
            "central",
          )
          .eq(
            "approval_status",
            "approved",
          );
    } else if (
      scope === "mine"
    ) {
      query =
        query.eq(
          "owner_user_id",
          user.id,
        );
    } else if (
      scope === "pending"
    ) {
      query =
        query.eq(
          "approval_status",
          "pending",
        );
    }
  } else {
    if (
      scope === "central"
    ) {
      query =
        query
          .eq(
            "visibility",
            "central",
          )
          .eq(
            "approval_status",
            "approved",
          );
    } else if (
      scope === "mine"
    ) {
      query =
        query.eq(
          "owner_user_id",
          user.id,
        );
    } else if (
      scope === "pending"
    ) {
      query =
        query
          .eq(
            "owner_user_id",
            user.id,
          )
          .eq(
            "approval_status",
            "pending",
          );
    } else {
      query =
        query.or(
          `owner_user_id.eq.${user.id},and(visibility.eq.central,approval_status.eq.approved)`,
        );
    }
  }

  const {
    data,
    error,
  } = await query;

  if (error) {
    console.error(
      "[Kaynak kütüphanesi alınamadı]",
      {
        userId: user.id,
        scope,
        message:
          error.message,
        code:
          error.code,
      },
    );

    return {
      items: [],
      error: true,
    };
  }

  const rows =
    (data ?? []) as ResourceRow[];

  const visibleRows =
    rows.filter(
      (row) =>
        canViewEducationResource(
          user,
          row,
        ),
    );

  const enrichedItems =
  await enrichResources(
    user,
    visibleRows,
  );

const usageFilter =
  filters.usage ?? "all";

const filteredItems =
  usageFilter === "used"
    ? enrichedItems.filter(
        (item) =>
          item.usage.totalCount >
          0,
      )
    : usageFilter === "unused"
      ? enrichedItems.filter(
          (item) =>
            item.usage.totalCount ===
              0 &&
            !item.usage.loadError,
        )
      : enrichedItems;

return {
  items: filteredItems,
  error: false,
};
}

export function getEducationResourceStoragePrefix(
  userId: string,
) {
  return `resource-library/${userId}`;
}

export function isEducationResourceStoragePathAllowed(
  user: AppUser,
  path: string,
) {
  if (
    hasPermission(
      user.role,
      "education.resources.manageAll",
    )
  ) {
    return path.startsWith(
      "resource-library/",
    );
  }

  return path.startsWith(
    `${getEducationResourceStoragePrefix(
      user.id,
    )}/`,
  );
}

export function getEducationResourceBucket() {
  return EDUCATION_RESOURCE_BUCKET;
}