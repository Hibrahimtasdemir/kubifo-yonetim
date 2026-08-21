"use server";

import { revalidatePath } from "next/cache";
import { requirePermission } from "@/lib/auth";
import { getUnreadAnnouncementNotificationIds } from "@/lib/notifications/announcementNotifications";
import { supabaseAdmin } from "@/lib/supabase/admin";

export async function markAllNotificationsRead() {
  const currentUser = await requirePermission(
    "communication.notifications.view",
  );

  const unreadIds =
    await getUnreadAnnouncementNotificationIds(
      currentUser,
    );

  if (unreadIds.length === 0) {
    return;
  }

  const readAt = new Date().toISOString();

  const rows = unreadIds.map(
    (sourceId) => ({
      user_id: currentUser.id,
      notification_type: "announcement",
      source_id: sourceId,
      read_at: readAt,
    }),
  );

  const { error } = await supabaseAdmin
    .from("notification_user_states")
    .upsert(rows, {
      onConflict:
        "user_id,notification_type,source_id",
    });

  if (error) {
    console.error(
      "[Tüm bildirimler okundu işaretlenemedi]",
      {
        userId: currentUser.id,
        unreadCount: unreadIds.length,
        message: error.message,
        code: error.code,
        details: error.details,
        hint: error.hint,
      },
    );

    return;
  }

  revalidatePath("/bildirimler");
  revalidatePath("/dashboard");
  revalidatePath("/");
  revalidatePath("/", "layout");
}