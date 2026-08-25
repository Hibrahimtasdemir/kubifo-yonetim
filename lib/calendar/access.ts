import "server-only";

import type { AppUser } from "@/lib/auth";
import { getTeacherAssignedClassIds } from "@/lib/auth";
import { getGuardianActiveClassIds } from "@/lib/guardian/access";
import { hasPermission } from "@/lib/permissions";
import { supabaseAdmin } from "@/lib/supabase/admin";

export type CalendarAccessContext = {
  canViewAll: boolean;
  canManageAll: boolean;
  canViewAssigned: boolean;
  canManageAssigned: boolean;
  canViewOwnFamily: boolean;
  classIds: string[];
};

export async function getCalendarAccessContext(
  user: AppUser,
): Promise<CalendarAccessContext> {
  const canViewAll = hasPermission(
    user.role,
    "education.calendar.viewAll",
  );
  const canManageAll = hasPermission(
    user.role,
    "education.calendar.manageAll",
  );
  const canViewAssigned = hasPermission(
    user.role,
    "education.calendar.viewAssigned",
  );
  const canManageAssigned = hasPermission(
    user.role,
    "education.calendar.manageAssigned",
  );
  const canViewOwnFamily = hasPermission(
    user.role,
    "education.calendar.viewOwnFamily",
  );

  let classIds: string[] = [];

  if (!canViewAll && !canManageAll) {
    if (
      user.role === "teacher" &&
      (canViewAssigned || canManageAssigned)
    ) {
      classIds = await getTeacherAssignedClassIds(user);
    } else if (
      user.role === "guardian" &&
      canViewOwnFamily
    ) {
      classIds = await getGuardianActiveClassIds(user);
    }
  }

  return {
    canViewAll,
    canManageAll,
    canViewAssigned,
    canManageAssigned,
    canViewOwnFamily,
    classIds,
  };
}

export async function canManageCalendarEvent(
  user: AppUser,
  eventId: string,
) {
  const access = await getCalendarAccessContext(user);

  if (access.canManageAll) {
    return true;
  }

  if (!access.canManageAssigned) {
    return false;
  }

  const eventResponse = await supabaseAdmin
    .from("calendar_events")
    .select("id, scope")
    .eq("id", eventId)
    .maybeSingle();

  if (
    eventResponse.error ||
    !eventResponse.data ||
    eventResponse.data.scope !== "class"
  ) {
    return false;
  }

  const targetResponse = await supabaseAdmin
    .from("calendar_event_targets")
    .select("target_type, class_id")
    .eq("event_id", eventId);

  if (targetResponse.error) {
    return false;
  }

  const targets = targetResponse.data ?? [];

  if (
    targets.length === 0 ||
    targets.some(
      (target) =>
        target.target_type !== "class" ||
        !target.class_id,
    )
  ) {
    return false;
  }

  const allowed = new Set(access.classIds);

  return targets.every((target) =>
    allowed.has(target.class_id as string),
  );
}