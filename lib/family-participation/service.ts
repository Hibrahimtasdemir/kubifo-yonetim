import "server-only";

import type { AppUser } from "@/lib/auth";
import { getTeacherAssignedClassIds } from "@/lib/auth";
import { getGuardianStudentIds } from "@/lib/guardian/access";
import { hasPermission } from "@/lib/permissions";
import { supabaseAdmin } from "@/lib/supabase/admin";
import type {
  FamilyParticipationItemType,
  FamilyParticipationStatus,
} from "@/lib/family-participation/types";

export type FamilyParticipationApprovalStatus =
  | "draft"
  | "pending"
  | "approved"
  | "rejected";

type ContentRow = {
  item_id: string;
  locale: "tr" | "de";
  title: string;
  description: string | null;
  instructions: string | null;
};

type TargetRow = {
  item_id: string;
  target_type: "all_guardians" | "class";
  class_id: string | null;
};

type ClassRow = {
  id: string;
  name: string;
};

type StateRow = {
  item_id: string;
  acknowledged_at: string | null;
};

type ItemRow = {
  id: string;
  item_type: FamilyParticipationItemType;
  external_url: string | null;
  storage_bucket: string | null;
  storage_path: string | null;
  original_file_name: string | null;
  mime_type: string | null;
  file_size_bytes: number | null;
  available_from: string | null;
  due_date: string | null;
  requires_acknowledgement: boolean;
  status: FamilyParticipationStatus;
  approval_status: FamilyParticipationApprovalStatus;
  review_note: string | null;
  submitted_at: string | null;
  reviewed_at: string | null;
  published_at: string | null;
  created_by_user_id: string;
  created_at: string;
};

export type FamilyParticipationLocalizedContent = {
  title: string;
  description: string | null;
  instructions: string | null;
};

export type FamilyParticipationListItem = {
  id: string;
  itemType: FamilyParticipationItemType;
  title: string;
  description: string | null;
  instructions: string | null;
  contentTr: FamilyParticipationLocalizedContent;
  contentDe: FamilyParticipationLocalizedContent;
  externalUrl: string | null;
  signedUrl: string | null;
  originalFileName: string | null;
  mimeType: string | null;
  fileSizeBytes: number | null;
  availableFrom: string | null;
  dueDate: string | null;
  requiresAcknowledgement: boolean;
  status: FamilyParticipationStatus;
  approvalStatus: FamilyParticipationApprovalStatus;
  reviewNote: string | null;
  submittedAt: string | null;
  reviewedAt: string | null;
  publishedAt: string | null;
  ownerUserId: string;
  isOwn: boolean;
  canEdit: boolean;
  canDelete: boolean;
  canSubmit: boolean;
  createdAt: string;
  targetLabel: string;
  targetType: "all_guardians" | "class";
  classIds: string[];
  acknowledgedAt: string | null;
};

export type FamilyParticipationLibrary = {
  items: FamilyParticipationListItem[];
  canManage: boolean;
  canCreate: boolean;
  canApprove: boolean;
  canAcknowledge: boolean;
  classes: Array<{ id: string; name: string }>;
};

export type FamilyParticipationDashboardSummary = {
  visibleCount: number;
  pendingAcknowledgementCount: number;
};

function getTodayInBerlin() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Berlin",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());

  const year = parts.find((part) => part.type === "year")?.value;
  const month = parts.find((part) => part.type === "month")?.value;
  const day = parts.find((part) => part.type === "day")?.value;

  return `${year}-${month}-${day}`;
}

async function getVisibleClassIds(user: AppUser) {
  if (user.role === "guardian") {
    const studentIds = await getGuardianStudentIds(user);
    if (studentIds.length === 0) return [];

    const response = await supabaseAdmin
      .from("enrollments")
      .select("class_id")
      .in("student_id", studentIds)
      .eq("is_active", true)
      .not("class_id", "is", null);

    if (response.error) {
      console.error("[Aile Katılımı veli sınıfları alınamadı]", response.error);
      return [];
    }

    return Array.from(
      new Set(
        (response.data ?? [])
          .map((row) => row.class_id)
          .filter((value): value is string => Boolean(value)),
      ),
    );
  }

  if (user.role === "teacher") {
    return getTeacherAssignedClassIds(user);
  }

  return [];
}

