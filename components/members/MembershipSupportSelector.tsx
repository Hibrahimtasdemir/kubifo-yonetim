"use client";

import { useMemo, useState } from "react";
import { useLocale } from "next-intl";
import {
  MEMBERSHIP_SUPPORT_PRESETS,
  formatMembershipFeeAmount,
  getMinimumMembershipFee,
  getPresetMembershipFeeAmount,
  type MembershipFeePeriod,
  type MembershipSupportLevel,
} from "@/lib/membership/support-levels";

type MembershipSupportSelectorProps = {
  defaultLevel?: MembershipSupportLevel;
  defaultPeriod?: MembershipFeePeriod;
  defaultAmount?: number;
};

function roundMoney(value: number) {
  return Math.round(value * 100) / 100;
}

function periodLabel(
  period: MembershipFeePeriod,
  isGerman: boolean
) {
  return period === "monthly"
    ? isGerman
      ? "Monat"
      : "ay"
    : isGerman
      ? "Jahr"
      : "yıl";
}

function presetTitle(
  level: MembershipSupportLevel,
  fallback: string,
  isGerman: boolean
) {
  if (!isGerman) {
    return fallback;
  }

  switch (level) {
    case "standard":
      return "Standard";
    case "bronze":
      return "Bronze-Unterstützung";
    case "silver":
      return "Silber-Unterstützung";
    case "gold":
      return "Gold-Unterstützung";
    case "platinum":
      return "Platin-Unterstützung";
    default:
      return fallback;
  }
}

function presetDescription(
  level: MembershipSupportLevel,
  fallback: string,
  isGerman: boolean
) {
  if (!isGerman) {
    return fallback;
  }

  switch (level) {
    case "standard":
      return "Regulärer Mitgliedsbeitrag.";
    case "bronze":
      return "Freiwillige Unterstützung über dem regulären Mitgliedsbeitrag.";
    case "silver":
      return "Regelmäßige zusätzliche Unterstützung für die Vereinsarbeit.";
    case "gold":
      return "Starke regelmäßige Unterstützung der Vereinsaktivitäten.";
    case "platinum":
      return "Hohe freiwillige Unterstützung der Vereinsarbeit.";
    default:
      return fallback;
  }
}

const selectableCardBase =
  "rounded-2xl border p-4 text-left shadow-sm transition duration-200 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#264253]/15";

