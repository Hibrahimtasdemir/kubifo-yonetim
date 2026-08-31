"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAnyRole } from "@/lib/auth";
import { createAuditLog } from "@/lib/audit";
import { supabaseAdmin } from "@/lib/supabase/admin";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const REASON_CODES = new Set([
  "data_subject_request",
  "relationship_ended_review",
  "data_minimization_review",
]);

type PortalProfileRow = {
  id: string;
  role: string;
  is_active: boolean;
  full_name: string;
};

type AuthLifecycleUser = {
  id: string;
  deleted_at?: string | null;
};

type AuthCleanupResult =
  | {
      status: "complete";
      alreadySoftDeleted: boolean;
    }
  | {
      status: "auth-failed";
    }
  | {
      status: "local-state-failed";
      alreadySoftDeleted: boolean;
    };

function getTextValue(
  formData: FormData,
  fieldName: string,
) {
  const value = formData.get(fieldName);

  return typeof value === "string"
    ? value.trim()
    : "";
}

function redirectToDetail(
  guardianId: string,
  params: {
    success?: string;
    error?: string;
  },
): never {
  const query = new URLSearchParams();

  if (params.success) {
    query.set("success", params.success);
  }

  if (params.error) {
    query.set("error", params.error);
  }

  const suffix =
    query.size > 0
      ? `?${query.toString()}`
      : "";

  redirect(
    `/kullanicilar/veli-veri-yonetimi/${guardianId}${suffix}`,
  );
}

function revalidateGuardianDataPaths(
  guardianId: string,
) {
  revalidatePath("/kullanicilar");
  revalidatePath(
    "/kullanicilar/veli-veri-yonetimi",
  );
  revalidatePath(
    `/kullanicilar/veli-veri-yonetimi/${guardianId}`,
  );
  revalidatePath("/islem-gecmisi");
}

async function getPortalProfiles(
  guardianId: string,
) {
  const response = await supabaseAdmin
    .from("user_profiles")
    .select("id, role, is_active, full_name")
    .eq("guardian_id", guardianId);

  return {
    data:
      (response.data ?? []) as PortalProfileRow[],
    error: response.error,
  };
}

async function cleanLocalAuthState(
  userId: string,
) {
  const [
    pushResponse,
    notificationResponse,
  ] = await Promise.all([
    supabaseAdmin
      .from("push_subscriptions")
      .delete()
      .eq("user_id", userId),

    supabaseAdmin
      .from("notification_user_states")
      .delete()
      .eq("user_id", userId),
  ]);

  if (
    pushResponse.error ||
    notificationResponse.error
  ) {
    console.error(
      "[Veli Auth yerel durum temizliği tamamlanamadı]",
      {
        userId,
        pushError: pushResponse.error,
        notificationError:
          notificationResponse.error,
      },
    );

    return false;
  }

  return true;
}

async function performGuardianAuthCleanup({
  guardianId,
  portalProfile,
  actorUserId,
}: {
  guardianId: string;
  portalProfile: PortalProfileRow;
  actorUserId: string;
}): Promise<AuthCleanupResult> {
  const authResponse =
    await supabaseAdmin.auth.admin.getUserById(
      portalProfile.id,
    );

  if (
    authResponse.error ||
    !authResponse.data.user
  ) {
    console.error(
      "[Veli Auth hesabı alınamadı]",
      {
        guardianId,
        userId: portalProfile.id,
        code: authResponse.error?.code,
        message: authResponse.error?.message,
      },
    );

    return {
      status: "auth-failed",
    };
  }

  const authUser =
    authResponse.data.user as AuthLifecycleUser;

  const alreadySoftDeleted =
    Boolean(authUser.deleted_at);

  if (!alreadySoftDeleted) {
    const deleteResponse =
      await supabaseAdmin.auth.admin.deleteUser(
        portalProfile.id,
        true,
      );

    if (deleteResponse.error) {
      console.error(
        "[Veli Auth hesabı soft-delete edilemedi]",
        {
          guardianId,
          userId: portalProfile.id,
          code: deleteResponse.error.code,
          message: deleteResponse.error.message,
        },
      );

      return {
        status: "auth-failed",
      };
    }
  }

  const localStateCleaned =
    await cleanLocalAuthState(
      portalProfile.id,
    );

  if (!localStateCleaned) {
    return {
      status: "local-state-failed",
      alreadySoftDeleted,
    };
  }

  await createAuditLog({
    actorUserId,
    action: "guardian_auth_soft_deleted",
    entityType: "guardian",
    entityId: guardianId,
    summary:
      "Veli Auth hesabı soft-delete ile kapatıldı ve yerel bildirim durumları temizlendi.",
    metadata: {
      guardian_id: guardianId,
      auth_user_id: portalProfile.id,
      cleanup_mode: "soft_delete",
      already_soft_deleted:
        alreadySoftDeleted,
      local_notification_state_cleaned:
        true,
    },
  });

  return {
    status: "complete",
    alreadySoftDeleted,
  };
}

