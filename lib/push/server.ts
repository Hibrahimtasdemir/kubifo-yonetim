import "server-only";

import webPush from "web-push";
import { supabaseAdmin } from "@/lib/supabase/admin";

type PushPayload = {
  title: string;
  body: string;
  href?: string;
  tag?: string;
};

type PushSubscriptionRow = {
  id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
};

let configured = false;

function configureWebPush() {
  if (configured) {
    return;
  }

  const publicKey =
    process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim();
  const privateKey =
    process.env.VAPID_PRIVATE_KEY?.trim();
  const subject =
    process.env.VAPID_SUBJECT?.trim() ||
    "mailto:info@kubifo.de";

  if (!publicKey || !privateKey) {
    throw new Error(
      "VAPID anahtarları eksik. NEXT_PUBLIC_VAPID_PUBLIC_KEY ve VAPID_PRIVATE_KEY ayarlanmalıdır.",
    );
  }

  webPush.setVapidDetails(
    subject,
    publicKey,
    privateKey,
  );

  configured = true;
}

function toWebPushSubscription(
  row: PushSubscriptionRow,
) {
  return {
    endpoint: row.endpoint,
    keys: {
      p256dh: row.p256dh,
      auth: row.auth,
    },
  };
}

async function disableSubscription(
  id: string,
) {
  const now = new Date().toISOString();

  await supabaseAdmin
    .from("push_subscriptions")
    .update({
      is_active: false,
      disabled_at: now,
      last_seen_at: now,
    })
    .eq("id", id);
}

export async function sendPushToUser(
  userId: string,
  payload: PushPayload,
) {
  configureWebPush();

  const { data, error } =
    await supabaseAdmin
      .from("push_subscriptions")
      .select(
        "id, endpoint, p256dh, auth",
      )
      .eq("user_id", userId)
      .eq("is_active", true);

  if (error) {
    console.error(
      "[Push abonelikleri alınamadı]",
      {
        userId,
        code: error.code,
        message: error.message,
      },
    );

    return {
      ok: false as const,
      sent: 0,
    };
  }

  const subscriptions =
    (data ?? []) as PushSubscriptionRow[];

  let sent = 0;

  for (const subscription of subscriptions) {
    try {
      await webPush.sendNotification(
        toWebPushSubscription(subscription),
        JSON.stringify({
          title: payload.title,
          body: payload.body,
          href:
            payload.href ??
            "/bildirimler",
          tag:
            payload.tag ??
            "kubifo-notification",
        }),
      );

      sent += 1;
    } catch (error) {
      const statusCode =
        typeof error === "object" &&
        error !== null &&
        "statusCode" in error
          ? Number(
              (
                error as {
                  statusCode?: number;
                }
              ).statusCode,
            )
          : null;

      if (
        statusCode === 404 ||
        statusCode === 410
      ) {
        await disableSubscription(
          subscription.id,
        );
        continue;
      }

      console.error(
        "[Push gönderilemedi]",
        {
          userId,
          subscriptionId:
            subscription.id,
          statusCode,
          error:
            error instanceof Error
              ? error.message
              : String(error),
        },
      );
    }
  }

  return {
    ok: true as const,
    sent,
  };
}