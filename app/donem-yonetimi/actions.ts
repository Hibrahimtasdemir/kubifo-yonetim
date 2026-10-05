"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createAuditLog } from "@/lib/audit";
import { requirePermission } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

const ACADEMIC_YEAR_STATUSES = ["draft", "active", "archived"] as const;
const FIXED_BREAKS = [
  {
    key: "autumn",
    breakType: "autumn",
    codePrefix: "autumn",
    nameTr: "Sonbahar Tatili",
    nameDe: "Herbstferien",
  },
  {
    key: "christmas",
    breakType: "christmas",
    codePrefix: "christmas",
    nameTr: "Kış / Noel Tatili",
    nameDe: "Winter- / Weihnachtsferien",
  },
  {
    key: "easter",
    breakType: "easter",
    codePrefix: "easter",
    nameTr: "Paskalya Tatili",
    nameDe: "Osterferien",
  },
  {
    key: "summer",
    breakType: "summer",
    codePrefix: "summer",
    nameTr: "Yaz Tatili",
    nameDe: "Sommerferien",
  },
] as const;

const OFFICIAL_SOURCE_NAME =
  "Ministerium für Schule und Bildung des Landes Nordrhein-Westfalen";

type AcademicYearStatus = (typeof ACADEMIC_YEAR_STATUSES)[number];
type FixedBreakKey = (typeof FIXED_BREAKS)[number]["key"];

type AcademicYearInput = {
  label: string;
  associationStartDate: string;
  associationEndDate: string;
  defaultMeetingWeekday: number;
  notes: string;
};

type FixedBreakInput = {
  key: FixedBreakKey;
  startsOn: string;
  endsOn: string;
};

type DatabaseErrorLike = {
  code?: string;
  message?: string;
  details?: string;
  hint?: string;
};

function getTextValue(formData: FormData, fieldName: string) {
  const value = formData.get(fieldName);

  return typeof value === "string" ? value.trim() : "";
}

function isValidUuid(value: string) {
  return UUID_PATTERN.test(value);
}

function isValidIsoDate(value: string) {
  if (!ISO_DATE_PATTERN.test(value)) {
    return false;
  }

  const date = new Date(`${value}T00:00:00Z`);

  return (
    Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value
  );
}

function normalizeAcademicYearLabel(value: string) {
  return value.replace(/\s+/g, "").replace("/", "-");
}

function parseAcademicYearLabel(value: string) {
  const normalizedValue = normalizeAcademicYearLabel(value);
  const match = /^(\d{4})-(\d{4})$/.exec(normalizedValue);

  if (!match) {
    return null;
  }

  const firstYear = Number(match[1]);
  const secondYear = Number(match[2]);

  if (secondYear !== firstYear + 1) {
    return null;
  }

  return {
    label: normalizedValue,
    firstYear,
    secondYear,
  };
}

function parseAcademicYearInput(formData: FormData): AcademicYearInput | null {
  const parsedLabel = parseAcademicYearLabel(getTextValue(formData, "label"));

  const associationStartDate = getTextValue(
    formData,
    "associationStartDate",
  );

  const associationEndDate = getTextValue(
    formData,
    "associationEndDate",
  );

  const defaultMeetingWeekday = Number(
    getTextValue(formData, "defaultMeetingWeekday"),
  );

  const notes = getTextValue(formData, "notes");

  if (
    !parsedLabel ||
    !isValidIsoDate(associationStartDate) ||
    !isValidIsoDate(associationEndDate) ||
    associationEndDate < associationStartDate ||
    !Number.isInteger(defaultMeetingWeekday) ||
    defaultMeetingWeekday < 1 ||
    defaultMeetingWeekday > 7 ||
    notes.length > 1500
  ) {
    return null;
  }

  if (
    Number(associationStartDate.slice(0, 4)) !== parsedLabel.firstYear ||
    Number(associationEndDate.slice(0, 4)) !== parsedLabel.secondYear
  ) {
    return null;
  }

  return {
    label: parsedLabel.label,
    associationStartDate,
    associationEndDate,
    defaultMeetingWeekday,
    notes,
  };
}

function parseFixedBreaks(formData: FormData): FixedBreakInput[] | null {
  const breaks = FIXED_BREAKS.map((fixedBreak) => ({
    key: fixedBreak.key,
    startsOn: getTextValue(formData, `${fixedBreak.key}StartsOn`),
    endsOn: getTextValue(formData, `${fixedBreak.key}EndsOn`),
  }));

  const allValid = breaks.every(
    (schoolBreak) =>
      isValidIsoDate(schoolBreak.startsOn) &&
      isValidIsoDate(schoolBreak.endsOn) &&
      schoolBreak.endsOn >= schoolBreak.startsOn,
  );

  return allValid ? breaks : null;
}

function redirectToSuccess(successCode: string): never {
  redirect(`/donem-yonetimi?success=${encodeURIComponent(successCode)}`);
}

function redirectToError(errorCode: string): never {
  redirect(`/donem-yonetimi?error=${encodeURIComponent(errorCode)}`);
}

