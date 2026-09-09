"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

type LocalizedDateInputProps = {
  id: string;
  name: string;
  label: string;
  locale?: string;
  defaultValue?: string;
  required?: boolean;
  min?: string;
  max?: string;
  disabled?: boolean;
  description?: string;
  className?: string;
};

type DateParts = {
  day: string;
  month: string;
  year: string;
};

function parseIsoDate(value?: string): DateParts {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return {
      day: "",
      month: "",
      year: "",
    };
  }

  const [year, month, day] = value.split("-");

  return {
    day,
    month,
    year,
  };
}

function keepDigits(value: string, maxLength: number) {
  return value.replace(/\D/g, "").slice(0, maxLength);
}

function buildIsoDate(parts: DateParts) {
  if (!parts.day || !parts.month || parts.year.length !== 4) {
    return null;
  }

  const day = Number(parts.day);
  const month = Number(parts.month);
  const year = Number(parts.year);

  if (
    !Number.isInteger(day) ||
    !Number.isInteger(month) ||
    !Number.isInteger(year) ||
    day < 1 ||
    day > 31 ||
    month < 1 ||
    month > 12
  ) {
    return null;
  }

  const date = new Date(Date.UTC(year, month - 1, day));

  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }

  return [
    String(year).padStart(4, "0"),
    String(month).padStart(2, "0"),
    String(day).padStart(2, "0"),
  ].join("-");
}

