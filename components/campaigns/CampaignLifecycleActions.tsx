"use client";

import Link from "next/link";
import {
  archiveCampaign,
  completeCampaign,
  publishCampaign,
} from "@/app/kampanyalar/[id]/lifecycle-actions";
import type { CampaignStatus } from "@/lib/campaigns/service";

export default function CampaignLifecycleActions({
  campaignId,
  status,
  locale,
}: {
  campaignId: string;
  status: CampaignStatus;
  locale: "tr" | "de";
}) {
  const isGerman = locale === "de";

  if (status === "archived") {
    return null;
  }

  return (
    <div className="flex flex-wrap gap-2">
      {status === "draft" && (
        <>
          <Link
            href={`/kampanyalar/${campaignId}/edit`}
            className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-black text-slate-700 transition hover:border-violet-200 hover:text-violet-700"
          >
            {isGerman
              ? "Bearbeiten"
              : "Düzenle"}
          </Link>

          <form
            action={publishCampaign}
            onSubmit={(event) => {
              if (
                !window.confirm(
                  isGerman
                    ? "Diese Kampagne jetzt veröffentlichen? Danach können Zielgruppe und Aufgaben nicht mehr strukturell bearbeitet werden."
                    : "Bu kampanya şimdi yayınlansın mı? Yayınlandıktan sonra hedef kitle ve görev yapısı değiştirilemez.",
                )
              ) {
                event.preventDefault();
              }
            }}
          >
            <input
              type="hidden"
              name="campaignId"
              value={campaignId}
            />
            <button
              type="submit"
              className="inline-flex min-h-11 items-center justify-center rounded-xl bg-[#264253] px-4 py-2 text-sm font-black text-white transition hover:bg-[#1b3140]"
            >
              {isGerman
                ? "Veröffentlichen"
                : "Yayınla"}
            </button>
          </form>
        </>
      )}

      {status === "published" && (
        <form
          action={completeCampaign}
          onSubmit={(event) => {
            if (
              !window.confirm(
                isGerman
                  ? "Diese Kampagne abschließen? Danach kann der Fortschritt nicht mehr geändert werden."
                  : "Bu kampanya tamamlansın mı? Sonrasında öğrenci ilerlemesi değiştirilemez.",
              )
            ) {
              event.preventDefault();
            }
          }}
        >
          <input
            type="hidden"
            name="campaignId"
            value={campaignId}
          />
          <button
            type="submit"
            className="inline-flex min-h-11 items-center justify-center rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2 text-sm font-black text-emerald-700 transition hover:bg-emerald-100"
          >
            {isGerman
              ? "Abschließen"
              : "Tamamlandı yap"}
          </button>
        </form>
      )}

      {status === "completed" && (
        <form
          action={archiveCampaign}
          onSubmit={(event) => {
            if (
              !window.confirm(
                isGerman
                  ? "Diese abgeschlossene Kampagne archivieren?"
                  : "Bu tamamlanmış kampanya arşive alınsın mı?",
              )
            ) {
              event.preventDefault();
            }
          }}
        >
          <input
            type="hidden"
            name="campaignId"
            value={campaignId}
          />
          <button
            type="submit"
            className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-black text-slate-700 transition hover:bg-slate-100"
          >
            {isGerman
              ? "Archivieren"
              : "Arşivle"}
          </button>
        </form>
      )}
    </div>
  );
}