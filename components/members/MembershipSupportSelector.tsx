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

      <div>
        <p className="text-sm font-semibold text-slate-800">
          {isGerman ? "Beitragszeitraum" : "Aidat Periyodu"}
        </p>

        <div
          className="mt-3 grid grid-cols-2 gap-3"
          role="radiogroup"
          aria-label={isGerman ? "Beitragszeitraum" : "Aidat periyodu"}
        >
          <button
            type="button"
            role="radio"
            aria-checked={period === "monthly"}
            onClick={() => changePeriod("monthly")}
            className={`rounded-xl border px-4 py-3 text-sm font-bold transition ${
              period === "monthly"
                ? "border-[#264253] bg-[#edf4f7] text-[#264253] ring-2 ring-[#264253]/10"
                : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
            }`}
          >
            {isGerman ? "Monatlich" : "Aylık"}
          </button>

          <button
            type="button"
            role="radio"
            aria-checked={period === "yearly"}
            onClick={() => changePeriod("yearly")}
            className={`rounded-xl border px-4 py-3 text-sm font-bold transition ${
              period === "yearly"
                ? "border-[#264253] bg-[#edf4f7] text-[#264253] ring-2 ring-[#264253]/10"
                : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
            }`}
          >
            {isGerman ? "Jährlich" : "Yıllık"}
          </button>
        </div>

        <p className="mt-2 text-xs leading-5 text-slate-500">
          {isGerman ? "Bei jährlicher Auswahl wird das Zwölffache der monatlichen Unterstützungsstufe angewendet." : "Yıllık seçimde aylık destek seviyesinin 12 aylık karşılığı uygulanır."}
        </p>
      </div>

      <div>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-slate-800">
              {isGerman ? "Beitrag / Unterstützungsstufe" : "Aidat / Destek Seviyesi"}
            </p>

            <p className="mt-1 text-xs leading-5 text-slate-500">
              {isGerman ? "Alle Optionen entsprechen derselben Vereinsmitgliedschaft; die Stufe beschreibt nur die freiwillige Beitragshöhe." : "Tüm seçenekler aynı dernek üyeliğidir; seviye yalnızca gönüllü aidat desteğini ifade eder."}
            </p>
          </div>

          <div className="rounded-xl bg-slate-100 px-3 py-2 text-sm font-black text-slate-800">
            {isGerman ? "Ausgewählt" : "Seçili"}: {formatMembershipFeeAmount(selectedAmount)} /{" "}
            {period === "monthly" ? (isGerman ? "Monat" : "ay") : (isGerman ? "Jahr" : "yıl")}
          </div>
        </div>

        <div
          className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3"
          role="radiogroup"
          aria-label={isGerman ? "Beitrags-Unterstützungsstufe" : "Aidat destek seviyesi"}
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
                className={`rounded-2xl border p-4 text-left transition ${
                  isSelected
                    ? "border-[#264253] bg-[#edf4f7] ring-2 ring-[#264253]/10"
                    : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50"
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-black text-slate-950">
                      {isGerman
                        ? preset.level === "standard"
                          ? "Standard"
                          : preset.level === "bronze"
                            ? "Bronze-Unterstützung"
                            : preset.level === "silver"
                              ? "Silber-Unterstützung"
                              : preset.level === "gold"
                                ? "Gold-Unterstützung"
                                : preset.level === "platinum"
                                  ? "Platin-Unterstützung"
                                  : preset.label
                        : preset.label}
                    </p>

                    <p className="mt-1 text-xs leading-5 text-slate-500">
                      {isGerman
                        ? preset.level === "standard"
                          ? "Regulärer Mitgliedsbeitrag."
                          : preset.level === "bronze"
                            ? "Freiwillige Unterstützung über dem regulären Mitgliedsbeitrag."
                            : preset.level === "silver"
                              ? "Regelmäßige zusätzliche Unterstützung für die Vereinsarbeit."
                              : preset.level === "gold"
                                ? "Starke regelmäßige Unterstützung der Vereinsaktivitäten."
                                : preset.level === "platinum"
                                  ? "Hohe freiwillige Unterstützung der Vereinsarbeit."
                                  : preset.description
                        : preset.description}
                    </p>
                  </div>

                  {isSelected && (
                    <span className="rounded-full bg-[#264253] px-2.5 py-1 text-[11px] font-black text-white">
                      {isGerman ? "Ausgewählt" : "Seçili"}
                    </span>
                  )}
                </div>

                <p className="mt-4 text-xl font-black text-[#264253]">
                  {formatMembershipFeeAmount(amount)}
                </p>

                <p className="mt-1 text-xs font-semibold text-slate-500">
                  / {period === "monthly" ? (isGerman ? "Monat" : "ay") : (isGerman ? "Jahr" : "yıl")}
                </p>
              </button>
            );
          })}

          <button
            type="button"
            role="radio"
            aria-checked={level === "custom"}
            onClick={() => setLevel("custom")}
            className={`rounded-2xl border p-4 text-left transition ${
              level === "custom"
                ? "border-violet-500 bg-violet-50 ring-2 ring-violet-100"
                : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50"
            }`}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-black text-slate-950">
                  {isGerman ? "Individueller Betrag" : "Özel Tutar"}
                </p>

                <p className="mt-1 text-xs leading-5 text-slate-500">
                  {isGerman ? "Einen individuellen Beitrag außerhalb der Standardstufen festlegen." : "Standart seviyelerin dışında farklı bir aidat tutarı belirle."}
                </p>
              </div>

              {level === "custom" && (
                <span className="rounded-full bg-violet-600 px-2.5 py-1 text-[11px] font-black text-white">
                  {isGerman ? "Ausgewählt" : "Seçili"}
                </span>
              )}
            </div>

            <div className="mt-4">
              <label
                htmlFor="membershipCustomAmount"
                className="text-xs font-bold text-slate-600"
              >
                {isGerman ? "Individueller Beitrag (€)" : "Özel aidat (€)"}
              </label>

              <input
                id="membershipCustomAmount"
                type="number"
                min={getMinimumMembershipFee(period)}
                step="0.01"
                value={customAmount}
                disabled={level !== "custom"}
                onChange={(event) => {
                  const nextAmount = Number(event.target.value);

                  if (Number.isFinite(nextAmount)) {
                    setCustomAmount(nextAmount);
                  }
                }}
                className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 font-bold outline-none focus:border-violet-500 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400"
              />

              <p className="mt-2 text-xs text-slate-500">
                {isGerman ? "Mindestens" : "En az"}{" "}
                {formatMembershipFeeAmount(
                  getMinimumMembershipFee(period)
                )}{" "}
                / {period === "monthly" ? (isGerman ? "Monat" : "ay") : (isGerman ? "Jahr" : "yıl")} .
              </p>
            </div>
          </button>
        </div>
      </div>
    </div>
  );
}