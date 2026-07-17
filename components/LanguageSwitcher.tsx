"use client";

import { useTransition } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { setAppLocale } from "@/app/actions/locale";
import {
  type AppLocale,
  locales,
} from "@/i18n/config";

type FlagIconProps = {
  locale: AppLocale;
};

function FlagIcon({ locale }: FlagIconProps) {
  if (locale === "tr") {
    return (
      <svg
        viewBox="0 0 24 16"
        aria-hidden="true"
        className="h-4 w-6 shrink-0 overflow-hidden rounded-sm shadow-sm ring-1 ring-black/10"
      >
        <rect width="24" height="16" fill="#E30A17" />
        <circle cx="9" cy="8" r="4.4" fill="#FFFFFF" />
        <circle cx="10.3" cy="8" r="3.5" fill="#E30A17" />
        <polygon
          fill="#FFFFFF"
          points="14.1,8 17.7,6.8 15.5,9.9 15.5,6.1 17.7,9.2"
        />
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 24 16"
      aria-hidden="true"
      className="h-4 w-6 shrink-0 overflow-hidden rounded-sm shadow-sm ring-1 ring-black/10"
    >
      <rect width="24" height="5.34" y="0" fill="#000000" />
      <rect width="24" height="5.33" y="5.34" fill="#DD0000" />
      <rect width="24" height="5.33" y="10.67" fill="#FFCE00" />
    </svg>
  );
}

const localeOptions: Record<
  AppLocale,
  {
    code: string;
    translationKey: "turkish" | "german";
  }
> = {
  tr: {
    code: "TR",
    translationKey: "turkish",
  },
  de: {
    code: "DE",
    translationKey: "german",
  },
};

export default function LanguageSwitcher() {
  const locale = useLocale();
  const t = useTranslations("LanguageSwitcher");
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  function changeLocale(nextLocale: AppLocale) {
    if (nextLocale === locale || isPending) {
      return;
    }

    startTransition(async () => {
      await setAppLocale(nextLocale);
      router.refresh();
    });
  }

  return (
    <div
      className="inline-flex h-11 items-center rounded-2xl border border-slate-200 bg-white p-1 shadow-sm"
      aria-label={t("label")}
      title={isPending ? t("changing") : t("label")}
    >
      {locales.map((availableLocale) => {
        const active = availableLocale === locale;
        const option = localeOptions[availableLocale];

        return (
          <button
            key={availableLocale}
            type="button"
            onClick={() => changeLocale(availableLocale)}
            disabled={isPending}
            aria-pressed={active}
            aria-label={t(option.translationKey)}
            title={t(option.translationKey)}
            className={`inline-flex h-8 min-w-[4.5rem] items-center justify-center gap-2 rounded-xl px-2 text-xs font-black tracking-wide transition ${
              active
                ? "bg-[#264253] text-white shadow-sm"
                : "text-slate-500 hover:bg-slate-100 hover:text-[#264253]"
            } disabled:cursor-wait disabled:opacity-60`}
          >
            <FlagIcon locale={availableLocale} />
            <span>{option.code}</span>
          </button>
        );
      })}
    </div>
  );
}