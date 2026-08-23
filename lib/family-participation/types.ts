export const FAMILY_PARTICIPATION_ITEM_TYPES = [
  "family_activity",
  "parent_bulletin",
  "tracking_sheet",
  "parent_meeting",
  "family_visit",
  "guide",
  "other",
] as const;

export type FamilyParticipationItemType =
  (typeof FAMILY_PARTICIPATION_ITEM_TYPES)[number];

export const FAMILY_PARTICIPATION_STATUSES = [
  "draft",
  "published",
  "archived",
] as const;

export type FamilyParticipationStatus =
  (typeof FAMILY_PARTICIPATION_STATUSES)[number];

export const FAMILY_PARTICIPATION_TARGET_TYPES = [
  "all_guardians",
  "class",
] as const;

export type FamilyParticipationTargetType =
  (typeof FAMILY_PARTICIPATION_TARGET_TYPES)[number];

export const FAMILY_PARTICIPATION_SOURCE_ORIGINS = [
  "manual",
  "google_drive",
] as const;

export type FamilyParticipationSourceOrigin =
  (typeof FAMILY_PARTICIPATION_SOURCE_ORIGINS)[number];

export const FAMILY_PARTICIPATION_MAX_FILE_SIZE_BYTES =
  25 * 1024 * 1024;

export const FAMILY_PARTICIPATION_STORAGE_BUCKET =
  "family-participation";

export function isFamilyParticipationItemType(
  value: string,
): value is FamilyParticipationItemType {
  return FAMILY_PARTICIPATION_ITEM_TYPES.includes(
    value as FamilyParticipationItemType,
  );
}

export function isFamilyParticipationStatus(
  value: string,
): value is FamilyParticipationStatus {
  return FAMILY_PARTICIPATION_STATUSES.includes(
    value as FamilyParticipationStatus,
  );
}