async function getSelectableClasses(
  user: AppUser,
  canManage: boolean,
): Promise<ClassRow[]> {
  if (canManage) {
    const response = await supabaseAdmin
      .from("classes")
      .select("id, name")
      .eq("is_active", true)
      .order("name");

    if (response.error) {
      console.error("[Aile Katılımı sınıfları alınamadı]", response.error);
      return [];
    }

    return (response.data ?? []) as ClassRow[];
  }

  if (user.role !== "teacher") {
    return [];
  }

  const classIds = await getTeacherAssignedClassIds(user);
  if (classIds.length === 0) return [];

  const response = await supabaseAdmin
    .from("classes")
    .select("id, name")
    .in("id", classIds)
    .eq("is_active", true)
    .order("name");

  if (response.error) {
    console.error(
      "[Aile Katılımı öğretmen sınıfları alınamadı]",
      response.error,
    );
    return [];
  }

  return (response.data ?? []) as ClassRow[];
}

export async function getFamilyParticipationLibrary(
  user: AppUser,
  locale: "tr" | "de",
): Promise<FamilyParticipationLibrary> {
  const canManage = hasPermission(
    user.role,
    "communication.familyParticipation.manage",
  );
  const canCreate =
    canManage ||
    hasPermission(
      user.role,
      "communication.familyParticipation.manageOwn",
    );
  const canApprove = hasPermission(
    user.role,
    "communication.familyParticipation.approve",
  );
  const canAcknowledge = user.role === "guardian";

  const itemResponse = await supabaseAdmin
    .from("family_participation_items")
    .select(
      "id, item_type, external_url, storage_bucket, storage_path, original_file_name, mime_type, file_size_bytes, available_from, due_date, requires_acknowledgement, status, approval_status, review_note, submitted_at, reviewed_at, published_at, created_by_user_id, created_at",
    )
    .order("submitted_at", { ascending: false })
    .order("published_at", { ascending: false })
    .order("created_at", { ascending: false });

  if (itemResponse.error) {
    console.error(
      "[Aile Katılım Merkezi içerikleri alınamadı]",
      itemResponse.error,
    );
    return {
      items: [],
      canManage,
      canCreate,
      canApprove,
      canAcknowledge,
      classes: [],
    };
  }

  let itemRows = (itemResponse.data ?? []) as ItemRow[];
  const today = getTodayInBerlin();

  if (!canManage) {
    itemRows = itemRows.filter((item) => {
      const isPublishedAndAvailable =
        item.status === "published" &&
        item.approval_status === "approved" &&
        (!item.available_from || item.available_from <= today);

      const isOwnTeacherWorkflowItem =
        user.role === "teacher" &&
        item.created_by_user_id === user.id &&
        item.status !== "archived" &&
        item.approval_status !== "approved";

      return isPublishedAndAvailable || isOwnTeacherWorkflowItem;
    });
  }

  const itemIds = itemRows.map((item) => item.id);

  const [
    contentResponse,
    targetResponse,
    stateResponse,
    selectableClasses,
  ] = await Promise.all([
    itemIds.length > 0
      ? supabaseAdmin
          .from("family_participation_contents")
          .select("item_id, locale, title, description, instructions")
          .in("item_id", itemIds)
      : Promise.resolve({ data: [] as ContentRow[], error: null }),
    itemIds.length > 0
      ? supabaseAdmin
          .from("family_participation_targets")
          .select("item_id, target_type, class_id")
          .in("item_id", itemIds)
      : Promise.resolve({ data: [] as TargetRow[], error: null }),
    itemIds.length > 0
      ? supabaseAdmin
          .from("family_participation_user_states")
          .select("item_id, acknowledged_at")
          .eq("user_id", user.id)
          .in("item_id", itemIds)
      : Promise.resolve({ data: [] as StateRow[], error: null }),
    getSelectableClasses(user, canManage),
  ]);

  if (contentResponse.error || targetResponse.error || stateResponse.error) {
    console.error("[Aile Katılım Merkezi ilişkili verileri alınamadı]", {
      contentError: contentResponse.error,
      targetError: targetResponse.error,
      stateError: stateResponse.error,
    });
  }

  const contents = (contentResponse.data ?? []) as ContentRow[];
  const targets = (targetResponse.data ?? []) as TargetRow[];
  const states = (stateResponse.data ?? []) as StateRow[];
  const visibleClassIds = canManage ? [] : await getVisibleClassIds(user);
  const visibleClassIdSet = new Set(visibleClassIds);

  if (!canManage) {
    itemRows = itemRows.filter((item) => {
      const isOwnTeacherWorkflowItem =
        user.role === "teacher" &&
        item.created_by_user_id === user.id &&
        item.status !== "archived" &&
        item.approval_status !== "approved";

      if (isOwnTeacherWorkflowItem) return true;

      const itemTargets = targets.filter(
        (target) => target.item_id === item.id,
      );

      return itemTargets.some(
        (target) =>
          target.target_type === "all_guardians" ||
          (target.target_type === "class" &&
            target.class_id &&
            visibleClassIdSet.has(target.class_id)),
      );
    });
  }

  const allTargetClassIds = Array.from(
    new Set(
      targets
        .map((target) => target.class_id)
        .filter((value): value is string => Boolean(value)),
    ),
  );

  let classNameRows = selectableClasses;

  if (allTargetClassIds.length > 0) {
    const response = await supabaseAdmin
      .from("classes")
      .select("id, name")
      .in("id", allTargetClassIds);

    if (!response.error) {
      const targetClassRows = (response.data ?? []) as ClassRow[];
      const merged = new Map(
        [...selectableClasses, ...targetClassRows].map((row) => [
          row.id,
          row,
        ]),
      );
      classNameRows = Array.from(merged.values());
    }
  }

  const classNameById = new Map(
    classNameRows.map((row) => [row.id, row.name]),
  );
  const stateByItemId = new Map(
    states.map((row) => [row.item_id, row]),
  );

  const items = await Promise.all(
    itemRows.map(async (item): Promise<FamilyParticipationListItem> => {
      const itemContents = contents.filter(
        (row) => row.item_id === item.id,
      );
      const selectedContent =
        itemContents.find((row) => row.locale === locale) ??
        itemContents.find((row) => row.locale === "tr") ??
        itemContents[0];

      const trContent =
        itemContents.find((row) => row.locale === "tr") ??
        selectedContent;
      const deContent =
        itemContents.find((row) => row.locale === "de") ??
        selectedContent;

      const itemTargets = targets.filter(
        (target) => target.item_id === item.id,
      );
      const targetsAll = itemTargets.some(
        (target) => target.target_type === "all_guardians",
      );
      const classIds = itemTargets
        .filter(
          (target): target is TargetRow & { class_id: string } =>
            target.target_type === "class" &&
            Boolean(target.class_id),
        )
        .map((target) => target.class_id);

      const targetClassNames = classIds.map(
        (classId) => classNameById.get(classId) ?? classId,
      );

      let signedUrl: string | null = null;

      if (item.storage_path && item.storage_bucket) {
        const response = await supabaseAdmin.storage
          .from(item.storage_bucket)
          .createSignedUrl(item.storage_path, 60 * 60);

        if (!response.error) {
          signedUrl = response.data?.signedUrl ?? null;
        }
      }

      const isOwn = item.created_by_user_id === user.id;
      const teacherCanEditOwn =
        user.role === "teacher" &&
        isOwn &&
        item.status === "draft" &&
        (item.approval_status === "draft" ||
          item.approval_status === "rejected");

      return {
        id: item.id,
        itemType: item.item_type,
        title: selectedContent?.title ?? "—",
        description: selectedContent?.description ?? null,
        instructions: selectedContent?.instructions ?? null,
        contentTr: {
          title: trContent?.title ?? "",
          description: trContent?.description ?? null,
          instructions: trContent?.instructions ?? null,
        },
        contentDe: {
          title: deContent?.title ?? "",
          description: deContent?.description ?? null,
          instructions: deContent?.instructions ?? null,
        },
        externalUrl: item.external_url,
        signedUrl,
        originalFileName: item.original_file_name,
        mimeType: item.mime_type,
        fileSizeBytes: item.file_size_bytes,
        availableFrom: item.available_from,
        dueDate: item.due_date,
        requiresAcknowledgement: item.requires_acknowledgement,
        status: item.status,
        approvalStatus: item.approval_status,
        reviewNote: item.review_note,
        submittedAt: item.submitted_at,
        reviewedAt: item.reviewed_at,
        publishedAt: item.published_at,
        ownerUserId: item.created_by_user_id,
        isOwn,
        canEdit: canManage || teacherCanEditOwn,
        canDelete: canManage || teacherCanEditOwn,
        canSubmit: teacherCanEditOwn,
        createdAt: item.created_at,
        targetLabel: targetsAll
          ? locale === "de"
            ? "Alle Eltern"
            : "Tüm veliler"
          : targetClassNames.join(", "),
        targetType: targetsAll ? "all_guardians" : "class",
        classIds,
        acknowledgedAt:
          stateByItemId.get(item.id)?.acknowledged_at ?? null,
      };
    }),
  );

  return {
    items,
    canManage,
    canCreate,
    canApprove,
    canAcknowledge,
    classes: selectableClasses,
  };
}

