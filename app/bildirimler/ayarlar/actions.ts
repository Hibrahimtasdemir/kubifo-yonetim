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

function isValidSubscription(
  value: BrowserPushSubscription,
) {
  return Boolean(
    value.endpoint?.trim() &&
      value.keys?.p256dh?.trim() &&
      value.keys?.auth?.trim(),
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

  const requestHeaders = await headers();
  const userAgent =
    requestHeaders.get("user-agent");

  const now = new Date().toISOString();

  const { error } = await supabaseAdmin
    .from("push_subscriptions")
    .upsert(
      {
        user_id: currentUser.id,
        endpoint:
          subscription.endpoint,
        p256dh:
          subscription.keys.p256dh,
        auth: subscription.keys.auth,
        user_agent:
          userAgent || null,
        is_active: true,
        disabled_at: null,
        last_seen_at: now,
      },
      {
        onConflict: "endpoint",
      },
    );

  if (error) {
    console.error(
      "[Push aboneliği kaydedilemedi]",
      {
        userId: currentUser.id,
        code: error.code,
        message: error.message,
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