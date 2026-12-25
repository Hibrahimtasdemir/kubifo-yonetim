export type ButtonVariant =
  | "primary"
  | "secondary"
  | "soft"
  | "success"
  | "warning"
  | "danger"
  | "dangerSoft";

export type ButtonSize = "sm" | "md" | "field";

/**
 * Buton türleri. Renk veya boy değişikliği yalnızca burada yapılır.
 *
 * primary     Sayfanın veya formun tek ana işi.
 * secondary   Diğer her şey: detay, temizle, geri dönüş, sayfalama.
 * soft        Tekrarlanan satır ve kartlarda öne çıkan iş.
 * success     Yalnızca onaylama ve etkinleştirme.
 * warning     Arşivleme ve pasife alma.
 * danger      Silme ve iptalin son adımı.
 * dangerSoft  Silme veya iptal sayfasına giden buton.
 */
const variantClasses: Record<ButtonVariant, string> = {
  primary:
    "border-[#264253] bg-[#264253] text-white hover:border-[#1b3140] hover:bg-[#1b3140] focus-visible:ring-[#264253]/25",
  secondary:
    "border-slate-300 bg-white text-slate-700 hover:border-slate-400 hover:bg-slate-50 focus-visible:ring-[#264253]/15",
  soft: "border-[#264253]/25 bg-[#edf4f7] text-[#264253] hover:border-[#264253]/40 hover:bg-[#dfecef] focus-visible:ring-[#264253]/15",
  success:
    "border-emerald-600 bg-emerald-600 text-white hover:border-emerald-800 hover:bg-emerald-800 focus-visible:ring-emerald-200",
  warning:
    "border-amber-300 bg-amber-50 text-amber-800 hover:border-amber-400 hover:bg-amber-100 focus-visible:ring-amber-200",
  danger:
    "border-red-700 bg-red-700 text-white hover:border-red-800 hover:bg-red-800 focus-visible:ring-red-200",
  dangerSoft:
    "border-red-300 bg-red-50 text-red-700 hover:border-red-400 hover:bg-red-100 focus-visible:ring-red-200",
};

/** Telefonda her buton en az 44 px'tir; satır butonları masaüstünde 40 px. */
const sizeClasses: Record<ButtonSize, string> = {
  sm: "min-h-11 px-3 py-1.5 md:min-h-10",
  md: "min-h-11 px-4 py-2",
  // 48 px'lik giriş alanlarının yanında aynı hizada durur.
  field: "min-h-12 px-5 py-2",
};

const disabledClasses =
  "pointer-events-none border-slate-200 bg-slate-100 text-slate-500";

export function buttonClass({
  variant = "secondary",
  size = "md",
  disabled = false,
  className = "",
}: {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** Devre dışı görünen bağlantılar için; <button> kendi disabled'ını kullanır. */
  disabled?: boolean;
  className?: string;
} = {}) {
  return [
    "inline-flex items-center justify-center gap-2 rounded-xl border text-center text-sm font-black shadow-sm transition focus-visible:outline-none focus-visible:ring-4 disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none",
    sizeClasses[size],
    disabled ? disabledClasses : variantClasses[variant],
    className,
  ]
    .filter(Boolean)
    .join(" ");
}
