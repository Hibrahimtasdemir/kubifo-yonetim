"use client";

import { useLocale } from "next-intl";
import { transitionCalendarEventStatus } from "@/app/takvim/actions";
import { buttonClass } from "@/lib/ui/button-class";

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
        className={buttonClass({
        variant: isCancel ? "dangerSoft" : "primary",
        className: "w-full",
      })}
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