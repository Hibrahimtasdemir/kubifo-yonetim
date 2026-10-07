import "server-only";

import type { AppUser } from "@/lib/auth";
import {
  getResourceLibrary,
} from "@/lib/education/resource-library";
import {
  EDUCATION_RESOURCE_BUCKET,
  getAgeRangeLabel,
  type EducationResourceApprovalStatus,
  type EducationResourceCategory,
  type EducationResourceStatus,
  type EducationResourceSubjectArea,
  type EducationResourceType,
  type EducationResourceVisibility,
} from "@/lib/education/resources";
import { hasPermission } from "@/lib/permissions";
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
  owner_user_id: string;
  visibility: EducationResourceVisibility;
  approval_status: EducationResourceApprovalStatus;
  status: EducationResourceStatus;
};

type ResourceLinkRow = {
  id: string;
  curriculum_week_id: string;
  education_resource_id: string;
  subject_area: string;
  usage_note: string | null;
  sort_order: number;
};

type ClassResourceLinkRow = ResourceLinkRow & {
  class_curriculum_assignment_id: string;
};

type UserProfileRow = {
  id: string;
  full_name: string;
};

export type CurriculumLibraryResourceView = {
  id: string;
  title: string;
  description: string | null;
  resourceType: EducationResourceType;
  resourceCategory: EducationResourceCategory;
  subjectArea: EducationResourceSubjectArea;
  ageMin: number | null;
  ageMax: number | null;
  ageLabel: string | null;
  originalFileName: string | null;
  mimeType: string | null;
  fileSizeBytes: number | null;
  openUrl: string | null;
  ownerUserId: string;
  ownerName: string | null;
  visibility: EducationResourceVisibility;
  approvalStatus: EducationResourceApprovalStatus;
  status: EducationResourceStatus;
};

export type CurriculumResourceLinkView = {
  id: string;
  subjectArea: string;
  usageNote: string | null;
  sortOrder: number;
  resource: CurriculumLibraryResourceView;
};

export type LessonPreparationResourceWorkspace = {
  globalResources: CurriculumResourceLinkView[];
  classResources: CurriculumResourceLinkView[];
  selectableResources: CurriculumLibraryResourceView[];
  error: boolean;
};

async function createResourceView(
  row: ResourceRow,
  ownerNameById: Map<string, string>,
): Promise<CurriculumLibraryResourceView> {
  let signedUrl: string | null = null;

  if (
    row.status === "active" &&
    row.storage_bucket === EDUCATION_RESOURCE_BUCKET &&
    row.storage_path
  ) {
    const signedUrlResponse = await supabaseAdmin.storage
      .from(EDUCATION_RESOURCE_BUCKET)
      .createSignedUrl(row.storage_path, 60 * 60);

    if (signedUrlResponse.error) {
      console.error(
        "[Sınıf müfredat kaynağı için signed URL oluşturulamadı]",
        {
          resourceId: row.id,
          message: signedUrlResponse.error.message,
        },
      );
    }

    signedUrl = signedUrlResponse.data?.signedUrl ?? null;
  }

  return {
    id: row.id,
    title: row.title,
    description: row.description,
    resourceType: row.resource_type,
    resourceCategory: row.resource_category,
    subjectArea: row.subject_area,
    ageMin: row.age_min,
    ageMax: row.age_max,
    ageLabel: getAgeRangeLabel(
      row.age_min,
      row.age_max,
    ),
    originalFileName: row.original_file_name,
    mimeType: row.mime_type,
    fileSizeBytes: row.file_size_bytes,
    openUrl:
      row.status === "active"
        ? row.external_url ?? signedUrl
        : null,
    ownerUserId: row.owner_user_id,
    ownerName:
      ownerNameById.get(row.owner_user_id) ?? null,
    visibility: row.visibility,
    approvalStatus: row.approval_status,
    status: row.status,
  };
}

