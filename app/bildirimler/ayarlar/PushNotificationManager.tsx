"use client";

import {
  useEffect,
  useState,
  useTransition,
} from "react";
import { getPublicVapidKey } from "@/lib/env/public";
import {
  disablePushSubscription,
  savePushSubscription,
  sendTestPush,
} from "./actions";

type Status =
  | "checking"
  | "unsupported"
  | "denied"
  | "inactive"
  | "active";

type Props = {
  locale?: "tr" | "de";
};

const copy = {
  tr: {
    vapidMissing: "VAPID public key ayarlanmamış.",
    subscriptionFailed: "Browser abonelik bilgisi oluşturamadı.",
    deviceSaveFailed: "Cihaz kaydedilemedi.",
    enabled: "Bu cihaz KUBIFO bildirimlerine kaydedildi.",
    disabled: "Bu cihaz için push bildirimleri kapatıldı.",
    noDevice: "Aktif push cihazı bulunamadı.",
    testFailed: "Test bildirimi gönderilemedi. VAPID ayarlarını kontrol et.",
    testSent: (count: number) => `Test bildirimi ${count} cihaza gönderildi.`,
    checking: "Push desteği kontrol ediliyor…",
    unsupported: "Bu browser Web Push özelliğini desteklemiyor.",
    denied:
      "Bildirim izni browser ayarlarından engellenmiş. KUBIFO için bildirim iznini tekrar açman gerekiyor.",
    activeTitle: "Push bildirimleri açık",
    inactiveTitle: "Push bildirimleri kapalı",
    activeDescription: "KUBIFO bu cihaza sistem bildirimi gönderebilir.",
    inactiveDescription: "Bu cihaz henüz KUBIFO push bildirimlerine kayıtlı değil.",
    test: "Test Bildirimi Gönder",
    disable: "Bu Cihazda Kapat",
    enable: "Bildirimleri Aç",
  },
  de: {
    vapidMissing: "Der öffentliche VAPID-Schlüssel ist nicht konfiguriert.",
    subscriptionFailed: "Der Browser konnte kein Push-Abonnement erstellen.",
    deviceSaveFailed: "Das Gerät konnte nicht registriert werden.",
    enabled: "Dieses Gerät wurde für KUBIFO-Benachrichtigungen registriert.",
    disabled: "Push-Benachrichtigungen wurden für dieses Gerät deaktiviert.",
    noDevice: "Kein aktives Push-Gerät gefunden.",
    testFailed: "Testbenachrichtigung konnte nicht gesendet werden. Bitte VAPID-Konfiguration prüfen.",
    testSent: (count: number) => `Testbenachrichtigung wurde an ${count} Gerät(e) gesendet.`,
    checking: "Push-Unterstützung wird geprüft…",
    unsupported: "Dieser Browser unterstützt Web Push nicht.",
    denied:
      "Die Benachrichtigungsberechtigung wurde in den Browser-Einstellungen blockiert. Bitte für KUBIFO wieder freigeben.",
    activeTitle: "Push-Benachrichtigungen sind aktiv",
    inactiveTitle: "Push-Benachrichtigungen sind deaktiviert",
    activeDescription: "KUBIFO kann Systembenachrichtigungen an dieses Gerät senden.",
    inactiveDescription: "Dieses Gerät ist noch nicht für KUBIFO Push registriert.",
    test: "Testbenachrichtigung senden",
    disable: "Auf diesem Gerät deaktivieren",
    enable: "Benachrichtigungen aktivieren",
  },
} as const;

function DeviceIcon({
  active,
}: {
  active: boolean;
}) {
  return (
    <svg
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="6" y="2" width="12" height="20" rx="2" />
      <path d="M10 18h4" />
      {active ? (
        <path d="m9 11 2 2 4-5" />
      ) : (
        <path d="m9 9 6 6M15 9l-6 6" />
      )}
    </svg>
  );
}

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

async function getRegistration() {
  await navigator.serviceWorker.register(
    "/sw.js",
    {
      scope: "/",
    },
  );

  return navigator.serviceWorker.ready;
}

