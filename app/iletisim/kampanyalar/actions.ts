"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createAuditLog } from "@/lib/audit";
import { requirePermission } from "@/lib/auth";
import {
  getEmailDeliveryReadiness,
  type EmailDeliveryReadiness,
} from "@/lib/communication/email/config";
import { sendEmail } from "@/lib/communication/email/provider";
import { renderCampaignEmail } from "@/lib/communication/email/template";
import type { EmailDeliveryResult } from "@/lib/communication/email/types";
import { requireEmailCommunicationModuleEnabled } from "@/lib/communication/feature";
import { supabaseAdmin } from "@/lib/supabase/admin";

type CampaignRow = {
  id: string;
  subject: string;
  body_text: string;
  status:
    | "draft"
    | "prepared"
    | "sending"
    | "sent"
    | "partially_failed"
    | "failed"
    | "cancelled";
};

type RecipientRow = {
  id: string;
  email_address: string;
  delivery_status: "pending" | "sent" | "failed" | "skipped";
};

const CAMPAIGN_ID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const SENDABLE_CAMPAIGN_STATUSES = [
  "draft",
  "prepared",
  "partially_failed",
  "failed",
] as const;
const RECIPIENT_CONCURRENCY = 2;

function getText(formData: FormData, name: string) {
  const value = formData.get(name);

  return typeof value === "string" ? value.trim() : "";
}

function redirectToCampaigns(result: string): never {
  redirect(`/iletisim/kampanyalar?delivery=${encodeURIComponent(result)}`);
}

function readinessResult(readiness: EmailDeliveryReadiness) {
  if (readiness.ok) {
    return "ready";
  }

  if (readiness.code === "production_domain_not_verified") {
    return "domain-not-verified";
  }

  if (readiness.code === "configuration_error") {
    return "configuration-error";
  }

  return "delivery-disabled";
}

function isSkippedResult(result: EmailDeliveryResult) {
  return !result.ok && result.code === "test_recipient_not_allowed";
}

async function saveRecipientResult({
  campaignId,
  recipientId,
  result,
}: {
  campaignId: string;
  recipientId: string;
  result: EmailDeliveryResult;
}) {
  const now = new Date().toISOString();
  const values = result.ok
    ? {
        delivery_status: "sent",
        provider_message_id: result.providerMessageId,
        failure_code: null,
        failure_message: null,
        sent_at: now,
      }
    : {
        delivery_status: isSkippedResult(result) ? "skipped" : "failed",
        provider_message_id: null,
        failure_code: result.code,
        failure_message: null,
        sent_at: null,
      };

  const { error } = await supabaseAdmin
    .from("email_campaign_recipients")
    .update(values)
    .eq("id", recipientId)
    .eq("campaign_id", campaignId);

  if (error) {
    console.error("[E-posta alıcı sonucu kaydedilemedi]", {
      campaignId,
      recipientId,
      code: error.code,
      message: error.message,
    });
  }
}

async function deliverRecipient({
  campaign,
  recipient,
}: {
  campaign: CampaignRow;
  recipient: RecipientRow;
}) {
  const rendered = renderCampaignEmail({
    subject: campaign.subject,
    bodyText: campaign.body_text,
  });
  const result = await sendEmail({
    to: recipient.email_address,
    subject: campaign.subject,
    text: rendered.text,
    html: rendered.html,
    idempotencyKey: `kubifo-${campaign.id}-${recipient.id}`,
    tags: [
      { name: "source", value: "kubifo" },
      { name: "campaign", value: campaign.id.replaceAll("-", "") },
    ],
  });

  await saveRecipientResult({
    campaignId: campaign.id,
    recipientId: recipient.id,
    result,
  });
}

async function deliverInControlledBatches({
  campaign,
  recipients,
}: {
  campaign: CampaignRow;
  recipients: RecipientRow[];
}) {
  for (let index = 0; index < recipients.length; index += RECIPIENT_CONCURRENCY) {
    const batch = recipients.slice(index, index + RECIPIENT_CONCURRENCY);

    await Promise.all(
      batch.map((recipient) => deliverRecipient({ campaign, recipient })),
    );

    if (index + RECIPIENT_CONCURRENCY < recipients.length) {
      await new Promise((resolve) => setTimeout(resolve, 1_000));
    }
  }
}

async function getDeliveryCounts(campaignId: string) {
  const { data, error } = await supabaseAdmin
    .from("email_campaign_recipients")
    .select("delivery_status")
    .eq("campaign_id", campaignId);

  if (error) {
    throw new Error(`recipient-counts:${error.code}`);
  }

  return (data ?? []).reduce(
    (counts, row) => {
      const status = row.delivery_status as RecipientRow["delivery_status"];
      counts[status] += 1;
      return counts;
    },
    { pending: 0, sent: 0, failed: 0, skipped: 0 },
  );
}

