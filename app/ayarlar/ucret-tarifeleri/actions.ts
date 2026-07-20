"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createAuditLog } from "@/lib/audit";
import { requireAnyRole } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";

type EducationFeePlan = {
  id: string;
  academic_year: string;
  monthly_fee: number | string;
  registration_fee: number | string;
  annual_material_fee: number | string;
  collection_day: number;
  valid_from: string;
  valid_until: string;
  note: string | null;
  is_active: boolean;
};

type FeePlanInput = {
  academicYear: string;
  monthlyFee: number;
  registrationFee: number;
  annualMaterialFee: number;
  collectionDay: number;
  validFrom: string;
  validUntil: string;
  note: string;
  isActive: boolean;
};

function getTextValue(
  formData: FormData,
  fieldName: string
) {
  const value = formData.get(fieldName);

  return typeof value === "string"
    ? value.trim()
    : "";
}

function getCheckboxValue(
  formData: FormData,
  fieldName: string
) {
  return formData.get(fieldName) === "on";
}

function normalizeAcademicYear(
  value: string
) {
  return value
    .replace(/\s+/g, "")
    .trim();
}

function isValidAcademicYear(
  value: string
) {
  const match =
    /^(\d{4})\/(\d{4})$/.exec(
      value
    );

  if (!match) {
    return false;
  }

  const firstYear = Number(match[1]);
  const secondYear = Number(match[2]);

  return secondYear === firstYear + 1;
}

function parseMoneyValue(
  value: string
) {
  const normalizedValue =
    value.includes(",")
      ? value
          .replace(/\./g, "")
          .replace(",", ".")
      : value;

  const parsedValue = Number(
    normalizedValue
      .replace(/\s+/g, "")
      .trim()
  );

  if (
    !Number.isFinite(parsedValue) ||
    parsedValue < 0 ||
    parsedValue > 1_000_000
  ) {
    return null;
  }

  return Math.round(
    parsedValue * 100
  ) / 100;
}

function parseCollectionDay(
  value: string
) {
  const parsedValue = Number(value);

  if (
    !Number.isInteger(parsedValue) ||
    parsedValue < 1 ||
    parsedValue > 28
  ) {
    return null;
  }

  return parsedValue;
}

function isValidDateValue(
  value: string
) {
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(
      value
    )
  ) {
    return false;
  }

  const date = new Date(
    `${value}T12:00:00`
  );

  return !Number.isNaN(
    date.getTime()
  );
}

function parseFeePlanInput(
  formData: FormData
): FeePlanInput | null {
  const academicYear =
    normalizeAcademicYear(
      getTextValue(
        formData,
        "academicYear"
      )
    );

  const monthlyFee =
    parseMoneyValue(
      getTextValue(
        formData,
        "monthlyFee"
      )
    );

  const registrationFee =
    parseMoneyValue(
      getTextValue(
        formData,
        "registrationFee"
      )
    );

  const annualMaterialFee =
    parseMoneyValue(
      getTextValue(
        formData,
        "annualMaterialFee"
      )
    );

  const collectionDay =
    parseCollectionDay(
      getTextValue(
        formData,
        "collectionDay"
      )
    );

  const validFrom =
    getTextValue(
      formData,
      "validFrom"
    );

  const validUntil =
    getTextValue(
      formData,
      "validUntil"
    );

  const note =
    getTextValue(
      formData,
      "note"
    );

  const isActive =
    getCheckboxValue(
      formData,
      "isActive"
    );

  if (
    !isValidAcademicYear(
      academicYear
    ) ||
    monthlyFee === null ||
    registrationFee === null ||
    annualMaterialFee === null ||
    collectionDay === null ||
    !isValidDateValue(
      validFrom
    ) ||
    !isValidDateValue(
      validUntil
    ) ||
    validUntil < validFrom ||
    note.length > 1000
  ) {
    return null;
  }

  return {
    academicYear,
    monthlyFee,
    registrationFee,
    annualMaterialFee,
    collectionDay,
    validFrom,
    validUntil,
    note,
    isActive,
  };
}

function redirectToFeePlans(
  message: string
): never {
  redirect(
    `/ayarlar/ucret-tarifeleri?error=${encodeURIComponent(
      message
    )}`
  );
}