function sortLinks(
  first: CurriculumResourceLinkView,
  second: CurriculumResourceLinkView,
) {
  if (first.subjectArea !== second.subjectArea) {
    return first.subjectArea.localeCompare(
      second.subjectArea,
    );
  }

  if (first.sortOrder !== second.sortOrder) {
    return first.sortOrder - second.sortOrder;
  }

  return first.resource.title.localeCompare(
    second.resource.title,
    "tr",
  );
}

export async function getLessonPreparationResourceWorkspace(
  currentUser: AppUser,
  classCurriculumAssignmentId: string,
  curriculumWeekId: string,
): Promise<LessonPreparationResourceWorkspace> {
  const libraryScope = hasPermission(
    currentUser.role,
    "education.resources.manageAll",
  )
    ? "central"
    : "all";

  const [
    globalLinksResponse,
    classLinksResponse,
    libraryResult,
  ] = await Promise.all([
    supabaseAdmin
      .from("curriculum_week_resource_links")
      .select(
        "id, curriculum_week_id, education_resource_id, subject_area, usage_note, sort_order",
      )
      .eq("curriculum_week_id", curriculumWeekId)
      .order("subject_area")
      .order("sort_order"),

    supabaseAdmin
      .from("class_curriculum_week_resource_links")
      .select(
        "id, class_curriculum_assignment_id, curriculum_week_id, education_resource_id, subject_area, usage_note, sort_order",
      )
      .eq(
        "class_curriculum_assignment_id",
        classCurriculumAssignmentId,
      )
      .eq("curriculum_week_id", curriculumWeekId)
      .order("subject_area")
      .order("sort_order"),

    getResourceLibrary(currentUser, {
      scope: libraryScope,
      includeInactive: false,
      limit: 250,
    }),
  ]);

  if (globalLinksResponse.error) {
    console.error(
      "[Global müfredat kaynak bağlantıları alınamadı]",
      {
        curriculumWeekId,
        message: globalLinksResponse.error.message,
        code: globalLinksResponse.error.code,
      },
    );
  }

  if (classLinksResponse.error) {
    console.error(
      "[Sınıf müfredat kaynak bağlantıları alınamadı]",
      {
        classCurriculumAssignmentId,
        curriculumWeekId,
        message: classLinksResponse.error.message,
        code: classLinksResponse.error.code,
      },
    );
  }

  const globalLinks =
    (globalLinksResponse.data ??
      []) as ResourceLinkRow[];

  const classLinks =
    (classLinksResponse.data ??
      []) as ClassResourceLinkRow[];

  const linkedResourceIds = Array.from(
    new Set(
      [...globalLinks, ...classLinks].map(
        (link) => link.education_resource_id,
      ),
    ),
  );

  let linkedResourceRows: ResourceRow[] = [];

  if (linkedResourceIds.length > 0) {
    const resourcesResponse = await supabaseAdmin
      .from("education_resources")
      .select(
        "id, title, description, resource_type, resource_category, subject_area, age_min, age_max, external_url, storage_bucket, storage_path, original_file_name, mime_type, file_size_bytes, owner_user_id, visibility, approval_status, status",
      )
      .in("id", linkedResourceIds);

    if (resourcesResponse.error) {
      console.error(
        "[Bağlı müfredat kaynakları alınamadı]",
        {
          classCurriculumAssignmentId,
          curriculumWeekId,
          message: resourcesResponse.error.message,
          code: resourcesResponse.error.code,
        },
      );
    } else {
      linkedResourceRows =
        (resourcesResponse.data ??
          []) as ResourceRow[];
    }
  }

  const ownerIds = Array.from(
    new Set(
      linkedResourceRows.map(
        (resource) => resource.owner_user_id,
      ),
    ),
  );

  let ownerRows: UserProfileRow[] = [];

  if (ownerIds.length > 0) {
    const ownersResponse = await supabaseAdmin
      .from("user_profiles")
      .select("id, full_name")
      .in("id", ownerIds);

    if (ownersResponse.error) {
      console.error(
        "[Müfredat kaynak sahipleri alınamadı]",
        {
          message: ownersResponse.error.message,
          code: ownersResponse.error.code,
        },
      );
    } else {
      ownerRows =
        (ownersResponse.data ??
          []) as UserProfileRow[];
    }
  }

  const ownerNameById = new Map(
    ownerRows.map((owner) => [
      owner.id,
      owner.full_name,
    ]),
  );

  const linkedViews = await Promise.all(
    linkedResourceRows.map((resource) =>
      createResourceView(
        resource,
        ownerNameById,
      ),
    ),
  );

  const linkedResourceById = new Map(
    linkedViews.map((resource) => [
      resource.id,
      resource,
    ]),
  );

  /*
   * Global recommendations are institutional resources.
   * If a resource later becomes inactive or loses its central
   * approval, teachers must no longer receive it as an official
   * recommendation.
   */
  const globalResources = globalLinks
    .map((link) => {
      const resource = linkedResourceById.get(
        link.education_resource_id,
      );

      if (
        !resource ||
        resource.status !== "active" ||
        resource.visibility !== "central" ||
        resource.approvalStatus !== "approved"
      ) {
        return null;
      }

      return {
        id: link.id,
        subjectArea: link.subject_area,
        usageNote: link.usage_note,
        sortOrder: link.sort_order,
        resource,
      };
    })
    .filter(
      (
        item,
      ): item is CurriculumResourceLinkView =>
        item !== null,
    )
    .sort(sortLinks);

  /*
   * Class-specific links are visible inside the authorized
   * class context even when the resource belongs privately
   * to another teacher assigned to the same class.
   *
   * This does not make that private resource visible in the
   * general Resource Library.
   */
  const classResources = classLinks
    .map((link) => {
      const resource = linkedResourceById.get(
        link.education_resource_id,
      );

      if (!resource) {
        return null;
      }

      return {
        id: link.id,
        subjectArea: link.subject_area,
        usageNote: link.usage_note,
        sortOrder: link.sort_order,
        resource,
      };
    })
    .filter(
      (
        item,
      ): item is CurriculumResourceLinkView =>
        item !== null,
    )
    .sort(sortLinks);

  /*
   * Teacher:
   *   - own active resources, regardless of approval state
   *   - active approved central resources
   *
   * Admin:
   *   - central approved resources
   *
   * Admin-created resources are central by default in the
   * existing Resource Library workflow.
   */
  const selectableResources =
    libraryResult.items
      .filter(
        (resource) =>
          resource.status === "active" &&
          (
            (
              resource.visibility === "central" &&
              resource.approvalStatus === "approved"
            ) ||
            resource.ownerUserId === currentUser.id
          ),
      )
      .map(
        (
          resource,
        ): CurriculumLibraryResourceView => ({
          id: resource.id,
          title: resource.title,
          description: resource.description,
          resourceType: resource.resourceType,
          resourceCategory:
            resource.resourceCategory,
          subjectArea: resource.subjectArea,
          ageMin: resource.ageMin,
          ageMax: resource.ageMax,
          ageLabel: getAgeRangeLabel(
            resource.ageMin,
            resource.ageMax,
          ),
          originalFileName:
            resource.originalFileName,
          mimeType: resource.mimeType,
          fileSizeBytes:
            resource.fileSizeBytes,
          openUrl:
            resource.externalUrl ??
            resource.signedUrl,
          ownerUserId: resource.ownerUserId,
          ownerName: resource.ownerName,
          visibility: resource.visibility,
          approvalStatus:
            resource.approvalStatus,
          status: resource.status,
        }),
      )
      .sort((first, second) =>
        first.title.localeCompare(
          second.title,
          "tr",
        ),
      );

  return {
    globalResources,
    classResources,
    selectableResources,
    error:
      Boolean(globalLinksResponse.error) ||
      Boolean(classLinksResponse.error) ||
      libraryResult.error,
  };
}