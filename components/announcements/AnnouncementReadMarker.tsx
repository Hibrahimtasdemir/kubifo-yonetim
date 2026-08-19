"use client";

import { useEffect } from "react";
import { markAnnouncementRead } from "@/app/duyurular/[id]/actions";

type Props = {
  announcementId: string;
};

const DEDUPE_WINDOW_MS = 5000;

export default function AnnouncementReadMarker({
  announcementId,
}: Props) {
  useEffect(() => {
    const storageKey = `kubifo:announcement-read:${announcementId}`;
    const now = Date.now();

    try {
      const previousValue =
        window.sessionStorage.getItem(storageKey);
      const previousTimestamp = previousValue
        ? Number(previousValue)
        : 0;

      if (
        Number.isFinite(previousTimestamp) &&
        now - previousTimestamp < DEDUPE_WINDOW_MS
      ) {
        return;
      }

      window.sessionStorage.setItem(
        storageKey,
        String(now),
      );
    } catch {
      // sessionStorage kullanılamasa da gerçek görüntüleme
      // kaydını engelleme.
    }

    let cancelled = false;

    void markAnnouncementRead(announcementId).then(
      (result) => {
        if (cancelled || result.ok) {
          return;
        }

        try {
          window.sessionStorage.removeItem(storageKey);
        } catch {
          // no-op
        }
      },
    );

    return () => {
      cancelled = true;
    };
  }, [announcementId]);

  return null;
}