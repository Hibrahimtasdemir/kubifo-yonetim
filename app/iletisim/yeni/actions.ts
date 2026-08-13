"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requirePermission } from "@/lib/auth";
import { createAuditLog } from "@/lib/audit";
import { requireEmailCommunicationModuleEnabled } from "@/lib/communication/feature";
import {
  filterRecipientsForAudience,
  loadCommunicationRecipientDirectory,
  type CommunicationAudienceType,
  type CommunicationRecipient,
} from "@/lib/communication/recipients";
import { supabaseAdmin } from "@/lib/supabase/admin";

const AUDIENCE_TYPES: CommunicationAudienceType[] = [
  "all_guardians",
  "class_guardians",
  "selected_guardians",
  "all_members",
  "selected_members",
];

type MessageLanguage = "tr" | "de";

type DraftErrorCode =
  | "invalid-input"
  | "recipient-data-unavailable"
  | "class-required"
  | "recipient-required"
  | "campaign-save-failed"
  | "recipient-save-failed";

function isAudienceType(value: string): value is CommunicationAudienceType {
  return AUDIENCE_TYPES.includes(value as CommunicationAudienceType);
}

function isMessageLanguage(value: string): value is MessageLanguage {
  return value === "tr" || value === "de";
}

function getText(formData: FormData, name: string) {
  const value = formData.get(name);

  return typeof value === "string" ? value.trim() : "";
}

function getSelectedRecipientIds(formData: FormData) {
  return Array.from(
    new Set(
      formData
        .getAll("recipientId")
        .filter((value): value is string => typeof value === "string")
        .map((value) => value.trim())
        .filter(Boolean),
    ),
  );
}

function redirectToDraftForm({
  audienceType,
  classId,
  error,
}: {
  audienceType: CommunicationAudienceType;
  classId?: string;
  error: DraftErrorCode;
}): never {
  const searchParams = new URLSearchParams({
    audience: audienceType,
    error,
  });

  if (classId) {
    searchParams.set("classId", classId);
  }

  redirect(`/iletisim/yeni?${searchParams.toString()}`);
}

function selectChosenRecipients(
  audienceType: CommunicationAudienceType,
  eligibleRecipients: CommunicationRecipient[],
  selectedRecipientIds: string[],
) {
  if (
    audienceType !== "selected_guardians" &&
    audienceType !== "selected_members"
  ) {
    return eligibleRecipients;
  }

  const selectedIdSet = new Set(selectedRecipientIds);

  return eligibleRecipients.filter((recipient) =>
    selectedIdSet.has(recipient.sourceId),
  );
}