async function countActiveLinkedStudents(
  guardianId: string,
) {
  const linksResponse = await supabaseAdmin
    .from("student_guardians")
    .select("student_id")
    .eq("guardian_id", guardianId);

  if (linksResponse.error) {
    return {
      count: null,
      error: linksResponse.error,
    };
  }

  const studentIds = Array.from(
    new Set(
      (linksResponse.data ?? []).map(
        (row) => row.student_id,
      ),
    ),
  );

  if (studentIds.length === 0) {
    return {
      count: 0,
      error: null,
    };
  }

  const activeResponse = await supabaseAdmin
    .from("students")
    .select("id", {
      count: "exact",
      head: true,
    })
    .in("id", studentIds)
    .eq("is_active", true);

  return {
    count:
      activeResponse.error
        ? null
        : activeResponse.count ?? 0,
    error: activeResponse.error,
  };
}

export async function anonymizeGuardianProfile(
  formData: FormData,
) {
  const currentUser =
    await requireAnyRole("admin");

  const guardianId =
    getTextValue(
      formData,
      "guardianId",
    );

  const reasonCode =
    getTextValue(
      formData,
      "reasonCode",
    );

  const confirmed =
    formData.get(
      "confirmAnonymization",
    ) === "on";

  if (
    !guardianId ||
    !UUID_PATTERN.test(guardianId)
  ) {
    redirect(
      "/kullanicilar/veli-veri-yonetimi?error=invalid_request",
    );
  }

  if (!confirmed) {
    redirectToDetail(
      guardianId,
      {
        error:
          "confirmation_required",
      },
    );
  }

  if (!REASON_CODES.has(reasonCode)) {
    redirectToDetail(
      guardianId,
      {
        error: "invalid_reason",
      },
    );
  }

  const [
    guardianResponse,
    portalProfilesResult,
    activeStudentsResult,
  ] = await Promise.all([
    supabaseAdmin
      .from("guardians")
      .select(
        "id, profile_data_erased",
      )
      .eq("id", guardianId)
      .maybeSingle(),

    getPortalProfiles(
      guardianId,
    ),

    countActiveLinkedStudents(
      guardianId,
    ),
  ]);

  if (
    guardianResponse.error ||
    !guardianResponse.data
  ) {
    console.error(
      "[Anonimleştirilecek veli alınamadı]",
      {
        guardianId,
        code:
          guardianResponse.error?.code,
        message:
          guardianResponse.error
            ?.message,
      },
    );

    redirectToDetail(
      guardianId,
      {
        error:
          "anonymization_failed",
      },
    );
  }

  if (
    guardianResponse.data
      .profile_data_erased
  ) {
    redirectToDetail(
      guardianId,
      {
        error: "already_erased",
      },
    );
  }

  if (
    activeStudentsResult.error ||
    activeStudentsResult.count === null
  ) {
    console.error(
      "[Veli aktif öğrenci kontrolü başarısız]",
      {
        guardianId,
        code:
          activeStudentsResult.error
            ?.code,
        message:
          activeStudentsResult.error
            ?.message,
      },
    );

    redirectToDetail(
      guardianId,
      {
        error:
          "anonymization_failed",
      },
    );
  }

  if (
    activeStudentsResult.count > 0
  ) {
    redirectToDetail(
      guardianId,
      {
        error: "active_student",
      },
    );
  }

  if (portalProfilesResult.error) {
    console.error(
      "[Veli portal bağlantısı kontrol edilemedi]",
      {
        guardianId,
        code:
          portalProfilesResult.error
            .code,
        message:
          portalProfilesResult.error
            .message,
      },
    );

    redirectToDetail(
      guardianId,
      {
        error:
          "anonymization_failed",
      },
    );
  }

  const portalProfiles =
    portalProfilesResult.data;

  if (
    portalProfiles.length > 1 ||
    (
      portalProfiles.length === 1 &&
      portalProfiles[0].role !==
        "guardian"
    )
  ) {
    redirectToDetail(
      guardianId,
      {
        error:
          "portal_integrity",
      },
    );
  }

  const portalProfile =
    portalProfiles.length === 1
      ? portalProfiles[0]
      : null;

  const rpcResponse =
    await supabaseAdmin.rpc(
      "anonymize_guardian_profile_atomic",
      {
        p_guardian_id: guardianId,
        p_reason_code: reasonCode,
        p_actor_user_id:
          currentUser.id,
      },
    );

  if (rpcResponse.error) {
    console.error(
      "[Veli profili anonimleştirilemedi]",
      {
        guardianId,
        code: rpcResponse.error.code,
        message:
          rpcResponse.error.message,
      },
    );

    redirectToDetail(
      guardianId,
      {
        error:
          "anonymization_failed",
      },
    );
  }

  revalidateGuardianDataPaths(
    guardianId,
  );

  if (!portalProfile) {
    redirectToDetail(
      guardianId,
      {
        success:
          "profile_erased",
      },
    );
  }

  const cleanupResult =
    await performGuardianAuthCleanup({
      guardianId,
      portalProfile,
      actorUserId:
        currentUser.id,
    });

  revalidateGuardianDataPaths(
    guardianId,
  );

  if (
    cleanupResult.status ===
    "auth-failed"
  ) {
    redirectToDetail(
      guardianId,
      {
        success:
          "profile_erased_auth_pending",
        error:
          "auth_cleanup_failed",
      },
    );
  }

  if (
    cleanupResult.status ===
    "local-state-failed"
  ) {
    redirectToDetail(
      guardianId,
      {
        success:
          "profile_erased_auth_partial",
        error:
          "auth_state_cleanup_failed",
      },
    );
  }

  redirectToDetail(
    guardianId,
    {
      success:
        "profile_erased_auth_complete",
    },
  );
}