export default function MembershipSupportSelector({
  defaultLevel = "standard",
  defaultPeriod = "monthly",
  defaultAmount,
}: MembershipSupportSelectorProps) {
  const isGerman = useLocale() === "de";
  const [period, setPeriod] =
    useState<MembershipFeePeriod>(defaultPeriod);
  const [level, setLevel] =
    useState<MembershipSupportLevel>(defaultLevel);

  const initialCustomAmount =
    defaultLevel === "custom" &&
    typeof defaultAmount === "number" &&
    Number.isFinite(defaultAmount)
      ? defaultAmount
      : getMinimumMembershipFee(defaultPeriod);

  const [customAmount, setCustomAmount] =
    useState<number>(initialCustomAmount);

  const selectedAmount = useMemo(() => {
    const presetAmount =
      getPresetMembershipFeeAmount(level, period);

    return presetAmount ?? customAmount;
  }, [customAmount, level, period]);

  function changePeriod(nextPeriod: MembershipFeePeriod) {
    if (nextPeriod === period) {
      return;
    }

    if (level === "custom") {
      setCustomAmount((currentAmount) =>
        roundMoney(
          period === "monthly"
            ? currentAmount * 12
            : currentAmount / 12
        )
      );
    }

    setPeriod(nextPeriod);
  }

  const selectedPeriodLabel = periodLabel(period, isGerman);

  return (
    <div className="space-y-6">
      <input
        type="hidden"
        name="membershipSupportLevel"
        value={level}
      />

      <input
        type="hidden"
        name="membershipFeePeriod"
        value={period}
      />

      <input
        type="hidden"
        name="membershipFeeAmount"
        value={selectedAmount}
      />

      <div className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4 sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <p className="text-sm font-black text-slate-900">
              {isGerman ? "Beitragszeitraum" : "Aidat Periyodu"}
            </p>
            <p className="mt-1 text-xs leading-5 text-slate-500">
              {isGerman
                ? "Lege fest, ob der Beitrag monatlich oder als Jahresbetrag geführt wird."
                : "Aidatın aylık mı yoksa yıllık toplam olarak mı takip edileceğini belirle."}
            </p>
          </div>

          <div className="inline-flex self-start rounded-xl border border-[#264253]/10 bg-[#edf4f7] px-3 py-2 text-sm font-black text-[#264253]">
            {formatMembershipFeeAmount(selectedAmount)} / {selectedPeriodLabel}
          </div>
        </div>

        <div
          className="mt-4 grid grid-cols-2 gap-3"
          role="radiogroup"
          aria-label={isGerman ? "Beitragszeitraum" : "Aidat periyodu"}
        >
          {(["monthly", "yearly"] as MembershipFeePeriod[]).map(
            (option) => {
              const isSelected = period === option;

              return (
                <button
                  key={option}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  onClick={() => changePeriod(option)}
                  className={`min-h-11 rounded-xl border px-4 py-3 text-sm font-black transition duration-200 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#264253]/15 ${
                    isSelected
                      ? "border-[#264253]/30 bg-white text-[#264253] shadow-sm ring-1 ring-[#264253]/10"
                      : "border-slate-200 bg-white/70 text-slate-600 hover:border-slate-300 hover:bg-white"
                  }`}
                >
                  {option === "monthly"
                    ? isGerman
                      ? "Monatlich"
                      : "Aylık"
                    : isGerman
                      ? "Jährlich"
                      : "Yıllık"}
                </button>
              );
            }
          )}
        </div>

        <p className="mt-3 text-xs leading-5 text-slate-500">
          {isGerman
            ? "Bei jährlicher Auswahl wird das Zwölffache der monatlichen Unterstützungsstufe angewendet."
            : "Yıllık seçimde aylık destek seviyesinin 12 aylık karşılığı uygulanır."}
        </p>
      </div>

      <div>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-sm font-black text-slate-900">
              {isGerman
                ? "Beitrag / Unterstützungsstufe"
                : "Aidat / Destek Seviyesi"}
            </p>

            <p className="mt-1 max-w-3xl text-xs leading-5 text-slate-500">
              {isGerman
                ? "Alle Optionen entsprechen derselben Vereinsmitgliedschaft; die Stufe beschreibt nur die freiwillige Beitragshöhe."
                : "Tüm seçenekler aynı dernek üyeliğidir; seviye yalnızca gönüllü aidat desteğini ifade eder."}
            </p>
          </div>

          <div
            aria-live="polite"
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-black text-slate-800 shadow-sm"
          >
            {isGerman ? "Ausgewählt" : "Seçili"}: {formatMembershipFeeAmount(selectedAmount)} / {selectedPeriodLabel}
          </div>
        </div>

        <div
          className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3"
          role="radiogroup"
          aria-label={
            isGerman
              ? "Beitrags-Unterstützungsstufe"
              : "Aidat destek seviyesi"
          }
        >
          {MEMBERSHIP_SUPPORT_PRESETS.map((preset) => {
            const amount =
              period === "monthly"
                ? preset.monthlyAmount
                : preset.monthlyAmount * 12;

            const isSelected = level === preset.level;

            return (
              <button
                key={preset.level}
                type="button"
                role="radio"
                aria-checked={isSelected}
                onClick={() => setLevel(preset.level)}
                className={`${selectableCardBase} ${
                  isSelected
                    ? "border-[#264253]/35 bg-[#edf4f7] ring-1 ring-[#264253]/10"
                    : "border-slate-200 bg-white hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-md motion-reduce:transform-none"
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-black text-slate-950">
                      {presetTitle(
                        preset.level,
                        preset.label,
                        isGerman
                      )}
                    </p>

                    <p className="mt-1 text-xs leading-5 text-slate-500">
                      {presetDescription(
                        preset.level,
                        preset.description,
                        isGerman
                      )}
                    </p>
                  </div>

                  {isSelected && (
                    <span className="shrink-0 rounded-full bg-[#264253] px-2.5 py-1 text-[11px] font-black text-white">
                      {isGerman ? "Ausgewählt" : "Seçili"}
                    </span>
                  )}
                </div>

                <p className="mt-4 text-xl font-black text-[#264253]">
                  {formatMembershipFeeAmount(amount)}
                </p>

                <p className="mt-1 text-xs font-semibold text-slate-500">
                  / {selectedPeriodLabel}
                </p>
              </button>
            );
          })}

          <div
            className={`${selectableCardBase} ${
              level === "custom"
                ? "border-[#264253]/35 bg-[#edf4f7] ring-1 ring-[#264253]/10"
                : "border-slate-200 bg-white"
            }`}
          >
            <button
              type="button"
              role="radio"
              aria-checked={level === "custom"}
              onClick={() => setLevel("custom")}
              className="flex w-full items-start justify-between gap-3 rounded-xl text-left focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#264253]/15"
            >
              <div className="min-w-0">
                <p className="font-black text-slate-950">
                  {isGerman ? "Individueller Betrag" : "Özel Tutar"}
                </p>

                <p className="mt-1 text-xs leading-5 text-slate-500">
                  {isGerman
                    ? "Einen individuellen Beitrag außerhalb der Standardstufen festlegen."
                    : "Standart seviyelerin dışında farklı bir aidat tutarı belirle."}
                </p>
              </div>

              {level === "custom" && (
                <span className="shrink-0 rounded-full bg-[#264253] px-2.5 py-1 text-[11px] font-black text-white">
                  {isGerman ? "Ausgewählt" : "Seçili"}
                </span>
              )}
            </button>

            <div className="mt-4">
              <label
                htmlFor="membershipCustomAmount"
                className="text-xs font-black text-slate-700"
              >
                {isGerman
                  ? "Individueller Beitrag (€)"
                  : "Özel aidat (€)"}
              </label>

              <input
                id="membershipCustomAmount"
                type="number"
                min={getMinimumMembershipFee(period)}
                step="0.01"
                value={customAmount}
                disabled={level !== "custom"}
                onFocus={() => setLevel("custom")}
                onChange={(event) => {
                  const nextAmount = Number(event.target.value);

                  if (Number.isFinite(nextAmount)) {
                    setCustomAmount(nextAmount);
                  }
                }}
                className="mt-2 min-h-11 w-full rounded-xl border border-slate-300 bg-white/95 px-3 py-2.5 font-black text-slate-950 shadow-sm outline-none transition focus:border-[#264253] focus:ring-4 focus:ring-[#264253]/10 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400"
              />

              <p className="mt-2 text-xs leading-5 text-slate-500">
                {isGerman ? "Mindestens" : "En az"}{" "}
                {formatMembershipFeeAmount(
                  getMinimumMembershipFee(period)
                )}{" "}
                / {selectedPeriodLabel}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
