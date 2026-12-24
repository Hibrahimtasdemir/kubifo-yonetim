"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { useFormStatus } from "react-dom";
import {
  captureFormDraft,
  restoreFormDraft,
  type FormDraft,
} from "@/lib/forms/form-draft";

const DRAFT_LIFETIME_MS = 2 * 60 * 1000;
// Koşullu alanlar (ör. SEPA veya yeni veli) seçimden sonra ekrana geldiği
// için geri yükleme kısa aralıklarla tekrarlanır.
const RESTORE_DELAYS_MS = [0, 60, 200, 500];

// Yalnızca sekmenin belleğinde durur; tarayıcıya veya adrese yazılmaz.
const drafts = new Map<string, FormDraft>();

/**
 * Sunucu formu hatayla geri çevirdiğinde girilen bilgileri geri getirir.
 * Formun içine yerleştirilir. Şifre ve dosya alanları saklanmaz.
 */
export default function FormDraftKeeper({
  hasError,
}: {
  hasError: boolean;
}) {
  const markerRef = useRef<HTMLSpanElement>(null);
  const pathname = usePathname();
  const { pending } = useFormStatus();

  useEffect(() => {
    const form = markerRef.current?.closest("form");

    if (!form) return;

    const handleSubmit = () => {
      const draft = captureFormDraft(form);

      drafts.set(pathname, draft);
      window.setTimeout(() => {
        if (drafts.get(pathname) === draft) drafts.delete(pathname);
      }, DRAFT_LIFETIME_MS);
    };

    form.addEventListener("submit", handleSubmit, true);

    return () => form.removeEventListener("submit", handleSubmit, true);
  }, [pathname]);

  useEffect(() => {
    if (pending) return;

    const form = markerRef.current?.closest("form");
    const draft = drafts.get(pathname);

    if (!form || !draft) return;

    if (!hasError) {
      drafts.delete(pathname);
      return;
    }

    const restoredKeys = new Set<string>();
    const timers = RESTORE_DELAYS_MS.map((delay, index) =>
      window.setTimeout(() => {
        restoreFormDraft(form, draft, restoredKeys);

        if (
          index === RESTORE_DELAYS_MS.length - 1 &&
          drafts.get(pathname) === draft
        ) {
          drafts.delete(pathname);
        }
      }, delay),
    );

    return () => timers.forEach((timer) => window.clearTimeout(timer));
  }, [hasError, pathname, pending]);

  return <span ref={markerRef} hidden />;
}