export function getFamilyParticipationStoragePrefix(userId: string) {
  return `items/${userId}`;
}

export function isFamilyParticipationStoragePathAllowed(
  userId: string,
  path: string,
) {
  return path.startsWith(
    `${getFamilyParticipationStoragePrefix(userId)}/`,
  );
}

export async function canUserAccessFamilyParticipationItem(
  user: AppUser,
  itemId: string,
) {
  if (
    hasPermission(
      user.role,
      "communication.familyParticipation.manage",
    )
  ) {
    return true;
  }

  const itemResponse = await supabaseAdmin
    .from("family_participation_items")
    .select(
      "id, status, approval_status, available_from, created_by_user_id",
    )
    .eq("id", itemId)
    .maybeSingle();

  if (itemResponse.error || !itemResponse.data) {
    return false;
  }

  if (
    user.role === "teacher" &&
    itemResponse.data.created_by_user_id === user.id &&
    itemResponse.data.status !== "archived"
  ) {
    return true;
  }

  if (
    itemResponse.data.status !== "published" ||
    itemResponse.data.approval_status !== "approved"
  ) {
    return false;
  }

  const today = getTodayInBerlin();

  if (
    itemResponse.data.available_from &&
    itemResponse.data.available_from > today
  ) {
    return false;
  }

  const targetResponse = await supabaseAdmin
    .from("family_participation_targets")
    .select("target_type, class_id")
    .eq("item_id", itemId);

  if (targetResponse.error) {
    return false;
  }

  const targets = (targetResponse.data ?? []) as Array<{
    target_type: "all_guardians" | "class";
    class_id: string | null;
  }>;

  if (
    targets.some(
      (target) => target.target_type === "all_guardians",
    )
  ) {
    return true;
  }

  const visibleClassIds = await getVisibleClassIds(user);
  const visibleClassIdSet = new Set(visibleClassIds);

  return targets.some(
    (target) =>
      target.target_type === "class" &&
      Boolean(target.class_id) &&
      visibleClassIdSet.has(target.class_id as string),
  );
}