export async function retryGuardianAuthCleanup(
  formData: FormData,
) {
  const currentUser =
    await requireAnyRole("admin");

  const guardianId =
    getTextValue(
      formData,
      "guardianId",
    );

  if (
    !guardianId ||
    !UUID_PATTERN.test(guardianId)
  ) {
    redirect(
      "/kullanicilar/veli-veri-yonetimi?error=invalid_request",
    );
  }

  const [
    guardianResponse,
    portalProfilesResult,
  ] = await Promise.all([
    supabaseAdmin
      .from("guardians")
      .select(
        "id, profile_data_erased",
      )
      .eq("id", guardianId)
      .maybeSingle(),

    getPortalProfiles(
      guardianId,
    ),
  ]);

  if (
    guardianResponse.error ||
    !guardianResponse.data ||
    !guardianResponse.data
      .profile_data_erased
  ) {
    redirectToDetail(
      guardianId,
      {
        error:
          "auth_not_ready",
      },
    );
  }

  if (
    portalProfilesResult.error ||
    portalProfilesResult.data
      .length !== 1 ||
    portalProfilesResult.data[0]
      .role !== "guardian"
  ) {
    redirectToDetail(
      guardianId,
      {
        error:
          "auth_not_ready",
      },
    );
  }

  const cleanupResult =
    await performGuardianAuthCleanup({
      guardianId,
      portalProfile:
        portalProfilesResult.data[0],
      actorUserId:
        currentUser.id,
    });

  revalidateGuardianDataPaths(
    guardianId,
  );

  if (
    cleanupResult.status ===
    "auth-failed"
  ) {
    redirectToDetail(
      guardianId,
      {
        error:
          "auth_cleanup_failed",
      },
    );
  }

  if (
    cleanupResult.status ===
    "local-state-failed"
  ) {
    redirectToDetail(
      guardianId,
      {
        error:
          "auth_state_cleanup_failed",
      },
    );
  }

  redirectToDetail(
    guardianId,
    {
      success:
        cleanupResult.alreadySoftDeleted
          ? "auth_cleanup_already_complete"
          : "auth_cleanup_complete",
    },
  );
}
