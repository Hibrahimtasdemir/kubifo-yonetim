import "server-only";

import {
  timingSafeEqual,
} from "node:crypto";

import {
  createBankDigest,
} from "@/lib/security/bank-import";

const TICKET_TTL_MS = 15 * 60 * 1000;

type PreviewTicketContext = {
  userId: string;
  fileSha256: string;
  encoding: string;
};

function signTicket(
  context: PreviewTicketContext,
  expiresAt: number
): string {
  return createBankDigest(
    "preview_ticket",
    [
      context.userId,
      context.fileSha256,
      context.encoding,
      String(expiresAt),
    ]
  );
}

export function createBankPreviewTicket(
  context: PreviewTicketContext
): string {
  const expiresAt = Date.now() + TICKET_TTL_MS;

  const signature = signTicket(
    context,
    expiresAt
  );

  return `${expiresAt}.${signature}`;
}

export function verifyBankPreviewTicket(
  ticket: string,
  context: PreviewTicketContext
): boolean {
  const match =
    /^(\d{13})\.([a-f0-9]{64})$/.exec(
      ticket
    );

  if (!match) {
    return false;
  }

  const expiresAt = Number(match[1]);
  const now = Date.now();

  if (
    !Number.isSafeInteger(expiresAt) ||
    expiresAt <= now ||
    expiresAt > now + TICKET_TTL_MS + 60_000
  ) {
    return false;
  }

  const expected = signTicket(
    context,
    expiresAt
  );

  return timingSafeEqual(
    Buffer.from(match[2], "hex"),
    Buffer.from(expected, "hex")
  );
}