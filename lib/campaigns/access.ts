import "server-only";

import {
  getTeacherAssignedClassIds,
  type AppUser,
} from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";
import { supabaseAdmin } from "@/lib/supabase/admin";

export type CampaignManageContext = {
  canManageAll: boolean;
  canManageAssigned: boolean;
  assignedClassIds: string[];
};

export type CampaignClassOption = {
  id: string;
  name: string;
  academic_year: string | null;
};

export async function getCampaignManageContext(
  user: AppUser,
): Promise<CampaignManageContext> {
  const canManageAll = hasPermission(
    user.role,
    "education.campaigns.manageAll",
  );

  const canManageAssigned = hasPermission(
    user.role,
    "education.campaigns.manageAssigned",
  );

  if (canManageAll) {
    return {
      canManageAll: true,
      canManageAssigned,
      assignedClassIds: [],
    };
  }

  if (
    user.role === "teacher" &&
    canManageAssigned
  ) {
    return {
      canManageAll: false,
      canManageAssigned: true,
      assignedClassIds:
        await getTeacherAssignedClassIds(user),
    };
  }

  return {
    canManageAll: false,
    canManageAssigned: false,
    assignedClassIds: [],
  };
}

export async function getManageableCampaignClasses(
  user: AppUser,
): Promise<CampaignClassOption[]> {
  const access =
    await getCampaignManageContext(user);

  if (
    !access.canManageAll &&
    !access.canManageAssigned
  ) {
    return [];
  }

  let query = supabaseAdmin
    .from("classes")
    .select("id, name, academic_year")
    .eq("is_active", true)
    .order("name");

  if (!access.canManageAll) {
    if (access.assignedClassIds.length === 0) {
      return [];
    }

    query = query.in(
      "id",
      access.assignedClassIds,
    );
  }

  const response = await query;

  if (response.error) {
    console.error(
      "[Kampanya yönetilebilir sınıflar alınamadı]",
      response.error,
    );
    return [];
  }

  return (response.data ?? []).map(
    (item) => ({
      id: item.id,
      name: item.name,
      academic_year:
        item.academic_year ?? null,
    }),
  );
}

export async function canUseCampaignTargets({
  user,
  targetMode,
  classIds,
}: {
  user: AppUser;
  targetMode: string;
  classIds: string[];
}) {
  const access =
    await getCampaignManageContext(user);

  if (access.canManageAll) {
    return (
      targetMode === "all_students" ||
      targetMode === "classes"
    );
  }

  if (
    user.role !== "teacher" ||
    !access.canManageAssigned ||
    targetMode !== "classes" ||
    classIds.length === 0
  ) {
    return false;
  }

  const allowedIds = new Set(
    access.assignedClassIds,
  );

  return classIds.every((classId) =>
    allowedIds.has(classId),
  );
}

export async function canManageCampaign(
  user: AppUser,
  campaignId: string,
) {
  const access =
    await getCampaignManageContext(user);

  if (access.canManageAll) {
    return true;
  }

  if (
    user.role !== "teacher" ||
    !access.canManageAssigned ||
    access.assignedClassIds.length === 0
  ) {
    return false;
  }

  const response = await supabaseAdmin
    .from("student_family_campaign_targets")
    .select("target_type, class_id")
    .eq("campaign_id", campaignId);

  if (response.error) {
    console.error(
      "[Kampanya yönetim yetkisi kontrol edilemedi]",
      {
        campaignId,
        message: response.error.message,
      },
    );
    return false;
  }

  const targets = response.data ?? [];

  if (targets.length === 0) {
    return false;
  }

  const allowedIds = new Set(
    access.assignedClassIds,
  );

  return targets.every(
    (target) =>
      target.target_type === "class" &&
      typeof target.class_id === "string" &&
      allowedIds.has(target.class_id),
  );
}