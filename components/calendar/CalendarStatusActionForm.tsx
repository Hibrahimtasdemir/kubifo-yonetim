"use client";

import { useLocale } from "next-intl";
import { transitionCalendarEventStatus } from "@/app/takvim/actions";

export default function CalendarStatusActionForm({
  eventId,
  expectedStatus,
  newStatus,
}: {
  eventId: string;
  expectedStatus: "draft" | "published";
  newStatus: "published" | "cancelled";
}) {
  const locale = useLocale() === "de" ? "de" : "tr";

  const isCancel = newStatus === "cancelled";

  function handleSubmit(
    event: React.FormEvent<HTMLFormElement>,
  ) {
    if (!isCancel) {
      return;
    }

    const confirmed = window.confirm(
      locale === "de"
        ? "Möchtest du diesen Termin wirklich absagen? Diese Aktion kann nicht rückgängig gemacht werden."
        : "Bu etkinliği gerçekten iptal etmek istiyor musun? Bu işlem geri alınamaz.",
    );

    if (!confirmed) {
      event.preventDefault();
    }
  }

  return (
    <form
      action={transitionCalendarEventStatus}
      onSubmit={handleSubmit}
      className="mt-4"
    >
      <input
        type="hidden"
        name="eventId"
        value={eventId}
      />
      <input
        type="hidden"
        name="expectedStatus"
        value={expectedStatus}
      />
      <input
        type="hidden"
        name="newStatus"
        value={newStatus}
      />

      <button
        type="submit"
        className={
          isCancel
            ? "inline-flex min-h-11 w-full items-center justify-center rounded-xl border border-rose-200 bg-rose-50 px-4 text-sm font-black text-rose-700 transition hover:bg-rose-100"
            : "inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-emerald-600 px-4 text-sm font-black text-white transition hover:bg-emerald-700"
        }
      >
        {isCancel
          ? locale === "de"
            ? "Termin absagen"
            : "Etkinliği İptal Et"
          : locale === "de"
            ? "Veröffentlichen"
            : "Yayınla"}
      </button>
    </form>
  );
}