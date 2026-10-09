import {
  ACCEPTED_LESSON_RESOURCE_MIME_TYPES,
  LESSON_RESOURCE_BUCKET,
  LESSON_RESOURCE_TYPES,
  MAX_LESSON_RESOURCE_BYTES,
  type LessonResourceType,
} from "@/lib/curriculum/lesson-preparation";

export const EDUCATION_RESOURCE_BUCKET =
  LESSON_RESOURCE_BUCKET;

export const MAX_EDUCATION_RESOURCE_BYTES =
  MAX_LESSON_RESOURCE_BYTES;

export const EDUCATION_RESOURCE_TYPES =
  LESSON_RESOURCE_TYPES;

export type EducationResourceType =
  LessonResourceType;

export const EDUCATION_RESOURCE_CATEGORIES = [
  "lesson_plan",
  "worksheet",
  "game",
  "visual",
  "video",
  "teacher_guide",
  "classroom_material",
  "family_activity",
  "other",
] as const;

export type EducationResourceCategory =
  (typeof EDUCATION_RESOURCE_CATEGORIES)[number];

export const EDUCATION_RESOURCE_SUBJECT_AREAS = [
  "general",
  "itikat",
  "siyer",
  "ahlak",
  "ibadet",
  "quran",
  "tajweed",
  "turkish",
] as const;

export type EducationResourceSubjectArea =
  (typeof EDUCATION_RESOURCE_SUBJECT_AREAS)[number];

export const EDUCATION_RESOURCE_VISIBILITIES = [
  "private",
  "central",
] as const;

export type EducationResourceVisibility =
  (typeof EDUCATION_RESOURCE_VISIBILITIES)[number];

export const EDUCATION_RESOURCE_APPROVAL_STATUSES = [
  "draft",
  "pending",
  "approved",
  "rejected",
] as const;

export type EducationResourceApprovalStatus =
  (typeof EDUCATION_RESOURCE_APPROVAL_STATUSES)[number];

export const EDUCATION_RESOURCE_STATUSES = [
  "active",
  "inactive",
] as const;

export type EducationResourceStatus =
  (typeof EDUCATION_RESOURCE_STATUSES)[number];

export const EDUCATION_RESOURCE_SOURCE_ORIGINS = [
  "manual",
  "google_drive",
] as const;

export type EducationResourceSourceOrigin =
  (typeof EDUCATION_RESOURCE_SOURCE_ORIGINS)[number];

export const ACCEPTED_EDUCATION_RESOURCE_MIME_TYPES =
  ACCEPTED_LESSON_RESOURCE_MIME_TYPES;

export type EducationResourceUsageKind =
  | "global"
  | "class";
export type EducationResourceUsageFilter =
  | "all"
  | "used"
  | "unused";
export type EducationResourceUsageLocation = {
  kind: EducationResourceUsageKind;

  curriculumProgramId: string;
  curriculumProgramTitle: string;

  curriculumWeekId: string;
  weekNumber: number;
  mainTheme: string;

  classId: string | null;
  className: string | null;
};

export type EducationResourceUsageSummary = {
  globalCount: number;
  classCount: number;
  totalCount: number;

  locations: EducationResourceUsageLocation[];

  loadError: boolean;
};

export type EducationResourceView = {
  id: string;
  title: string;
  description: string | null;

  resourceType: EducationResourceType;
  resourceCategory: EducationResourceCategory;
  subjectArea: EducationResourceSubjectArea;

  ageMin: number | null;
  ageMax: number | null;

  externalUrl: string | null;
  signedUrl: string | null;

  originalFileName: string | null;
  mimeType: string | null;
  fileSizeBytes: number | null;

  usageNote: string | null;

  ownerUserId: string;
  ownerName: string | null;

  visibility: EducationResourceVisibility;
  approvalStatus: EducationResourceApprovalStatus;
  status: EducationResourceStatus;
  sourceOrigin: EducationResourceSourceOrigin;

  tags: string[];

  usage: EducationResourceUsageSummary;

  createdAt: string;
  updatedAt: string;
};

export function isEducationResourceCategory(
  value: string,
): value is EducationResourceCategory {
  return EDUCATION_RESOURCE_CATEGORIES.includes(
    value as EducationResourceCategory,
  );
}

export function isEducationResourceSubjectArea(
  value: string,
): value is EducationResourceSubjectArea {
  return EDUCATION_RESOURCE_SUBJECT_AREAS.includes(
    value as EducationResourceSubjectArea,
  );
}

export function isEducationResourceVisibility(
  value: string,
): value is EducationResourceVisibility {
  return EDUCATION_RESOURCE_VISIBILITIES.includes(
    value as EducationResourceVisibility,
  );
}

export function isEducationResourceApprovalStatus(
  value: string,
): value is EducationResourceApprovalStatus {
  return EDUCATION_RESOURCE_APPROVAL_STATUSES.includes(
    value as EducationResourceApprovalStatus,
  );
}

export function isEducationResourceStatus(
  value: string,
): value is EducationResourceStatus {
  return EDUCATION_RESOURCE_STATUSES.includes(
    value as EducationResourceStatus,
  );
}

export function isEducationResourceSourceOrigin(
  value: string,
): value is EducationResourceSourceOrigin {
  return EDUCATION_RESOURCE_SOURCE_ORIGINS.includes(
    value as EducationResourceSourceOrigin,
  );
}

export function getAgeRangeLabel(
  ageMin: number | null,
  ageMax: number | null,
) {
  if (
    ageMin === null &&
    ageMax === null
  ) {
    return null;
  }

  if (
    ageMin !== null &&
    ageMax === null
  ) {
    return `${ageMin}+`;
  }

  if (
    ageMin === null &&
    ageMax !== null
  ) {
    return `≤${ageMax}`;
  }

  if (ageMin === ageMax) {
    return String(ageMin);
  }

  return `${ageMin}–${ageMax}`;
}