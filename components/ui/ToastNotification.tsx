"use client";

import { useEffect, useState, type ReactNode } from "react";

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

export default function ToastNotification({
  type,
  title,
  description,
  autoCloseMs = 4500,
}: ToastNotificationProps) {
  const [isVisible, setIsVisible] = useState(true);

  useEffect(() => {
    if (autoCloseMs <= 0) {
      return;
    }

    const timeoutId = window.setTimeout(() => {
      setIsVisible(false);
    }, autoCloseMs);

    return () => window.clearTimeout(timeoutId);
  }, [autoCloseMs]);

  if (!isVisible) {
    return null;
  }

  const styles = toastStyles[type];

  return (
    <div
      role={type === "error" ? "alert" : "status"}
      aria-live={type === "error" ? "assertive" : "polite"}
      className={`fixed left-4 right-4 top-24 z-[100] rounded-2xl border p-4 shadow-xl shadow-slate-900/10 backdrop-blur sm:left-auto sm:w-[420px] ${styles.wrapper}`}
    >
      <div className="flex items-start gap-3">
        <span
          className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl text-sm font-black ${styles.icon}`}
          aria-hidden="true"
        >
          {iconLabel(type)}
        </span>

        <div className="min-w-0 flex-1">
          <p className={`font-black ${styles.title}`}>{title}</p>

          {description && (
            <div className="mt-1 text-sm leading-6 opacity-90">
              {description}
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={() => setIsVisible(false)}
          className="grid h-8 w-8 shrink-0 place-items-center rounded-xl text-lg font-black opacity-50 transition hover:bg-white/60 hover:opacity-100"
          aria-label="Bildirimi kapat"
        >
          ×
        </button>
      </div>
    </div>
  );
}