export async function getFamilyParticipationDashboardSummary(
  user: AppUser,
): Promise<FamilyParticipationDashboardSummary> {
  const itemResponse = await supabaseAdmin
    .from("family_participation_items")
    .select(
      "id, requires_acknowledgement, available_from, approval_status",
    )
    .eq("status", "published")
    .eq("approval_status", "approved");

  if (itemResponse.error) {
    console.error(
      "[Aile Katılımı dashboard özeti alınamadı]",
      itemResponse.error,
    );

    return {
      visibleCount: 0,
      pendingAcknowledgementCount: 0,
    };
  }

  const today = getTodayInBerlin();
  const candidateItems = (itemResponse.data ?? []).filter(
    (item) =>
      !item.available_from || item.available_from <= today,
  );

  const visibleIds: string[] = [];

  for (const item of candidateItems) {
    if (
      await canUserAccessFamilyParticipationItem(user, item.id)
    ) {
      visibleIds.push(item.id);
    }
  }

  if (visibleIds.length === 0) {
    return {
      visibleCount: 0,
      pendingAcknowledgementCount: 0,
    };
  }

  const stateResponse = await supabaseAdmin
    .from("family_participation_user_states")
    .select("item_id, acknowledged_at")
    .eq("user_id", user.id)
    .in("item_id", visibleIds);

  const acknowledgedIds = new Set(
    (stateResponse.data ?? [])
      .filter((row) => Boolean(row.acknowledged_at))
      .map((row) => row.item_id),
  );

  const requiresAcknowledgementIds = new Set(
    candidateItems
      .filter(
        (item) =>
          visibleIds.includes(item.id) &&
          item.requires_acknowledgement,
      )
      .map((item) => item.id),
  );

  let pendingAcknowledgementCount = 0;

  for (const itemId of requiresAcknowledgementIds) {
    if (!acknowledgedIds.has(itemId)) {
      pendingAcknowledgementCount += 1;
    }
  }

  return {
    visibleCount: visibleIds.length,
    pendingAcknowledgementCount,
  };
}