"use client";

import type { FormEvent } from "react";
import { updateAcademicYearStatus } from "@/app/donem-yonetimi/actions";

type AcademicYearStatus = "draft" | "active" | "archived";

type Props = {
  locale: string;
  academicYearId: string;
  academicYearLabel: string;
  currentStatus?: AcademicYearStatus;
  nextStatus: AcademicYearStatus;
  label: string;
  classCount?: number;
  curriculumCount?: number;
  currentActiveAcademicYearLabel?: string | null;
};

export default function AcademicYearStatusActionForm({
  locale,
  academicYearId,
  academicYearLabel,
  currentStatus,
  nextStatus,
  label,
  classCount = 0,
  curriculumCount = 0,
  currentActiveAcademicYearLabel = null,
}: Props) {
  const isGerman = locale === "de";

  const isActivationBlocked =
    nextStatus === "active" &&
    currentActiveAcademicYearLabel !== null &&
    currentActiveAcademicYearLabel !== academicYearLabel;

  function getConfirmationText() {
    if (nextStatus === "active") {
      return isGerman
        ? [
            `"${academicYearLabel}" wirklich aktivieren?`,
            "",
            "Dieser Zeitraum wird zum aktiven Schuljahr.",
            `Klassen: ${classCount}`,
            `Lehrpläne: ${curriculumCount}`,
            "",
            "Es kann immer nur ein Schuljahr gleichzeitig aktiv sein.",
          ].join("\n")
        : [
            `"${academicYearLabel}" gerçekten aktif edilsin mi?`,
            "",
            "Bu dönem aktif eğitim yılı olacak.",
            `Sınıf: ${classCount}`,
            `Müfredat: ${curriculumCount}`,
            "",
            "Aynı anda yalnızca bir dönem aktif olabilir.",
          ].join("\n");
    }

    if (nextStatus === "draft") {
      if (currentStatus === "archived") {
        return isGerman
          ? [
              `"${academicYearLabel}" wieder auf Entwurf setzen?`,
              "",
              "Der Zeitraum wird aus dem Archiv zurückgeholt.",
              "Gespeicherte Daten werden nicht gelöscht.",
              "",
              `Klassen: ${classCount}`,
              `Lehrpläne: ${curriculumCount}`,
            ].join("\n")
          : [
              `"${academicYearLabel}" taslağa geri alınsın mı?`,
              "",
              "Dönem arşivden çıkarılacak.",
              "Kayıtlı veriler silinmeyecek.",
              "",
              `Sınıf: ${classCount}`,
              `Müfredat: ${curriculumCount}`,
            ].join("\n");
      }

      return isGerman
        ? [
            `"${academicYearLabel}" wieder auf Entwurf setzen?`,
            "",
            "Der Zeitraum ist danach nicht mehr aktiv.",
            "Gespeicherte Daten werden nicht gelöscht.",
            "",
            `Klassen: ${classCount}`,
            `Lehrpläne: ${curriculumCount}`,
          ].join("\n")
        : [
            `"${academicYearLabel}" taslağa alınsın mı?`,
            "",
            "Bu dönem artık aktif olmayacak.",
            "Kayıtlı veriler silinmeyecek.",
            "",
            `Sınıf: ${classCount}`,
            `Müfredat: ${curriculumCount}`,
          ].join("\n");
    }

    return isGerman
      ? [
          `"${academicYearLabel}" wirklich archivieren?`,
          "",
          "Der Zeitraum wird archiviert.",
          "Gespeicherte Daten werden nicht gelöscht.",
          "",
          `Klassen: ${classCount}`,
          `Lehrpläne: ${curriculumCount}`,
          "",
          "Der Zeitraum kann später wieder auf Entwurf gesetzt werden.",
        ].join("\n")
      : [
          `"${academicYearLabel}" arşivlensin mi?`,
          "",
          "Dönem arşivlenecek.",
          "Kayıtlı veriler silinmeyecek.",
          "",
          `Sınıf: ${classCount}`,
          `Müfredat: ${curriculumCount}`,
          "",
          "Dönem daha sonra tekrar taslağa alınabilir.",
        ].join("\n");
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    if (isActivationBlocked) {
      event.preventDefault();

      window.alert(
        isGerman
          ? `"${currentActiveAcademicYearLabel}" ist bereits aktiv. Setze dieses Schuljahr zuerst auf Entwurf oder archiviere es.`
          : `"${currentActiveAcademicYearLabel}" zaten aktif dönem. Yeni dönemi aktifleştirmeden önce mevcut dönemi taslağa alın veya arşivleyin.`,
      );

      return;
    }

    if (!window.confirm(getConfirmationText())) {
      event.preventDefault();
    }
  }

  const buttonClassName =
    nextStatus === "active"
      ? "inline-flex min-h-12 items-center justify-center rounded-xl bg-emerald-600 px-4 text-sm font-bold text-white transition hover:bg-emerald-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300"
      : nextStatus === "archived"
        ? "inline-flex min-h-12 items-center justify-center rounded-xl border border-amber-300 bg-amber-50 px-4 text-sm font-bold text-amber-800 transition hover:bg-amber-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-200"
        : "inline-flex min-h-12 items-center justify-center rounded-xl border border-[#264253]/25 bg-[#edf4f7] px-4 text-sm font-bold text-[#264253] transition hover:border-[#264253]/40 hover:bg-[#dfecef] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#264253]/20";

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