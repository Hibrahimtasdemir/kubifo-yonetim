import "server-only";

import type { EmailDeliveryConfig } from "@/lib/communication/email/config";
import type {
  EmailDeliveryResult,
  EmailMessage,
} from "@/lib/communication/email/types";

type ResendSuccessResponse = {
  id?: unknown;
};

type ResendErrorResponse = {
  name?: unknown;
};

const RESEND_EMAIL_API_URL = "https://api.resend.com/emails";
const REQUEST_TIMEOUT_MS = 15_000;

function isRetryableStatus(status: number) {
  return status === 408 || status === 429 || status >= 500;
}

export async function sendWithResend({
  config,
  message,
}: {
  config: EmailDeliveryConfig;
  message: EmailMessage;
}): Promise<EmailDeliveryResult> {
  if (!config.apiKey) {
    return {
      ok: false,
      provider: "resend",
      code: "configuration_error",
      retryable: false,
    };
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(RESEND_EMAIL_API_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${config.apiKey}`,
        "Content-Type": "application/json",
        "Idempotency-Key": message.idempotencyKey,
      },
      body: JSON.stringify({
        from: `${config.fromName} <${config.fromEmail}>`,
        to: [message.to],
        reply_to: config.replyTo,
        subject: message.subject,
        text: message.text,
        html: message.html,
        tags: message.tags,
      }),
      cache: "no-store",
      signal: controller.signal,
    });

    const responseBody = (await response.json().catch(() => null)) as
      | ResendSuccessResponse
      | ResendErrorResponse
      | null;

    if (!response.ok) {
      console.error("[Resend e-posta isteği reddedildi]", {
        status: response.status,
        providerErrorName:
          responseBody && "name" in responseBody
            ? String(responseBody.name ?? "")
            : "",
      });

      return {
        ok: false,
        provider: "resend",
        code: "provider_rejected",
        retryable: isRetryableStatus(response.status),
        providerStatus: response.status,
      };
    }

    const providerMessageId =
      responseBody && "id" in responseBody && typeof responseBody.id === "string"
        ? responseBody.id
        : "";

    if (!providerMessageId) {
      return {
        ok: false,
        provider: "resend",
        code: "provider_unavailable",
        retryable: true,
        providerStatus: response.status,
      };
    }

    return {
      ok: true,
      provider: "resend",
      providerMessageId,
    };
  } catch (error) {
    console.error("[Resend e-posta isteği tamamlanamadı]", {
      errorName: error instanceof Error ? error.name : "UnknownError",
    });

    return {
      ok: false,
      provider: "resend",
      code: "provider_unavailable",
      retryable: true,
    };
  } finally {
    clearTimeout(timeoutId);
  }
}
