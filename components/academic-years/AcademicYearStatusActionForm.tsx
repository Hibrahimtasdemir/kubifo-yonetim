"use client";

import type { FormEvent } from "react";
import { updateAcademicYearStatus } from "@/app/donem-yonetimi/actions";

type AcademicYearStatus = "draft" | "active" | "archived";

type Props = {
  locale: string;
  academicYearId: string;
  academicYearLabel: string;
  nextStatus: AcademicYearStatus;
  label: string;
};

export default function AcademicYearStatusActionForm({
  locale,
  academicYearId,
  academicYearLabel,
  nextStatus,
  label,
}: Props) {
  const isGerman = locale === "de";

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    const confirmation =
      nextStatus === "active"
        ? isGerman
          ? `"${academicYearLabel}" wirklich aktivieren? Dieser Zeitraum wird zum aktiven Schuljahr.`
          : `"${academicYearLabel}" gerçekten aktif edilsin mi? Bu dönem aktif eğitim yılı olacak.`
        : nextStatus === "draft"
          ? isGerman
            ? `"${academicYearLabel}" wieder auf Entwurf setzen? Der Zeitraum ist danach nicht mehr aktiv.`
            : `"${academicYearLabel}" taslağa alınsın mı? Bu dönem artık aktif olmayacak.`
          : isGerman
            ? `"${academicYearLabel}" archivieren? Der Zeitraum bleibt gespeichert, wird aber aus den aktiven Abläufen entfernt.`
            : `"${academicYearLabel}" arşivlensin mi? Dönem kayıtlı kalır ancak aktif işlemlerden çıkarılır.`;

    if (!window.confirm(confirmation)) {
      event.preventDefault();
    }
  }

  const buttonClassName =
    nextStatus === "active"
      ? "inline-flex min-h-12 items-center justify-center rounded-xl bg-emerald-600 px-4 text-sm font-bold text-white transition hover:bg-emerald-700"
      : nextStatus === "archived"
        ? "inline-flex min-h-12 items-center justify-center rounded-xl border border-amber-300 bg-amber-50 px-4 text-sm font-bold text-amber-800 transition hover:bg-amber-100"
        : "inline-flex min-h-12 items-center justify-center rounded-xl border border-slate-200 bg-white px-4 text-sm font-bold text-slate-700 transition hover:bg-slate-100";

  return (
    <form action={updateAcademicYearStatus} onSubmit={handleSubmit}>
      <input type="hidden" name="academicYearId" value={academicYearId} />
      <input type="hidden" name="status" value={nextStatus} />

      <button type="submit" className={buttonClassName}>
        {label}
      </button>
    </form>
  );
}