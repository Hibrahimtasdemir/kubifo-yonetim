import "server-only";

import type { AppUser } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";
import { getGuardianActiveClassIds } from "@/lib/guardian/access";
import { supabaseAdmin } from "@/lib/supabase/admin";

export type AnnouncementAccessRow = {
  id: string;
  status: "draft" | "published" | "archived";
  priority: "normal" | "important" | "urgent";
  publish_at: string | null;
  expires_at: string | null;
  created_at: string;
  updated_at: string;
  created_by_user_id: string;
  published_at: string | null;
};

export type AnnouncementAccessTargetRow = {
  announcement_id: string;
  audience: "all" | "teachers" | "guardians";
  class_id: string | null;
};

type AnnouncementAccessResult =
  | {
      found: false;
      allowed: false;
      announcement: null;
      targets: AnnouncementAccessTargetRow[];
    }
  | {
      found: true;
      allowed: boolean;
      announcement: AnnouncementAccessRow;
      targets: AnnouncementAccessTargetRow[];
    };

function isCurrentlyVisible(
  announcement: AnnouncementAccessRow,
  now: Date,
) {
  if (announcement.status !== "published") {
    return false;
  }

  if (
    announcement.publish_at &&
    new Date(announcement.publish_at).getTime() > now.getTime()
  ) {
    return false;
  }

  if (
    announcement.expires_at &&
    new Date(announcement.expires_at).getTime() <= now.getTime()
  ) {
    return false;
  }

  return true;
}

export async function getAnnouncementTeacherAssignedClassIds(
  user: AppUser,
): Promise<string[]> {
  if (user.role !== "teacher" || !user.teacherId) {
    return [];
  }

  const { data, error } = await supabaseAdmin
    .from("class_teacher_assignments")
    .select("class_id")
    .eq("teacher_id", user.teacherId)
    .eq("is_active", true);

  if (error) {
    console.error("[Duyuru öğretmen sınıf atamaları alınamadı]", {
      userId: user.id,
      teacherId: user.teacherId,
      message: error.message,
      code: error.code,
    });

    return [];
  }

  return Array.from(
    new Set((data ?? []).map((assignment) => assignment.class_id)),
  );
}

export async function getAnnouncementAccess(
  user: AppUser,
  announcementId: string,
): Promise<AnnouncementAccessResult> {
  const [announcementResponse, targetResponse] =
    await Promise.all([
      supabaseAdmin
        .from("announcements")
        .select(
          "id, status, priority, publish_at, expires_at, created_at, updated_at, created_by_user_id, published_at",
        )
        .eq("id", announcementId)
        .maybeSingle(),
      supabaseAdmin
        .from("announcement_targets")
        .select("announcement_id, audience, class_id")
        .eq("announcement_id", announcementId),
    ]);

  if (announcementResponse.error) {
    console.error("[Duyuru erişim kaydı alınamadı]", {
      announcementId,
      message: announcementResponse.error.message,
      code: announcementResponse.error.code,
    });

    return {
      found: false,
      allowed: false,
      announcement: null,
      targets: [],
    };
  }

  if (targetResponse.error) {
    console.error("[Duyuru hedefleri alınamadı]", {
      announcementId,
      message: targetResponse.error.message,
      code: targetResponse.error.code,
    });
  }

  const announcement =
    announcementResponse.data as AnnouncementAccessRow | null;
  const targets =
    (targetResponse.data ?? []) as AnnouncementAccessTargetRow[];

  if (!announcement) {
    return {
      found: false,
      allowed: false,
      announcement: null,
      targets,
    };
  }

  if (
    hasPermission(
      user.role,
      "communication.announcements.manage",
    )
  ) {
    return {
      found: true,
      allowed: true,
      announcement,
      targets,
    };
  }

  if (!isCurrentlyVisible(announcement, new Date())) {
    return {
      found: true,
      allowed: false,
      announcement,
      targets,
    };
  }

  if (
    targets.some(
      (target) =>
        target.class_id === null &&
        target.audience === "all",
    )
  ) {
    return {
      found: true,
      allowed: true,
      announcement,
      targets,
    };
  }

  const roleAudience =
    user.role === "teacher"
      ? "teachers"
      : user.role === "guardian"
        ? "guardians"
        : null;

  if (!roleAudience) {
    return {
      found: true,
      allowed: false,
      announcement,
      targets,
    };
  }

  if (
    targets.some(
      (target) =>
        target.class_id === null &&
        target.audience === roleAudience,
    )
  ) {
    return {
      found: true,
      allowed: true,
      announcement,
      targets,
    };
  }

  const classScopedTargets = targets.filter(
    (target) =>
      target.class_id &&
      (target.audience === "all" ||
        target.audience === roleAudience),
  );

  if (classScopedTargets.length === 0) {
    return {
      found: true,
      allowed: false,
      announcement,
      targets,
    };
  }

  const assignedClassIds = new Set(
    user.role === "teacher"
      ? await getAnnouncementTeacherAssignedClassIds(user)
      : await getGuardianActiveClassIds(user),
  );

  const hasClassAccess = classScopedTargets.some(
    (target) =>
      target.class_id &&
      assignedClassIds.has(target.class_id),
  );

  return {
    found: true,
    allowed: hasClassAccess,
    announcement,
    targets,
  };
}