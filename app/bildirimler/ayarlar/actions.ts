"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { requirePermission } from "@/lib/auth";
import { sendPushToUser } from "@/lib/push/server";
import { supabaseAdmin } from "@/lib/supabase/admin";

type BrowserPushSubscription = {
  endpoint: string;
  keys: {
    p256dh: string;
    auth: string;
  };
};

type ExistingPushSubscription = {
  id: string;
  user_id: string;
};

function isRecord(
  value: unknown,
): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isValidSubscription(
  value: unknown,
): value is BrowserPushSubscription {
  if (!isRecord(value) || !isRecord(value.keys)) {
    return false;
  }

  return Boolean(
    typeof value.endpoint === "string" &&
      value.endpoint.trim() &&
      typeof value.keys.p256dh === "string" &&
      value.keys.p256dh.trim() &&
      typeof value.keys.auth === "string" &&
      value.keys.auth.trim(),
  );
}

export async function savePushSubscription(
  subscription: BrowserPushSubscription,
) {
  const currentUser = await requirePermission(
    "communication.notifications.view",
  );

  if (!isValidSubscription(subscription)) {
    return {
      ok: false as const,
      code: "invalid-subscription",
    };
  }

  const endpoint = subscription.endpoint.trim();
  const p256dh = subscription.keys.p256dh.trim();
  const auth = subscription.keys.auth.trim();

  const requestHeaders = await headers();
  const userAgent =
    requestHeaders.get("user-agent");

  const {
    data: existingSubscriptionData,
    error: ownershipError,
  } = await supabaseAdmin
    .from("push_subscriptions")
    .select("id, user_id")
    .eq("endpoint", endpoint)
    .maybeSingle();

  if (ownershipError) {
    console.error(
      "[Push aboneliği sahipliği doğrulanamadı]",
      {
        userId: currentUser.id,
        code: ownershipError.code,
        message: ownershipError.message,
      },
    );

    return {
      ok: false as const,
      code: "save-failed",
    };
  }

  const existingSubscription =
    existingSubscriptionData as ExistingPushSubscription | null;

  if (
    existingSubscription &&
    existingSubscription.user_id !== currentUser.id
  ) {
    console.warn(
      "[Push aboneliği başka bir kullanıcıya ait olduğu için devralınmadı]",
      {
        userId: currentUser.id,
      },
    );

    return {
      ok: false as const,
      code: "subscription-owned-by-another-user",
    };
  }

  const now = new Date().toISOString();

  const subscriptionValues = {
    p256dh,
    auth,
    user_agent:
      userAgent || null,
    is_active: true,
    disabled_at: null,
    last_seen_at: now,
  };

  const saveResult = existingSubscription
    ? await supabaseAdmin
        .from("push_subscriptions")
        .update(subscriptionValues)
        .eq("id", existingSubscription.id)
        .eq("user_id", currentUser.id)
        .select("id")
        .maybeSingle()
    : await supabaseAdmin
        .from("push_subscriptions")
        .insert({
          user_id: currentUser.id,
          endpoint,
          ...subscriptionValues,
        })
        .select("id")
        .maybeSingle();

  if (saveResult.error || !saveResult.data) {
    console.error(
      "[Push aboneliği kaydedilemedi]",
      {
        userId: currentUser.id,
        code: saveResult.error?.code,
        message: saveResult.error?.message,
      },
    );

    return {
      ok: false as const,
      code: "save-failed",
    };
  }

  revalidatePath(
    "/bildirimler/ayarlar",
  );

  return {
    ok: true as const,
  };
}

export async function disablePushSubscription(
  endpoint: string,
) {
  const currentUser = await requirePermission(
    "communication.notifications.view",
  );

  if (!endpoint.trim()) {
    return {
      ok: false as const,
      code: "invalid-endpoint",
    };
  }

  const now = new Date().toISOString();

  const { error } = await supabaseAdmin
    .from("push_subscriptions")
    .update({
      is_active: false,
      disabled_at: now,
      last_seen_at: now,
    })
    .eq("user_id", currentUser.id)
    .eq("endpoint", endpoint);

  if (error) {
    return {
      ok: false as const,
      code: "disable-failed",
    };
  }

  revalidatePath(
    "/bildirimler/ayarlar",
  );

  return {
    ok: true as const,
  };
}

export async function sendTestPush() {
  const currentUser = await requirePermission(
    "communication.notifications.view",
  );

  try {
    const result = await sendPushToUser(
      currentUser.id,
      {
        title: "KUBIFO",
        body:
          "Push bildirimleri başarıyla çalışıyor.",
        href: "/bildirimler",
        tag: `kubifo-test-${Date.now()}`,
      },
    );

    if (
      !result.ok ||
      result.sent < 1
    ) {
      return {
        ok: false as const,
        code: "no-active-device",
      };
    }

    return {
      ok: true as const,
      sent: result.sent,
    };
  } catch (error) {
    console.error(
      "[Test push gönderilemedi]",
      error,
    );

    return {
      ok: false as const,
      code: "push-config-error",
    };
  }
}