function revalidateTermManagementPages() {
  revalidatePath("/donem-yonetimi");
  revalidatePath("/mufredat", "layout");
  revalidatePath("/siniflar", "layout");
  revalidatePath("/islem-gecmisi");
}

function isSingleActiveYearViolation(error: DatabaseErrorLike | null) {
  if (error?.code !== "23505") {
    return false;
  }

  const searchableText = [
    error.message,
    error.details,
    error.hint,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();

  return searchableText.includes("one_active_academic_year");
}

async function hasAnotherActiveAcademicYear(currentAcademicYearId?: string) {
  let query = supabaseAdmin
    .from("academic_years")
    .select("id")
    .eq("status", "active")
    .limit(1);

  if (currentAcademicYearId) {
    query = query.neq("id", currentAcademicYearId);
  }

  const { data, error } = await query;

  if (error) {
    console.error("[Aktif eğitim yılı kontrol edilemedi]", {
      message: error.message,
      code: error.code,
    });

    return true;
  }

  return (data ?? []).length > 0;
}
function isAllowedAcademicYearStatusTransition(
  currentStatus: AcademicYearStatus,
  nextStatus: AcademicYearStatus,
) {
  if (currentStatus === nextStatus) {
    return false;
  }

  if (currentStatus === "draft") {
    return nextStatus === "active" || nextStatus === "archived";
  }

  if (currentStatus === "active") {
    return nextStatus === "draft" || nextStatus === "archived";
  }

  return nextStatus === "draft";
}

export async function createAcademicYear(formData: FormData) {
  const currentUser = await requirePermission("education.term.manage");
  const input = parseAcademicYearInput(formData);

  if (!input) {
    redirectToError("invalid-academic-year");
  }

  const { data, error } = await supabaseAdmin
    .from("academic_years")
    .insert({
      label: input.label,
      association_start_date: input.associationStartDate,
      association_end_date: input.associationEndDate,
      default_meeting_weekday: input.defaultMeetingWeekday,
      status: "draft",
      notes: input.notes || null,
    })
    .select("id, label")
    .single();

  if (error || !data) {
    console.error("[Eğitim yılı oluşturulamadı]", {
      message: error?.message,
      code: error?.code,
      details: error?.details,
    });

    if (isSingleActiveYearViolation(error)) {
      redirectToError("active-year-exists");
    }

    redirectToError(
      error?.code === "23505"
        ? "academic-year-already-exists"
        : "academic-year-create-failed",
    );
  }

  await createAuditLog({
    actorUserId: currentUser.id,
    action: "academic_year_created",
    entityType: "academic_year",
    entityId: data.id,
    summary: `${data.label} eğitim yılı oluşturuldu.`,
    metadata: {
      associationStartDate: input.associationStartDate,
      associationEndDate: input.associationEndDate,
      status: "draft",
    },
  });

  revalidateTermManagementPages();
  redirectToSuccess("academic-year-created");
}

export async function updateAcademicYear(formData: FormData) {
  const currentUser = await requirePermission("education.term.manage");
  const academicYearId = getTextValue(formData, "academicYearId");
  const input = parseAcademicYearInput(formData);

  if (!isValidUuid(academicYearId) || !input) {
    redirectToError("invalid-academic-year");
  }

  const { data: existingAcademicYear, error: existingAcademicYearError } =
    await supabaseAdmin
      .from("academic_years")
      .select("id, label, status")
      .eq("id", academicYearId)
      .maybeSingle();

  if (existingAcademicYearError || !existingAcademicYear) {
    console.error("[Güncellenecek eğitim yılı bulunamadı]", {
      message: existingAcademicYearError?.message,
      code: existingAcademicYearError?.code,
    });

    redirectToError("academic-year-not-found");
  }

  if (input.label !== existingAcademicYear.label) {
    redirectToError("academic-year-label-locked");
  }
  const { data, error } = await supabaseAdmin
    .from("academic_years")
    .update({
      association_start_date: input.associationStartDate,
      association_end_date: input.associationEndDate,
      default_meeting_weekday: input.defaultMeetingWeekday,
      notes: input.notes || null,
    })
    .eq("id", academicYearId)
    .select("id, label")
    .maybeSingle();

  if (error || !data) {
    console.error("[Eğitim yılı güncellenemedi]", {
      message: error?.message,
      code: error?.code,
      details: error?.details,
    });

    if (isSingleActiveYearViolation(error)) {
      redirectToError("active-year-exists");
    }

    redirectToError("academic-year-update-failed");
  }

  await createAuditLog({
    actorUserId: currentUser.id,
    action: "academic_year_updated",
    entityType: "academic_year",
    entityId: data.id,
    summary: `${data.label} eğitim yılı güncellendi.`,
    metadata: {
      associationStartDate: input.associationStartDate,
      associationEndDate: input.associationEndDate,
      status: existingAcademicYear.status,
    },
  });

  revalidateTermManagementPages();
  redirectToSuccess("academic-year-updated");
}

export async function updateAcademicYearStatus(formData: FormData) {
  const currentUser = await requirePermission("education.term.manage");

  const academicYearId = getTextValue(formData, "academicYearId");
  const status = getTextValue(formData, "status") as AcademicYearStatus;

  if (
    !isValidUuid(academicYearId) ||
    !ACADEMIC_YEAR_STATUSES.includes(status)
  ) {
    redirectToError("invalid-academic-year");
  }

  const {
    data: existingAcademicYear,
    error: existingAcademicYearError,
  } = await supabaseAdmin
    .from("academic_years")
    .select("id, label, status")
    .eq("id", academicYearId)
    .maybeSingle();

  if (existingAcademicYearError || !existingAcademicYear) {
    console.error("[Durumu güncellenecek eğitim yılı bulunamadı]", {
      message: existingAcademicYearError?.message,
      code: existingAcademicYearError?.code,
    });

    redirectToError("academic-year-not-found");
  }

  const currentStatus = existingAcademicYear.status as AcademicYearStatus;

  if (
    !ACADEMIC_YEAR_STATUSES.includes(currentStatus) ||
    !isAllowedAcademicYearStatusTransition(currentStatus, status)
  ) {
    console.error("[Geçersiz eğitim yılı durum geçişi]", {
      academicYearId,
      currentStatus,
      nextStatus: status,
    });

    redirectToError("academic-year-status-failed");
  }

  if (
    status === "active" &&
    (await hasAnotherActiveAcademicYear(academicYearId))
  ) {
    redirectToError("active-year-exists");
  }

  const { data, error } = await supabaseAdmin
    .from("academic_years")
    .update({ status })
    .eq("id", academicYearId)
    .eq("status", currentStatus)
    .select("id, label, status")
    .maybeSingle();

  if (error || !data) {
    console.error("[Eğitim yılı durumu güncellenemedi]", {
      message: error?.message,
      code: error?.code,
      details: error?.details,
      currentStatus,
      nextStatus: status,
    });

    if (isSingleActiveYearViolation(error)) {
      redirectToError("active-year-exists");
    }

    redirectToError("academic-year-status-failed");
  }

  await createAuditLog({
    actorUserId: currentUser.id,
    action: "academic_year_status_updated",
    entityType: "academic_year",
    entityId: data.id,
    summary: `${data.label} eğitim yılı durumu ${currentStatus} → ${status} olarak güncellendi.`,
    metadata: {
      previousStatus: currentStatus,
      nextStatus: status,
    },
  });

  revalidateTermManagementPages();

  redirectToSuccess("academic-year-status-updated");
}

export async function saveFixedSchoolBreaks(formData: FormData) {
  const currentUser = await requirePermission("education.term.manage");
  const academicYearId = getTextValue(formData, "academicYearId");
  const fixedBreakInputs = parseFixedBreaks(formData);

  if (!isValidUuid(academicYearId) || !fixedBreakInputs) {
    redirectToError("invalid-school-breaks");
  }

  const { data: academicYear, error: academicYearError } = await supabaseAdmin
    .from("academic_years")
    .select("id, label")
    .eq("id", academicYearId)
    .maybeSingle();

  if (academicYearError || !academicYear) {
    console.error("[Tatil tarihleri için eğitim yılı bulunamadı]", {
      message: academicYearError?.message,
      code: academicYearError?.code,
    });

    redirectToError("academic-year-not-found");
  }

  const parsedLabel = parseAcademicYearLabel(academicYear.label);

  if (!parsedLabel) {
    redirectToError("invalid-academic-year");
  }

  const rows = fixedBreakInputs.map((input) => {
    const definition = FIXED_BREAKS.find((item) => item.key === input.key);

    if (!definition) {
      throw new Error(`Unsupported fixed break key: ${input.key}`);
    }

    const codeYear =
      definition.key === "autumn" || definition.key === "christmas"
        ? parsedLabel.firstYear
        : parsedLabel.secondYear;

    return {
      academic_year_id: academicYearId,
      code: `${definition.codePrefix}_${codeYear}`,
      name_tr: `${definition.nameTr} ${codeYear}`,
      name_de: `${definition.nameDe} ${codeYear}`,
      break_type: definition.breakType,
      starts_on: input.startsOn,
      ends_on: input.endsOn,
      blocks_lessons: true,
      source_type: "official_nrw",
      source_name: OFFICIAL_SOURCE_NAME,
      source_url: null,
      notes: null,
    };
  });

  const { error } = await supabaseAdmin.from("school_breaks").upsert(rows, {
    onConflict: "academic_year_id,code",
  });

  if (error) {
    console.error("[Sabit NRW tatilleri kaydedilemedi]", {
      message: error.message,
      code: error.code,
      details: error.details,
      hint: error.hint,
    });

    redirectToError("school-breaks-save-failed");
  }

  await createAuditLog({
    actorUserId: currentUser.id,
    action: "school_breaks_saved",
    entityType: "academic_year",
    entityId: academicYearId,
    summary: `${academicYear.label} için dört temel NRW tatili kaydedildi.`,
    metadata: Object.fromEntries(
      fixedBreakInputs.map((item) => [
        item.key,
        {
          startsOn: item.startsOn,
          endsOn: item.endsOn,
        },
      ]),
    ),
  });

  revalidateTermManagementPages();
  redirectToSuccess("school-breaks-saved");
}