export default function LocalizedDateInput({
  id,
  name,
  label,
  locale = "tr",
  defaultValue,
  required = false,
  min,
  max,
  disabled = false,
  description,
  className = "",
}: LocalizedDateInputProps) {
  const initialParts = useMemo(
    () => parseIsoDate(defaultValue),
    [defaultValue]
  );

  const [day, setDay] = useState(initialParts.day);
  const [month, setMonth] = useState(initialParts.month);
  const [year, setYear] = useState(initialParts.year);
  const [hasInteracted, setHasInteracted] = useState(false);

  const yearInputRef = useRef<HTMLInputElement>(null);

  const isGerman = locale === "de";

  const labels = isGerman
    ? {
        day: "Tag",
        month: "Monat",
        year: "Jahr",
        dayPlaceholder: "TT",
        monthPlaceholder: "MM",
        yearPlaceholder: "JJJJ",
        incomplete: "Bitte gib Tag, Monat und Jahr vollständig ein.",
        invalid: "Bitte gib ein gültiges Datum im Format TT/MM/JJJJ ein.",
        beforeMin: "Das Datum liegt vor dem erlaubten Zeitraum.",
        afterMax: "Das Datum liegt nach dem erlaubten Zeitraum.",
      }
    : {
        day: "Gün",
        month: "Ay",
        year: "Yıl",
        dayPlaceholder: "GG",
        monthPlaceholder: "AA",
        yearPlaceholder: "YYYY",
        incomplete: "Lütfen gün, ay ve yıl alanlarını eksiksiz doldurun.",
        invalid: "Lütfen GG/AA/YYYY biçiminde geçerli bir tarih girin.",
        beforeMin: "Tarih izin verilen başlangıç tarihinden önce olamaz.",
        afterMax: "Tarih izin verilen bitiş tarihinden sonra olamaz.",
      };

  const isoValue = buildIsoDate({
    day,
    month,
    year,
  });

  const hasAnyValue = Boolean(day || month || year);

  let validationMessage = "";

  if (hasAnyValue && (!day || !month || year.length !== 4)) {
    validationMessage = labels.incomplete;
  } else if (hasAnyValue && !isoValue) {
    validationMessage = labels.invalid;
  } else if (isoValue && min && isoValue < min) {
    validationMessage = labels.beforeMin;
  } else if (isoValue && max && isoValue > max) {
    validationMessage = labels.afterMax;
  }

  useEffect(() => {
    yearInputRef.current?.setCustomValidity(validationMessage);
  }, [validationMessage]);

  const errorId = `${id}-error`;
  const descriptionId = description ? `${id}-description` : undefined;

  const describedBy = [
    descriptionId,
    hasInteracted && validationMessage ? errorId : null,
  ]
    .filter(Boolean)
    .join(" ");

  function markAsInteracted() {
    setHasInteracted(true);
  }

  function padDatePart(value: string) {
    if (!value) {
      return value;
    }

    return value.padStart(2, "0");
  }

  return (
    <fieldset
      className={`min-w-0 ${className}`}
      disabled={disabled}
    >
      <legend className="mb-2 block text-sm font-semibold text-slate-900">
        {label}
        {required && (
          <span aria-hidden="true" className="ml-1">
            *
          </span>
        )}
      </legend>

      <input
        type="hidden"
        name={name}
        value={isoValue ?? ""}
      />

      <div
        className="grid min-w-0 grid-cols-[minmax(0,0.8fr)_minmax(0,0.8fr)_minmax(0,1.25fr)] gap-2"
        role="group"
        aria-label={label}
        aria-describedby={describedBy || undefined}
      >
        <div className="min-w-0">
          <label htmlFor={`${id}-day`} className="sr-only">
            {labels.day}
          </label>

          <input
            id={`${id}-day`}
            type="text"
            inputMode="numeric"
            autoComplete="off"
            required={required}
            value={day}
            placeholder={labels.dayPlaceholder}
            aria-label={labels.day}
            aria-invalid={
              hasInteracted && Boolean(validationMessage)
            }
            onChange={(event) => {
              setDay(keepDigits(event.target.value, 2));
              markAsInteracted();
            }}
            onBlur={() => {
              setDay(padDatePart(day));
              markAsInteracted();
            }}
            className="min-h-11 w-full rounded-xl border border-slate-300 bg-white/95 px-3 py-3 text-center font-bold tabular-nums text-slate-950 shadow-sm outline-none transition placeholder:text-slate-400 focus:border-[#264253] focus:ring-4 focus:ring-[#264253]/10 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500"
          />
        </div>

        <div className="min-w-0">
          <label htmlFor={`${id}-month`} className="sr-only">
            {labels.month}
          </label>

          <input
            id={`${id}-month`}
            type="text"
            inputMode="numeric"
            autoComplete="off"
            required={required}
            value={month}
            placeholder={labels.monthPlaceholder}
            aria-label={labels.month}
            aria-invalid={
              hasInteracted && Boolean(validationMessage)
            }
            onChange={(event) => {
              setMonth(keepDigits(event.target.value, 2));
              markAsInteracted();
            }}
            onBlur={() => {
              setMonth(padDatePart(month));
              markAsInteracted();
            }}
            className="min-h-11 w-full rounded-xl border border-slate-300 bg-white/95 px-3 py-3 text-center font-bold tabular-nums text-slate-950 shadow-sm outline-none transition placeholder:text-slate-400 focus:border-[#264253] focus:ring-4 focus:ring-[#264253]/10 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500"
          />
        </div>

        <div className="min-w-0">
          <label htmlFor={`${id}-year`} className="sr-only">
            {labels.year}
          </label>

          <input
            ref={yearInputRef}
            id={`${id}-year`}
            type="text"
            inputMode="numeric"
            autoComplete="off"
            required={required}
            value={year}
            placeholder={labels.yearPlaceholder}
            aria-label={labels.year}
            aria-invalid={
              hasInteracted && Boolean(validationMessage)
            }
            onChange={(event) => {
              setYear(keepDigits(event.target.value, 4));
              markAsInteracted();
            }}
            onBlur={markAsInteracted}
            className="min-h-11 w-full rounded-xl border border-slate-300 bg-white/95 px-3 py-3 text-center font-bold tabular-nums text-slate-950 shadow-sm outline-none transition placeholder:text-slate-400 focus:border-[#264253] focus:ring-4 focus:ring-[#264253]/10 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500"
          />
        </div>
      </div>

      <div
        aria-hidden="true"
        className="mt-1 grid grid-cols-[minmax(0,0.8fr)_minmax(0,0.8fr)_minmax(0,1.25fr)] gap-2 px-1 text-center text-[10px] font-bold uppercase tracking-wider text-slate-400"
      >
        <span>{labels.day}</span>
        <span>{labels.month}</span>
        <span>{labels.year}</span>
      </div>

      {description && (
        <p
          id={descriptionId}
          className="mt-2 text-xs leading-5 text-slate-500"
        >
          {description}
        </p>
      )}

      {hasInteracted && validationMessage && (
        <p
          id={errorId}
          role="alert"
          className="mt-2 text-sm font-semibold text-red-700"
        >
          {validationMessage}
        </p>
      )}
    </fieldset>
  );
}