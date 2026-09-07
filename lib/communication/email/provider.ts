import "server-only";

import {
  getEmailDeliveryConfig,
  guardEmailDeliveryRecipient,
} from "@/lib/communication/email/config";
import type {
  EmailDeliveryFailure,
  EmailDeliveryResult,
  EmailMessage,
} from "@/lib/communication/email/types";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const TAG_VALUE_PATTERN = /^[A-Za-z0-9_-]{1,256}$/;

function invalidMessageResult(): EmailDeliveryFailure {
  return {
    ok: false,
    provider: "resend",
    code: "invalid_message",
    retryable: false,
  };
}

function isValidMessage(message: EmailMessage) {
  if (!EMAIL_PATTERN.test(message.to.trim().toLowerCase())) {
    return false;
  }

  if (message.subject.trim().length < 1 || message.subject.length > 200) {
    return false;
  }

  if (message.text.trim().length < 1 || message.text.length > 30_000) {
    return false;
  }

  if (message.html.trim().length < 1 || message.html.length > 100_000) {
    return false;
  }

  if (
    message.idempotencyKey.length < 1 ||
    message.idempotencyKey.length > 256
  ) {
    return false;
  }

  return (message.tags ?? []).every(
    (tag) =>
      TAG_VALUE_PATTERN.test(tag.name) && TAG_VALUE_PATTERN.test(tag.value),
  );
}

export async function sendEmail(
  message: EmailMessage,
): Promise<EmailDeliveryResult> {
  if (!isValidMessage(message)) {
    return invalidMessageResult();
  }

  const normalizedMessage: EmailMessage = {
    ...message,
    to: message.to.trim().toLowerCase(),
    subject: message.subject.trim(),
  };

  const guardResult = guardEmailDeliveryRecipient(normalizedMessage.to);

  if (!guardResult.ok) {
    return {
      ok: false,
      provider: "resend",
      code: guardResult.code,
      retryable: false,
    };
  }

  try {
    const { sendWithResend } = await import(
      "@/lib/communication/email/providers/resend"
    );

    return sendWithResend({
      config: getEmailDeliveryConfig(),
      message: normalizedMessage,
    });
  } catch (error) {
    console.error("[E-posta sağlayıcısı yüklenemedi]", {
      errorName: error instanceof Error ? error.name : "UnknownError",
    });

    return {
      ok: false,
      provider: "resend",
      code: "unexpected_error",
      retryable: false,
    };
  }
}