export async function sendEmailCampaign(formData: FormData) {
  requireEmailCommunicationModuleEnabled();
  const currentUser = await requirePermission("communication.email.send");
  const campaignId = getText(formData, "campaignId");

  if (!CAMPAIGN_ID_PATTERN.test(campaignId)) {
    redirectToCampaigns("invalid-campaign");
  }

  const readiness = getEmailDeliveryReadiness();

  if (!readiness.ok) {
    redirectToCampaigns(readinessResult(readiness));
  }

  const { data: campaignData, error: campaignError } = await supabaseAdmin
    .from("email_campaigns")
    .select("id, subject, body_text, status")
    .eq("id", campaignId)
    .maybeSingle();

  if (campaignError || !campaignData) {
    console.error("[Gönderilecek e-posta kampanyası alınamadı]", {
      campaignId,
      code: campaignError?.code,
      message: campaignError?.message,
    });
    redirectToCampaigns("campaign-not-found");
  }

  const campaign = campaignData as CampaignRow;

  if (
    !SENDABLE_CAMPAIGN_STATUSES.includes(
      campaign.status as (typeof SENDABLE_CAMPAIGN_STATUSES)[number],
    )
  ) {
    redirectToCampaigns("already-processed");
  }

  const { data: recipientData, error: recipientError } = await supabaseAdmin
    .from("email_campaign_recipients")
    .select("id, email_address, delivery_status")
    .eq("campaign_id", campaignId)
    .in("delivery_status", ["pending", "failed", "skipped"])
    .order("created_at", { ascending: true });

  if (recipientError) {
    console.error("[Gönderilecek e-posta alıcıları alınamadı]", {
      campaignId,
      code: recipientError.code,
      message: recipientError.message,
    });
    redirectToCampaigns("recipient-load-failed");
  }

  const recipients = (recipientData ?? []) as RecipientRow[];

  if (recipients.length === 0) {
    redirectToCampaigns("no-pending-recipients");
  }

  if (recipients.length > readiness.maxRecipientsPerCampaign) {
    redirectToCampaigns("recipient-limit-exceeded");
  }

  const { data: lockData, error: lockError } = await supabaseAdmin
    .from("email_campaigns")
    .update({
      status: "sending",
      provider_name: "resend",
      last_updated_by_user_id: currentUser.id,
    })
    .eq("id", campaignId)
    .in("status", [...SENDABLE_CAMPAIGN_STATUSES])
    .select("id")
    .maybeSingle();

  if (lockError || !lockData) {
    if (lockError) {
      console.error("[E-posta kampanyası gönderim için kilitlenemedi]", {
        campaignId,
        code: lockError.code,
        message: lockError.message,
      });
    }

    redirectToCampaigns("already-processing");
  }

  let deliveryResult = "delivery-failed";

  try {
    await deliverInControlledBatches({ campaign, recipients });

    const counts = await getDeliveryCounts(campaignId);
    const hasUnsent =
      counts.pending > 0 || counts.failed > 0 || counts.skipped > 0;
    const finalStatus =
      counts.sent > 0
        ? hasUnsent
          ? "partially_failed"
          : "sent"
        : "failed";

    const { error: finalizeError } = await supabaseAdmin
      .from("email_campaigns")
      .update({
        status: finalStatus,
        recipient_count:
          counts.pending + counts.sent + counts.failed + counts.skipped,
        sent_count: counts.sent,
        failed_count: counts.failed,
        skipped_count: counts.skipped,
        sent_at: new Date().toISOString(),
        sent_by_user_id: currentUser.id,
        last_updated_by_user_id: currentUser.id,
      })
      .eq("id", campaignId)
      .eq("status", "sending");

    if (finalizeError) {
      throw new Error(`campaign-finalize:${finalizeError.code}`);
    }

    const auditAction =
      finalStatus === "sent"
        ? "email_campaign_sent"
        : counts.sent > 0
          ? "email_campaign_partially_sent"
          : "email_campaign_send_failed";

    await createAuditLog({
      actorUserId: currentUser.id,
      action: auditAction,
      entityType: "email_campaign",
      entityId: campaignId,
      summary: "E-posta kampanyası gönderim işlemi tamamlandı.",
      metadata: {
        provider: "resend",
        deliveryMode: readiness.mode,
        recipientCount:
          counts.pending + counts.sent + counts.failed + counts.skipped,
        sentCount: counts.sent,
        failedCount: counts.failed,
        skippedCount: counts.skipped,
      },
    });

    deliveryResult =
      finalStatus === "sent"
        ? "sent"
        : counts.sent > 0
          ? "partially-sent"
          : "delivery-failed";
  } catch (error) {
    console.error("[E-posta kampanyası gönderimi tamamlanamadı]", {
      campaignId,
      errorName: error instanceof Error ? error.name : "UnknownError",
    });

    await supabaseAdmin
      .from("email_campaigns")
      .update({
        status: "failed",
        last_updated_by_user_id: currentUser.id,
      })
      .eq("id", campaignId)
      .eq("status", "sending");
  }

  revalidatePath("/iletisim");
  revalidatePath("/iletisim/kampanyalar");
  revalidatePath("/islem-gecmisi");

  redirectToCampaigns(deliveryResult);
}
