export const LESSON_RESOURCE_TYPES = [
  "image",
  "word",
  "excel",
  "pdf",
  "presentation",
  "video",
  "website",
  "youtube",
  "other",
] as const;

export type LessonResourceType = (typeof LESSON_RESOURCE_TYPES)[number];

export const LESSON_RESOURCE_CATEGORIES = [
  "lesson_plan",
  "supporting_resource",
] as const;

export type LessonResourceCategory =
  (typeof LESSON_RESOURCE_CATEGORIES)[number];

export const LESSON_RESOURCE_TOPIC_TAGS = [
  "general",
  "itikat",
  "siyer",
  "ahlak",
  "ibadet",
] as const;

export type LessonResourceTopicTag =
  (typeof LESSON_RESOURCE_TOPIC_TAGS)[number];

export type LessonPreparationStatus = "draft" | "completed";

export const LESSON_RESOURCE_BUCKET = "curriculum-resources";
export const MAX_LESSON_RESOURCE_BYTES = 25 * 1024 * 1024;

export const LESSON_PLAN_MIME_TYPES = [
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
] as const;

export const ACCEPTED_LESSON_RESOURCE_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/vnd.ms-powerpoint",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  "video/mp4",
  "video/webm",
  "video/quicktime",
] as const;

export const LESSON_PLAN_ACCEPT_ATTRIBUTE = [".pdf", ".doc", ".docx"].join(
  ",",
);

export const LESSON_RESOURCE_ACCEPT_ATTRIBUTE = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  ".pdf",
  ".doc",
  ".docx",
  ".xls",
  ".xlsx",
  ".ppt",
  ".pptx",
  "video/mp4",
  "video/webm",
  "video/quicktime",
].join(",");

export type LessonPreparationResourceView = {
  id: string;
  resourceCategory: LessonResourceCategory;
  resourceType: LessonResourceType;
  topicTag: LessonResourceTopicTag;
  title: string;
  externalUrl: string | null;
  signedUrl: string | null;
  originalFileName: string | null;
  mimeType: string | null;
  fileSizeBytes: number | null;
  usageNote: string | null;
};

export function isLessonResourceCategory(
  value: string,
): value is LessonResourceCategory {
  return LESSON_RESOURCE_CATEGORIES.includes(
    value as LessonResourceCategory,
  );
}

export function isLessonResourceTopicTag(
  value: string,
): value is LessonResourceTopicTag {
  return LESSON_RESOURCE_TOPIC_TAGS.includes(
    value as LessonResourceTopicTag,
  );
}

export function isLessonResourceType(
  value: string,
): value is LessonResourceType {
  return LESSON_RESOURCE_TYPES.includes(value as LessonResourceType);
}

export function inferLessonResourceType(
  mimeType: string,
  fileName: string,
): LessonResourceType {
  const normalizedMime = mimeType.toLowerCase();
  const extension = fileName.toLowerCase().split(".").pop() ?? "";

  if (normalizedMime.startsWith("image/")) {
    return "image";
  }

  if (normalizedMime === "application/pdf" || extension === "pdf") {
    return "pdf";
  }

  if (
    normalizedMime === "application/msword" ||
    normalizedMime.includes("wordprocessingml") ||
    ["doc", "docx"].includes(extension)
  ) {
    return "word";
  }

  if (
    normalizedMime === "application/vnd.ms-excel" ||
    normalizedMime.includes("spreadsheetml") ||
    ["xls", "xlsx"].includes(extension)
  ) {
    return "excel";
  }

  if (
    normalizedMime === "application/vnd.ms-powerpoint" ||
    normalizedMime.includes("presentationml") ||
    ["ppt", "pptx"].includes(extension)
  ) {
    return "presentation";
  }

  if (normalizedMime.startsWith("video/")) {
    return "video";
  }

  return "other";
}

export function formatLessonResourceSize(value: number | null) {
  if (!value || value <= 0) {
    return null;
  }

  if (value < 1024 * 1024) {
    return `${Math.max(Math.round(value / 1024), 1)} KB`;
  }

  return `${(value / (1024 * 1024)).toFixed(1)} MB`;
}
