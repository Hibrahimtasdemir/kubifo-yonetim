"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAnyPermission } from "@/lib/auth";
import { canManageCampaign } from "@/lib/campaigns/access";
import { createAuditLog } from "@/lib/audit";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { notifyCampaignPublished } from "@/lib/push/events";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

type AllowedTransition = {
  expected:
    | "draft"
    | "published"
    | "completed";
  next:
    | "published"
    | "completed"
    | "archived";
  action: string;
  summaryVerb: string;
  success: string;
};

async function transitionCampaign(
  formData: FormData,
  transition: AllowedTransition,
) {
  const user =
    await requireAnyPermission(
      "education.campaigns.manageAll",
      "education.campaigns.manageAssigned",
    );

  const campaignId = String(
    formData.get("campaignId") ??
      "",
  );

  if (
    !UUID_PATTERN.test(
      campaignId,
    )
  ) {
    redirect("/kampanyalar");
  }
  if (
    !(await canManageCampaign(user, campaignId))
  ) {
    redirect("/yetkisiz");
  }


  const campaignResponse =
    await supabaseAdmin
      .from(
        "student_family_campaigns",
      )
      .select("id, status")
      .eq("id", campaignId)
      .maybeSingle();

  if (
    campaignResponse.error ||
    !campaignResponse.data ||
    campaignResponse.data
      .status !==
      transition.expected
  ) {
    redirect(
      `/kampanyalar/${campaignId}?error=invalid-transition`,
    );
  }

  const {
    data: changed,
    error,
  } = await supabaseAdmin.rpc(
    "transition_student_family_campaign_status",
    {
      p_campaign_id: campaignId,
      p_expected_status:
        transition.expected,
      p_new_status:
        transition.next,
      p_updated_by_user_id:
        user.id,
    },
  );

  if (
    error ||
    changed !== true
  ) {
    console.error(
      "[Kampanya durumu değiştirilemedi]",
      {
        campaignId,
        expected:
          transition.expected,
        next: transition.next,
        message: error?.message,
        code: error?.code,
      },
    );

    redirect(
      `/kampanyalar/${campaignId}?error=transition-failed`,
    );
  }

  await createAuditLog({
    actorUserId: user.id,
    action: transition.action,
    entityType:
      "student_family_campaign",
    entityId: campaignId,
    summary: `Kampanya ${transition.summaryVerb}.`,
    metadata: {
      from_status:
        transition.expected,
      to_status:
        transition.next,
    },
  });

  if (transition.next === "published") {
    await notifyCampaignPublished(
      campaignId,
    );
  }

  revalidatePath(
    `/kampanyalar/${campaignId}`,
  );
  revalidatePath("/kampanyalar");
  revalidatePath("/dashboard");
  revalidatePath(
    "/islem-gecmisi",
  );

  redirect(
    `/kampanyalar/${campaignId}?success=${transition.success}`,
  );
}

export async function publishCampaign(
  formData: FormData,
) {
  return transitionCampaign(
    formData,
    {
      expected: "draft",
      next: "published",
      action:
        "student_family_campaign_published",
      summaryVerb:
        "yayınlandı",
      success: "published",
    },
  );
}

export async function completeCampaign(
  formData: FormData,
) {
  return transitionCampaign(
    formData,
    {
      expected: "published",
      next: "completed",
      action:
        "student_family_campaign_completed",
      summaryVerb:
        "tamamlandı",
      success: "completed",
    },
  );
}

export async function archiveCampaign(
  formData: FormData,
) {
  return transitionCampaign(
    formData,
    {
      expected: "completed",
      next: "archived",
      action:
        "student_family_campaign_archived",
      summaryVerb:
        "arşivlendi",
      success: "archived",
    },
  );
}