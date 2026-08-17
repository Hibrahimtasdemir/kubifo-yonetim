export const MEMBERSHIP_SUPPORT_LEVELS = [
  "standard",
  "bronze",
  "silver",
  "gold",
  "platinum",
  "custom",
] as const;

export type MembershipSupportLevel =
  (typeof MEMBERSHIP_SUPPORT_LEVELS)[number];

export type MembershipFeePeriod = "monthly" | "yearly";

type MembershipSupportPreset = {
  level: Exclude<MembershipSupportLevel, "custom">;
  label: string;
  shortLabel: string;
  description: string;
  monthlyAmount: number;
};

export const MEMBERSHIP_SUPPORT_PRESETS: MembershipSupportPreset[] = [
  {
    level: "standard",
    label: "Temel Üyelik",
    shortLabel: "Temel",
    description: "Derneğin standart asgari üyelik aidatı.",
    monthlyAmount: 10,
  },
  {
    level: "bronze",
    label: "Bronz Destek",
    shortLabel: "Bronz",
    description: "Standart aidatın üzerinde gönüllü destek.",
    monthlyAmount: 15,
  },
  {
    level: "silver",
    label: "Gümüş Destek",
    shortLabel: "Gümüş",
    description: "Derneğin çalışmalarına düzenli ek destek.",
    monthlyAmount: 20,
  },
  {
    level: "gold",
    label: "Altın Destek",
    shortLabel: "Altın",
    description: "Dernek faaliyetlerine güçlü düzenli destek.",
    monthlyAmount: 30,
  },
  {
    level: "platinum",
    label: "Platin Destek",
    shortLabel: "Platin",
    description: "Derneğin çalışmalarına yüksek düzeyde gönüllü destek.",
    monthlyAmount: 50,
  },
];

export const MINIMUM_MONTHLY_MEMBERSHIP_FEE = 10;
export const MINIMUM_YEARLY_MEMBERSHIP_FEE =
  MINIMUM_MONTHLY_MEMBERSHIP_FEE * 12;

export function isMembershipSupportLevel(
  value: string
): value is MembershipSupportLevel {
  return MEMBERSHIP_SUPPORT_LEVELS.includes(
    value as MembershipSupportLevel
  );
}

export function isMembershipFeePeriod(
  value: string
): value is MembershipFeePeriod {
  return value === "monthly" || value === "yearly";
}

export function getMinimumMembershipFee(
  period: MembershipFeePeriod
) {
  return period === "monthly"
    ? MINIMUM_MONTHLY_MEMBERSHIP_FEE
    : MINIMUM_YEARLY_MEMBERSHIP_FEE;
}

export function getPresetMembershipFeeAmount(
  level: MembershipSupportLevel,
  period: MembershipFeePeriod
) {
  if (level === "custom") {
    return null;
  }

  const preset = MEMBERSHIP_SUPPORT_PRESETS.find(
    (item) => item.level === level
  );

  if (!preset) {
    return null;
  }

  return period === "monthly"
    ? preset.monthlyAmount
    : preset.monthlyAmount * 12;
}

export function membershipSupportLevelLabel(
  level: MembershipSupportLevel
) {
  if (level === "custom") {
    return "Özel Tutar";
  }

  return (
    MEMBERSHIP_SUPPORT_PRESETS.find(
      (item) => item.level === level
    )?.label ?? "Özel Tutar"
  );
}

export function membershipFeePeriodLabel(
  period: MembershipFeePeriod
) {
  return period === "monthly" ? "Aylık" : "Yıllık";
}

export function formatMembershipFeeAmount(
  amount: number
) {
  return new Intl.NumberFormat("de-DE", {
    style: "currency",
    currency: "EUR",
  }).format(amount);
}