export async function createEmailDraft(formData: FormData) {
  requireEmailCommunicationModuleEnabled();

  const currentUser = await requirePermission("communication.email.send");

  const rawAudienceType = getText(formData, "audienceType");
  const rawLanguage = getText(formData, "language");
  const subject = getText(formData, "subject");
  const bodyText = getText(formData, "bodyText");
  const classId = getText(formData, "classId") || undefined;

  const fallbackAudienceType: CommunicationAudienceType = isAudienceType(
    rawAudienceType,
  )
    ? rawAudienceType
    : "all_guardians";

  if (
    !isAudienceType(rawAudienceType) ||
    !isMessageLanguage(rawLanguage) ||
    subject.length < 1 ||
    subject.length > 200 ||
    bodyText.length < 1 ||
    bodyText.length > 20000
  ) {
    redirectToDraftForm({
      audienceType: fallbackAudienceType,
      classId,
      error: "invalid-input",
    });
  }

  const audienceType = rawAudienceType;
  const language = rawLanguage;
  const directory = await loadCommunicationRecipientDirectory();

  if (directory.hasError) {
    redirectToDraftForm({
      audienceType,
      classId,
      error: "recipient-data-unavailable",
    });
  }

  const validClassId = directory.classes.some(
    (classRoom) => classRoom.id === classId,
  )
    ? classId
    : undefined;

  if (audienceType === "class_guardians" && !validClassId) {
    redirectToDraftForm({
      audienceType,
      error: "class-required",
    });
  }

  const eligibleRecipients = filterRecipientsForAudience({
    audienceType,
    classId: validClassId,
    guardianRecipients: directory.guardianRecipients,
    memberRecipients: directory.memberRecipients,
  });

  const selectedRecipientIds = getSelectedRecipientIds(formData);
  const recipients = selectChosenRecipients(
    audienceType,
    eligibleRecipients,
    selectedRecipientIds,
  );

  if (recipients.length === 0) {
    redirectToDraftForm({
      audienceType,
      classId: validClassId,
      error: "recipient-required",
    });
  }

  const selectedAudience =
    audienceType === "selected_guardians" ||
    audienceType === "selected_members";

  const audienceConfig = selectedAudience
    ? {
        selected_recipient_ids: recipients.map(
          (recipient) => recipient.sourceId,
        ),
      }
    : {};

  const { data: campaignData, error: campaignError } = await supabaseAdmin
    .from("email_campaigns")
    .insert({
      audience_type: audienceType,
      target_class_id:
        audienceType === "class_guardians" ? validClassId : null,
      audience_config: audienceConfig,
      language,
      subject,
      body_text: bodyText,
      body_html: null,
      status: "draft",
      recipient_count: recipients.length,
      sent_count: 0,
      failed_count: 0,
      skipped_count: 0,
      created_by_user_id: currentUser.id,
      last_updated_by_user_id: currentUser.id,
    })
    .select("id")
    .single();

  if (campaignError || !campaignData) {
    console.error("[E-posta taslağı kaydedilemedi]", {
      message: campaignError?.message,
      code: campaignError?.code,
      details: campaignError?.details,
      hint: campaignError?.hint,
    });

    redirectToDraftForm({
      audienceType,
      classId: validClassId,
      error: "campaign-save-failed",
    });
  }

  const campaignId = campaignData.id as string;

  const recipientRows = recipients.map((recipient) => ({
    campaign_id: campaignId,
    recipient_type: recipient.sourceType,
    guardian_id:
      recipient.sourceType === "guardian" ? recipient.sourceId : null,
    association_member_id:
      recipient.sourceType === "association_member"
        ? recipient.sourceId
        : null,
    recipient_name: recipient.name.trim() || recipient.email,
    email_address: recipient.email,
    language,
    source_label:
      recipient.sourceLabels.length > 0
        ? recipient.sourceLabels.join(" | ")
        : null,
    delivery_status: "pending",
  }));

  const { error: recipientsError } = await supabaseAdmin
    .from("email_campaign_recipients")
    .insert(recipientRows);

  if (recipientsError) {
    console.error("[E-posta taslağı alıcıları kaydedilemedi]", {
      campaignId,
      message: recipientsError.message,
      code: recipientsError.code,
      details: recipientsError.details,
      hint: recipientsError.hint,
    });

    const { error: cleanupError } = await supabaseAdmin
      .from("email_campaigns")
      .delete()
      .eq("id", campaignId);

    if (cleanupError) {
      console.error("[Eksik e-posta taslağı temizlenemedi]", {
        campaignId,
        message: cleanupError.message,
        code: cleanupError.code,
      });
    }

    redirectToDraftForm({
      audienceType,
      classId: validClassId,
      error: "recipient-save-failed",
    });
  }

  await createAuditLog({
    actorUserId: currentUser.id,
    action: "email_campaign_draft_created",
    entityType: "email_campaign",
    entityId: campaignId,
    summary: `${recipients.length} alıcılı e-posta taslağı oluşturuldu.`,
    metadata: {
      audienceType,
      recipientCount: recipients.length,
      language,
      targetClassId:
        audienceType === "class_guardians" ? validClassId ?? null : null,
    },
  });

  revalidatePath("/iletisim");
  revalidatePath("/islem-gecmisi");

  redirect("/iletisim?success=draft-created");
}