function getDatabaseErrorMessage(
  error: {
    code?: string;
    message?: string;
  } | null
) {
  if (
    error?.code === "23505"
  ) {
    return "Bu eğitim dönemi için zaten bir ücret tarifesi bulunuyor.";
  }

  if (
    error?.code === "23514"
  ) {
    return "Ücret, tarih veya tahsilat günü bilgileri geçerli değil.";
  }

  if (
    error?.message?.includes(
      "Ücret tarifesi bulunamadı"
    )
  ) {
    return "Ücret tarifesi bulunamadı.";
  }

  return "İşlem tamamlanamadı. Lütfen bilgileri kontrol ederek tekrar deneyin.";
}

function revalidateFeePlanPages() {
  revalidatePath(
    "/ayarlar/ucret-tarifeleri"
  );

  revalidatePath(
    "/ogrenciler/yeni"
  );

  revalidatePath(
    "/ogrenciler",
    "layout"
  );

  revalidatePath(
    "/finans-raporlari"
  );

  revalidatePath(
    "/islem-gecmisi"
  );
}

async function getFeePlan(
  planId: string
) {
  const {
    data,
    error,
  } = await supabaseAdmin
    .from(
      "education_fee_plans"
    )
    .select(
      "id, academic_year, monthly_fee, registration_fee, annual_material_fee, collection_day, valid_from, valid_until, note, is_active"
    )
    .eq("id", planId)
    .maybeSingle();

  if (error) {
    console.error(
      "[Ücret tarifesi alınamadı]",
      error
    );
  }

  return {
    plan:
      data as EducationFeePlan | null,
    error,
  };
}

export async function createEducationFeePlan(
  formData: FormData
) {
  const currentUser =
    await requireAnyRole("admin");

  const input =
    parseFeePlanInput(
      formData
    );

  if (!input) {
    redirectToFeePlans(
      "Eğitim dönemi, ücretler, tahsilat günü ve geçerlilik tarihlerini kontrol edin."
    );
  }

  const {
    data,
    error,
  } = await supabaseAdmin.rpc(
    "save_education_fee_plan",
    {
      p_plan_id: null,
      p_academic_year:
        input.academicYear,
      p_monthly_fee:
        input.monthlyFee,
      p_registration_fee:
        input.registrationFee,
      p_annual_material_fee:
        input.annualMaterialFee,
      p_collection_day:
        input.collectionDay,
      p_valid_from:
        input.validFrom,
      p_valid_until:
        input.validUntil,
      p_note:
        input.note,
      p_is_active:
        input.isActive,
    }
  );

  const plan =
    data as EducationFeePlan | null;

  if (error || !plan) {
    console.error(
      "[Ücret tarifesi oluşturulamadı]",
      error
    );

    redirectToFeePlans(
      getDatabaseErrorMessage(
        error
      )
    );
  }

  await createAuditLog({
    actorUserId:
      currentUser.id,
    action:
      "education_fee_plan_created",
    entityType:
      "education_fee_plan",
    entityId: plan.id,
    summary: `Ücret tarifesi oluşturuldu: ${plan.academic_year}.`,
    metadata: {
      academic_year:
        plan.academic_year,
      monthly_fee:
        plan.monthly_fee,
      registration_fee:
        plan.registration_fee,
      annual_material_fee:
        plan.annual_material_fee,
      collection_day:
        plan.collection_day,
      valid_from:
        plan.valid_from,
      valid_until:
        plan.valid_until,
      is_active:
        plan.is_active,
    },
  });

  revalidateFeePlanPages();

  redirect(
    "/ayarlar/ucret-tarifeleri?success=fee-plan-created"
  );
}

