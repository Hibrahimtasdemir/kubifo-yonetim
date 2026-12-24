"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import { useLocale } from "next-intl";

type ToastType = "success" | "error" | "warning" | "info";

type ToastNotificationProps = {
  type: ToastType;
  title: string;
  description?: ReactNode;
  autoCloseMs?: number;
};

const toastStyles: Record<
  ToastType,
  {
    wrapper: string;
    icon: string;
    title: string;
  }
> = {
  success: {
    wrapper: "border-emerald-200 bg-emerald-50 text-emerald-900",
    icon: "bg-emerald-600 text-white",
    title: "text-emerald-950",
  },
  error: {
    wrapper: "border-red-200 bg-red-50 text-red-900",
    icon: "bg-red-600 text-white",
    title: "text-red-950",
  },
  warning: {
    wrapper: "border-amber-200 bg-amber-50 text-amber-900",
    icon: "bg-amber-500 text-white",
    title: "text-amber-950",
  },
  info: {
    wrapper: "border-sky-200 bg-sky-50 text-sky-900",
    icon: "bg-sky-600 text-white",
    title: "text-sky-950",
  },
};

function iconLabel(type: ToastType) {
  if (type === "success") return "✓";
  if (type === "error") return "!";
  if (type === "warning") return "!";
  return "i";
}

const RESULT_PARAMS = ["success", "error"] as const;

/**
 * Sonuç kodunu adresten siler. Böylece sayfa yenilenince mesaj tekrar çıkmaz,
 * aynı işlem yeniden yapılınca ise tekrar çıkar.
 */
function clearResultParams() {
  const url = new URL(window.location.href);

  if (!RESULT_PARAMS.some((name) => url.searchParams.has(name))) {
    return;
  }

  RESULT_PARAMS.forEach((name) => url.searchParams.delete(name));
  window.history.replaceState(
    null,
    "",
    `${url.pathname}${url.search}${url.hash}`
  );
}

export default function ToastNotification({
  type,
  title,
  description,
  autoCloseMs,
}: ToastNotificationProps) {
  const locale = useLocale();
  const searchParams = useSearchParams();
  const resultKey = RESULT_PARAMS.map(
    (name) => searchParams.get(name) ?? ""
  ).join("|");

  const [isVisible, setIsVisible] = useState(true);
  const [isPaused, setIsPaused] = useState(false);
  const [shownResultKey, setShownResultKey] = useState(resultKey);

  if (resultKey !== shownResultKey) {
    setShownResultKey(resultKey);

    if (resultKey !== "|") {
      setIsVisible(true);
      setIsPaused(false);
    }
  }

  // Hata ve uyarılar okunabilsin diye daha uzun kalır.
  const closeAfterMs =
    autoCloseMs ?? (type === "error" || type === "warning" ? 10000 : 4500);

  useEffect(() => {
    if (!isVisible || isPaused || closeAfterMs <= 0) {
      return;
    }

    const timeoutId = window.setTimeout(() => {
      setIsVisible(false);
      clearResultParams();
    }, closeAfterMs);

    return () => window.clearTimeout(timeoutId);
  }, [closeAfterMs, isPaused, isVisible, resultKey]);

  function close() {
    setIsVisible(false);
    clearResultParams();
  }

  if (!isVisible) {
    return null;
  }

  const styles = toastStyles[type];

  return (
    <div
      role={type === "error" ? "alert" : "status"}
      aria-live={type === "error" ? "assertive" : "polite"}
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onFocus={() => setIsPaused(true)}
      onBlur={() => setIsPaused(false)}
      className={`no-print fixed left-4 right-4 top-24 z-[100] rounded-2xl border p-4 shadow-xl shadow-slate-900/10 backdrop-blur sm:left-auto sm:w-[420px] ${styles.wrapper}`}
    >
      <div className="flex items-start gap-3">
        <span
          className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl text-sm font-black ${styles.icon}`}
          aria-hidden="true"
        >
          {iconLabel(type)}
        </span>

        <div className="min-w-0 flex-1">
          <p className={`break-words font-black ${styles.title}`}>{title}</p>

          {description && (
            <div className="mt-1 break-words text-sm leading-6 opacity-90">
              {description}
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={close}
          className="grid h-8 w-8 shrink-0 place-items-center rounded-xl text-lg font-black opacity-50 transition hover:bg-white/60 hover:opacity-100"
          aria-label={
            locale === "de" ? "Meldung schließen" : "Bildirimi kapat"
          }
        >
          ×
        </button>
      </div>
    </div>
  );
}