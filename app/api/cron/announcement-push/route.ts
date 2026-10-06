import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";

import { getAnnouncementPushCronSecret } from "@/lib/env/server";
import { deliverDueAnnouncementPushes } from "@/lib/push/events";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function isAuthorized(
  request: Request,
  expectedSecret: string,
) {
  const authorization =
    request.headers.get("authorization");

  if (
    !authorization ||
    !authorization.startsWith("Bearer ")
  ) {
    return false;
  }

  const providedSecret = authorization
    .slice("Bearer ".length)
    .trim();

  if (!providedSecret || !expectedSecret) {
    return false;
  }

  const providedBuffer = Buffer.from(
    providedSecret,
    "utf8",
  );

  const expectedBuffer = Buffer.from(
    expectedSecret,
    "utf8",
  );

  if (
    providedBuffer.length !==
    expectedBuffer.length
  ) {
    return false;
  }

  return timingSafeEqual(
    providedBuffer,
    expectedBuffer,
  );
}

export async function POST(
  request: Request,
) {
  const cronSecret =
    getAnnouncementPushCronSecret();

  if (!cronSecret) {
    console.error(
      "[Duyuru cron] ANNOUNCEMENT_PUSH_CRON_SECRET tanımlı değil.",
    );

    return NextResponse.json(
      {
        ok: false,
        error: "cron-not-configured",
      },
      {
        status: 503,
      },
    );
  }

  if (!isAuthorized(request, cronSecret)) {
    return NextResponse.json(
      {
        ok: false,
        error: "unauthorized",
      },
      {
        status: 401,
      },
    );
  }

  try {
    const result =
      await deliverDueAnnouncementPushes();

    return NextResponse.json({
      ok: true,
      processedCount:
        result.processedCount,
    });
  } catch (error) {
    console.error(
      "[Duyuru cron] Bekleyen push bildirimleri işlenemedi.",
      {
        error:
          error instanceof Error
            ? error.message
            : String(error),
      },
    );

    return NextResponse.json(
      {
        ok: false,
        error: "dispatch-failed",
      },
      {
        status: 500,
      },
    );
  }
}