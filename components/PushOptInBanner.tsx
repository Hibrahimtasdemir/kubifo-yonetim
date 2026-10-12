"use client";

import {
  useEffect,
  useState,
  useTransition,
} from "react";
import Link from "next/link";
import { useLocale } from "next-intl";
import { savePushSubscription } from "@/app/bildirimler/ayarlar/actions";
import { getPublicVapidKey } from "@/lib/env/public";

const DISMISS_KEY =
  "kubifo:push-optin-dismissed-until";

const DISMISS_DAYS = 7;

type BannerState =
  | "checking"
  | "hidden"
  | "visible";

function urlBase64ToUint8Array(
  base64String: string,
) {
  const padding =
    "=".repeat(
      (4 - (base64String.length % 4)) %
        4,
    );

  const base64 = (
    base64String + padding
  )
    .replace(/-/g, "+")
    .replace(/_/g, "/");

  const rawData = window.atob(base64);

  return Uint8Array.from(
    [...rawData].map((char) =>
      char.charCodeAt(0),
    ),
  );
}

function isDismissed() {
  const raw =
    window.localStorage.getItem(
      DISMISS_KEY,
    );

  if (!raw) {
    return false;
  }

  const until = Number(raw);

  if (
    !Number.isFinite(until) ||
    until <= Date.now()
  ) {
    window.localStorage.removeItem(
      DISMISS_KEY,
    );
    return false;
  }

  return true;
}

async function getRegistration() {
  await navigator.serviceWorker.register(
    "/sw.js",
    {
      scope: "/",
    },
  );

  return navigator.serviceWorker.ready;
}

export default function PushOptInBanner() {
  const locale = useLocale();
  const [state, setState] =
    useState<BannerState>("checking");
  const [message, setMessage] =
    useState<string | null>(null);
  const [isPending, startTransition] =
    useTransition();

  const isGerman = locale === "de";

  useEffect(() => {
    let cancelled = false;

    async function check() {
      if (
        !("serviceWorker" in navigator) ||
        !("PushManager" in window) ||
        !("Notification" in window)
      ) {
        if (!cancelled) {
          setState("hidden");
        }
        return;
      }

      if (
        Notification.permission ===
        "denied" ||
        isDismissed()
      ) {
        if (!cancelled) {
          setState("hidden");
        }
        return;
      }

      try {
        const registration =
          await getRegistration();

        const subscription =
          await registration.pushManager.getSubscription();

        if (!cancelled) {
          setState(
            subscription
              ? "hidden"
              : "visible",
          );
        }
      } catch {
        if (!cancelled) {
          setState("hidden");
        }
      }
    }

    void check();

    return () => {
      cancelled = true;
    };
  }, []);

  function dismiss() {
    const until =
      Date.now() +
      DISMISS_DAYS *
        24 *
        60 *
        60 *
        1000;

    window.localStorage.setItem(
      DISMISS_KEY,
      String(until),
    );

    setState("hidden");
  }

  async function enablePush() {
    setMessage(null);

    const publicKey =
      getPublicVapidKey();

    if (!publicKey) {
      setMessage(
        isGerman
          ? "Push-Konfiguration fehlt."
          : "Push yapılandırması eksik.",
      );
      return;
    }

    const permission =
      await Notification.requestPermission();

    if (permission !== "granted") {
      if (permission === "denied") {
        setState("hidden");
      }

      return;
    }

    try {
      const registration =
        await getRegistration();

      let subscription =
        await registration.pushManager.getSubscription();

      if (!subscription) {
        subscription =
          await registration.pushManager.subscribe(
            {
              userVisibleOnly: true,
              applicationServerKey:
                urlBase64ToUint8Array(
                  publicKey,
                ),
            },
          );
      }

      const json =
        subscription.toJSON();

      if (
        !json.endpoint ||
        !json.keys?.p256dh ||
        !json.keys?.auth
      ) {
        throw new Error(
          "subscription-invalid",
        );
      }

      startTransition(async () => {
        const result =
          await savePushSubscription({
            endpoint: json.endpoint!,
            keys: {
              p256dh:
                json.keys!.p256dh!,
              auth: json.keys!.auth!,
            },
          });

        if (!result.ok) {
          setMessage(
            isGerman
              ? "Dieses Gerät konnte nicht registriert werden."
              : "Bu cihaz kaydedilemedi.",
          );
          return;
        }

        window.localStorage.removeItem(
          DISMISS_KEY,
        );

        setState("hidden");
      });
    } catch {
      setMessage(
        isGerman
          ? "Benachrichtigungen konnten nicht aktiviert werden."
          : "Bildirimler açılamadı.",
      );
    }
  }

  if (state !== "visible") {
    return null;
  }

  return (
    <div className="no-print border-b border-violet-200 bg-violet-50 px-4 py-3 sm:px-6">
      <div className="mx-auto flex max-w-[1400px] flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <div className="flex items-start gap-3">
            <span
              aria-hidden="true"
              className="mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-violet-600 text-white"
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="h-5 w-5"
              >
                <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" />
                <path d="M13.75 21a2 2 0 0 1-3.5 0" />
              </svg>
            </span>

            <div className="min-w-0">
              <p className="text-sm font-black text-violet-950">
                {isGerman
                  ? "KUBIFO-Benachrichtigungen aktivieren"
                  : "KUBIFO bildirimlerini aç"}
              </p>

              <p className="mt-0.5 text-sm font-semibold leading-5 text-violet-800">
                {isGerman
                  ? "Erhalte wichtige Mitteilungen direkt auf diesem Gerät."
                  : "Önemli duyuruları ve güncellemeleri doğrudan bu cihazda al."}
              </p>

              {message && (
                <p className="mt-1 text-xs font-bold text-red-700">
                  {message}
                </p>
              )}
            </div>
          </div>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2 pl-12 sm:pl-0">
          <button
            type="button"
            disabled={isPending}
            onClick={enablePush}
            className="inline-flex min-h-10 items-center justify-center rounded-xl bg-violet-600 px-4 py-2 text-sm font-black text-white transition hover:bg-violet-700 disabled:opacity-60"
          >
            {isGerman
              ? "Benachrichtigungen aktivieren"
              : "Bildirimleri Aç"}
          </button>

          <button
            type="button"
            disabled={isPending}
            onClick={dismiss}
            className="inline-flex min-h-10 items-center justify-center rounded-xl border border-violet-200 bg-white px-4 py-2 text-sm font-black text-violet-700 transition hover:bg-violet-100 disabled:opacity-60"
          >
            {isGerman
              ? "Später"
              : "Daha sonra"}
          </button>

          <Link
            href="/bildirimler/ayarlar"
            className="inline-flex min-h-10 items-center justify-center px-2 py-2 text-xs font-black text-violet-700 underline decoration-violet-300 underline-offset-4"
          >
            {isGerman
              ? "Einstellungen"
              : "Ayarlar"}
          </Link>
        </div>
      </div>
    </div>
  );
}