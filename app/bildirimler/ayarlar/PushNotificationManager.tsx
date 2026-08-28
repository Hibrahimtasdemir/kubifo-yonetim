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

export default function PushNotificationManager() {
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
      setMessage(
        "VAPID public key ayarlanmamış.",
      );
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
      setMessage(
        "Browser abonelik bilgisi oluşturamadı.",
      );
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
        setMessage(
          "Cihaz kaydedilemedi.",
        );
        return;
      }

      setStatus("active");
      setMessage(
        "Bu cihaz KUBIFO bildirimlerine kaydedildi.",
      );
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
      setMessage(
        "Bu cihaz için push bildirimleri kapatıldı.",
      );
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
            ? "Aktif push cihazı bulunamadı."
            : "Test bildirimi gönderilemedi. VAPID ayarlarını kontrol et.",
        );
        return;
      }

      setMessage(
        `Test bildirimi ${result.sent} cihaza gönderildi.`,
      );
    });
  }

  if (status === "checking") {
    return (
      <p className="text-sm font-semibold text-slate-500">
        Push desteği kontrol ediliyor…
      </p>
    );
  }

  if (status === "unsupported") {
    return (
      <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm font-semibold leading-6 text-amber-900">
        Bu browser Web Push özelliğini
        desteklemiyor.
      </div>
    );
  }

  if (status === "denied") {
    return (
      <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm font-semibold leading-6 text-red-900">
        Bildirim izni browser
        ayarlarından engellenmiş. KUBIFO
        için bildirim iznini tekrar açman
        gerekiyor.
      </div>
    );
  }

  return (
    <div>
      <div
        className={`rounded-2xl border p-4 ${
          status === "active"
            ? "border-emerald-200 bg-emerald-50"
            : "border-slate-200 bg-slate-50"
        }`}
      >
        <p className="font-black text-slate-900">
          {status === "active"
            ? "Push bildirimleri açık"
            : "Push bildirimleri kapalı"}
        </p>

        <p className="mt-2 text-sm font-semibold leading-6 text-slate-600">
          {status === "active"
            ? "KUBIFO bu cihaza sistem bildirimi gönderebilir."
            : "Bu cihaz henüz KUBIFO push bildirimlerine kayıtlı değil."}
        </p>
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        {status === "active" ? (
          <>
            <button
              type="button"
              disabled={isPending}
              onClick={testPush}
              className="inline-flex min-h-11 items-center justify-center rounded-xl bg-[#264253] px-5 py-2 text-sm font-black text-white transition hover:bg-[#1b3140] disabled:opacity-60"
            >
              Test Bildirimi Gönder
            </button>

            <button
              type="button"
              disabled={isPending}
              onClick={disablePush}
              className="inline-flex min-h-11 items-center justify-center rounded-xl border border-red-200 bg-red-50 px-5 py-2 text-sm font-black text-red-700 transition hover:bg-red-100 disabled:opacity-60"
            >
              Bu Cihazda Kapat
            </button>
          </>
        ) : (
          <button
            type="button"
            disabled={isPending}
            onClick={enablePush}
            className="inline-flex min-h-11 items-center justify-center rounded-xl bg-emerald-600 px-5 py-2 text-sm font-black text-white transition hover:bg-emerald-700 disabled:opacity-60"
          >
            Bildirimleri Aç
          </button>
        )}
      </div>

      {message && (
        <p className="mt-3 text-sm font-semibold text-slate-600">
          {message}
        </p>
      )}
    </div>
  );
}