export async function updateEducationFeePlan(
  formData: FormData
) {
  const currentUser =
    await requireAnyRole("admin");

  const planId =
    getTextValue(
      formData,
      "planId"
    );

  const input =
    parseFeePlanInput(
      formData
    );

  if (
    !planId ||
    !input
  ) {
    redirectToFeePlans(
      "Güncellenecek tarife veya form bilgileri geçerli değil."
    );
  }

  const {
    plan: existingPlan,
    error: existingError,
  } = await getFeePlan(
    planId
  );

  if (
    existingError ||
    !existingPlan
  ) {
    redirectToFeePlans(
      "Ücret tarifesi bulunamadı."
    );
  }

  const {
    data,
    error,
  } = await supabaseAdmin.rpc(
    "save_education_fee_plan",
    {
      p_plan_id: planId,
      p_academic_year:
        input.academicYear,
      p_monthly_fee:
        input.monthlyFee,
      p_registration_fee:
        input.registrationFee,
      p_annual_material_fee:
        input.annualMaterialFee,
      p_collection_day:
        input.collectionDay,
      p_valid_from:
        input.validFrom,
      p_valid_until:
        input.validUntil,
      p_note:
        input.note,
      p_is_active:
        input.isActive,
    }
  );

  const updatedPlan =
    data as EducationFeePlan | null;

  if (
    error ||
    !updatedPlan
  ) {
    console.error(
      "[Ücret tarifesi güncellenemedi]",
      error
    );

    redirectToFeePlans(
      getDatabaseErrorMessage(
        error
      )
    );
  }

  await createAuditLog({
    actorUserId:
      currentUser.id,
    action:
      "education_fee_plan_updated",
    entityType:
      "education_fee_plan",
    entityId:
      updatedPlan.id,
    summary: `Ücret tarifesi güncellendi: ${updatedPlan.academic_year}.`,
    metadata: {
      previous: {
        academic_year:
          existingPlan.academic_year,
        monthly_fee:
          existingPlan.monthly_fee,
        registration_fee:
          existingPlan.registration_fee,
        annual_material_fee:
          existingPlan.annual_material_fee,
        collection_day:
          existingPlan.collection_day,
        valid_from:
          existingPlan.valid_from,
        valid_until:
          existingPlan.valid_until,
        note:
          existingPlan.note,
        is_active:
          existingPlan.is_active,
      },
      current: {
        academic_year:
          updatedPlan.academic_year,
        monthly_fee:
          updatedPlan.monthly_fee,
        registration_fee:
          updatedPlan.registration_fee,
        annual_material_fee:
          updatedPlan.annual_material_fee,
        collection_day:
          updatedPlan.collection_day,
        valid_from:
          updatedPlan.valid_from,
        valid_until:
          updatedPlan.valid_until,
        note:
          updatedPlan.note,
        is_active:
          updatedPlan.is_active,
      },
    },
  });

  revalidateFeePlanPages();

  redirect(
    "/ayarlar/ucret-tarifeleri?success=fee-plan-updated"
  );
}

export async function setEducationFeePlanStatus(
  formData: FormData
) {
  const currentUser =
    await requireAnyRole("admin");

  const planId =
    getTextValue(
      formData,
      "planId"
    );

  const nextIsActive =
    getTextValue(
      formData,
      "nextIsActive"
    ) === "true";

  if (!planId) {
    redirectToFeePlans(
      "Ücret tarifesi bulunamadı."
    );
  }

  const {
    plan: existingPlan,
    error: existingError,
  } = await getFeePlan(
    planId
  );

  if (
    existingError ||
    !existingPlan
  ) {
    redirectToFeePlans(
      "Ücret tarifesi bulunamadı."
    );
  }

  if (
    existingPlan.is_active ===
    nextIsActive
  ) {
    redirect(
      "/ayarlar/ucret-tarifeleri"
    );
  }

  const {
    data,
    error,
  } = await supabaseAdmin.rpc(
    "set_education_fee_plan_status",
    {
      p_plan_id: planId,
      p_is_active:
        nextIsActive,
    }
  );

  const updatedPlan =
    data as EducationFeePlan | null;

  if (
    error ||
    !updatedPlan
  ) {
    console.error(
      "[Ücret tarifesi durumu güncellenemedi]",
      error
    );

    redirectToFeePlans(
      getDatabaseErrorMessage(
        error
      )
    );
  }

  await createAuditLog({
    actorUserId:
      currentUser.id,
    action:
      nextIsActive
        ? "education_fee_plan_activated"
        : "education_fee_plan_deactivated",
    entityType:
      "education_fee_plan",
    entityId:
      updatedPlan.id,
    summary: `Ücret tarifesi ${
      nextIsActive
        ? "aktif edildi"
        : "pasife alındı"
    }: ${updatedPlan.academic_year}.`,
    metadata: {
      academic_year:
        updatedPlan.academic_year,
      is_active:
        updatedPlan.is_active,
    },
  });

  revalidateFeePlanPages();

  redirect(
    `/ayarlar/ucret-tarifeleri?success=${
      nextIsActive
        ? "fee-plan-activated"
        : "fee-plan-deactivated"
    }`
  );
}