export default function PushNotificationManager({
  locale = "tr",
}: Props) {
  const t = copy[locale];
  const [status, setStatus] =
    useState<Status>("checking");
  const [message, setMessage] =
    useState<string | null>(null);
  const [isPending, startTransition] =
    useTransition();

  useEffect(() => {
    let cancelled = false;

    async function check() {
      if (
        !("serviceWorker" in navigator) ||
        !("PushManager" in window) ||
        !("Notification" in window)
      ) {
        if (!cancelled) {
          setStatus("unsupported");
        }
        return;
      }

      if (
        Notification.permission ===
        "denied"
      ) {
        if (!cancelled) {
          setStatus("denied");
        }
        return;
      }

      try {
        const registration =
          await getRegistration();

        const subscription =
          await registration.pushManager.getSubscription();

        if (!cancelled) {
          setStatus(
            subscription
              ? "active"
              : "inactive",
          );
        }
      } catch {
        if (!cancelled) {
          setStatus("inactive");
        }
      }
    }

    void check();

    return () => {
      cancelled = true;
    };
  }, []);

  async function enablePush() {
    setMessage(null);

    const publicKey =
      getPublicVapidKey();

    if (!publicKey) {
      setMessage(t.vapidMissing);
      return;
    }

    const permission =
      await Notification.requestPermission();

    if (permission !== "granted") {
      setStatus(
        permission === "denied"
          ? "denied"
          : "inactive",
      );
      return;
    }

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
      setMessage(t.subscriptionFailed);
      return;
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
        setMessage(t.deviceSaveFailed);
        return;
      }

      setStatus("active");
      setMessage(t.enabled);
    });
  }

  async function disablePush() {
    setMessage(null);

    const registration =
      await navigator.serviceWorker.ready;

    const subscription =
      await registration.pushManager.getSubscription();

    if (!subscription) {
      setStatus("inactive");
      return;
    }

    const endpoint =
      subscription.endpoint;

    await subscription.unsubscribe();

    startTransition(async () => {
      await disablePushSubscription(
        endpoint,
      );
      setStatus("inactive");
      setMessage(t.disabled);
    });
  }

  function testPush() {
    setMessage(null);

    startTransition(async () => {
      const result =
        await sendTestPush();

      if (!result.ok) {
        setMessage(
          result.code ===
            "no-active-device"
            ? t.noDevice
            : t.testFailed,
        );
        return;
      }

      setMessage(t.testSent(result.sent));
    });
  }

  if (status === "checking") {
    return (
      <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm font-semibold text-slate-600">
        <span className="h-3 w-3 animate-pulse rounded-full bg-[#264253]" />
        {t.checking}
      </div>
    );
  }

  if (status === "unsupported") {
    return (
      <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm font-semibold leading-6 text-amber-900">
        {t.unsupported}
      </div>
    );
  }

  if (status === "denied") {
    return (
      <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm font-semibold leading-6 text-red-900">
        {t.denied}
      </div>
    );
  }

  const isActive = status === "active";

  return (
    <div>
      <div
        className={`rounded-2xl border p-4 sm:p-5 ${
          isActive
            ? "border-emerald-300 bg-gradient-to-br from-white to-emerald-50"
            : "border-slate-300 bg-gradient-to-br from-white to-slate-50"
        }`}
      >
        <div className="flex items-start gap-4">
          <span
            className={`grid h-12 w-12 shrink-0 place-items-center rounded-2xl border shadow-sm ${
              isActive
                ? "border-emerald-200 bg-white text-emerald-700"
                : "border-slate-200 bg-white text-slate-500"
            }`}
          >
            <DeviceIcon active={isActive} />
          </span>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <p className="font-black text-slate-950">
                {isActive
                  ? t.activeTitle
                  : t.inactiveTitle}
              </p>
              <span
                className={`rounded-full px-2.5 py-1 text-[11px] font-black ${
                  isActive
                    ? "bg-emerald-100 text-emerald-800"
                    : "bg-slate-200 text-slate-600"
                }`}
              >
                {isActive ? "ON" : "OFF"}
              </span>
            </div>

            <p className="mt-2 text-sm font-semibold leading-6 text-slate-600">
              {isActive
                ? t.activeDescription
                : t.inactiveDescription}
            </p>
          </div>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        {isActive ? (
          <>
            <button
              type="button"
              disabled={isPending}
              onClick={testPush}
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#264253] px-5 py-2 text-sm font-black text-white transition hover:bg-[#1b3140] disabled:opacity-60"
            >
              <svg
                width="17"
                height="17"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M5 12h14" />
                <path d="m13 6 6 6-6 6" />
              </svg>
              {t.test}
            </button>

            <button
              type="button"
              disabled={isPending}
              onClick={disablePush}
              className="inline-flex min-h-11 items-center justify-center rounded-xl border border-red-200 bg-red-50 px-5 py-2 text-sm font-black text-red-700 transition hover:bg-red-100 disabled:opacity-60"
            >
              {t.disable}
            </button>
          </>
        ) : (
          <button
            type="button"
            disabled={isPending}
            onClick={enablePush}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#264253] to-[#31596f] px-5 py-2 text-sm font-black text-white transition hover:from-[#1d3542] hover:to-[#264253] disabled:opacity-60"
          >
            <svg
              width="17"
              height="17"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M6 8a6 6 0 0 1 12 0c0 7 3 7 3 9H3c0-2 3-2 3-9" />
              <path d="M10 21h4" />
            </svg>
            {t.enable}
          </button>
        )}
      </div>

      {message && (
        <p className="mt-4 rounded-xl border border-sky-200 bg-sky-50 p-3 text-sm font-semibold text-sky-900">
          {message}
        </p>
      )}
    </div>
  );
}
