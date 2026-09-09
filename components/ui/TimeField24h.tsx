"use client";

import { useLocale } from "next-intl";

type TimeField24hProps = {
  id: string;
  name: string;
  label: string;
  defaultValue?: string;
  required?: boolean;
  className?: string;
  labelClassName?: string;
  controlClassName?: string;
};

function getDefaultParts(value?: string) {
  const normalizedValue =
    value?.slice(0, 5) ?? "";

  if (
    !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(
      normalizedValue,
    )
  ) {
    return {
      hour: "",
      minute: "",
    };
  }

  const [hour, minute] =
    normalizedValue.split(":");

  return {
    hour,
    minute,
  };
}

export default function TimeField24h({
  id,
  name,
  label,
  defaultValue,
  required = false,
  className = "",
  labelClassName,
  controlClassName,
}: TimeField24hProps) {
  const locale =
    useLocale() === "de" ? "de" : "tr";
  const isGerman = locale === "de";

  const defaults =
    getDefaultParts(defaultValue);
  const hourId = `${id}-hour`;
  const minuteId = `${id}-minute`;

  const hourHelp = isGerman
    ? "Bitte eine zweistellige Stunde zwischen 00 und 23 eingeben."
    : "00 ile 23 arasında iki haneli bir saat girin.";

  const minuteHelp = isGerman
    ? "Bitte zweistellige Minuten zwischen 00 und 59 eingeben."
    : "00 ile 59 arasında iki haneli bir dakika girin.";

  return (
    <fieldset className={className}>
      <legend
        className={
          labelClassName ??
          "mb-2 block text-sm font-bold text-slate-700"
        }
      >
        {label}
        {required ? " *" : ""}
      </legend>

      <div
        className={
          controlClassName ??
          "flex min-h-12 w-full items-center rounded-xl border border-slate-300 bg-white/95 px-4 shadow-sm transition focus-within:border-[#264253] focus-within:ring-4 focus-within:ring-[#264253]/10"
        }
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          className="mr-3 h-5 w-5 shrink-0 text-slate-400"
        >
          <circle
            cx="12"
            cy="12"
            r="8.5"
          />
          <path
            d="M12 7.5V12l3 2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>

        <label
          htmlFor={hourId}
          className="sr-only"
        >
          {isGerman
            ? `${label} Stunde`
            : `${label} saat`}
        </label>

        <input
          id={hourId}
          name={`${name}Hour`}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          required={required}
          maxLength={2}
          pattern="(?:[01][0-9]|2[0-3])"
          title={hourHelp}
          aria-label={
            isGerman
              ? `${label} Stunde`
              : `${label} saat`
          }
          defaultValue={defaults.hour}
          placeholder="19"
          className="w-9 bg-transparent text-center text-base font-bold tabular-nums text-slate-900 outline-none placeholder:font-medium placeholder:text-slate-300"
        />

        <span
          aria-hidden="true"
          className="px-1 text-base font-black text-slate-400"
        >
          :
        </span>

        <label
          htmlFor={minuteId}
          className="sr-only"
        >
          {isGerman
            ? `${label} Minute`
            : `${label} dakika`}
        </label>

        <input
          id={minuteId}
          name={`${name}Minute`}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          required={required}
          maxLength={2}
          pattern="[0-5][0-9]"
          title={minuteHelp}
          aria-label={
            isGerman
              ? `${label} Minute`
              : `${label} dakika`
          }
          defaultValue={defaults.minute}
          placeholder="30"
          className="w-9 bg-transparent text-center text-base font-bold tabular-nums text-slate-900 outline-none placeholder:font-medium placeholder:text-slate-300"
        />
      </div>

      <p className="mt-1.5 text-xs font-semibold text-slate-400">
        {isGerman
          ? "24-Stunden-Format, z. B. 19:30"
          : "24 saat formatı, örn. 19:30"}
      </p>
    </fieldset>
  );
}