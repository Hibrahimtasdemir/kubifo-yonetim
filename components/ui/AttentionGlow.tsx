type AttentionGlowTone =
  | "warning"
  | "danger"
  | "success"
  | "info";

type AttentionGlowProps = {
  tone: AttentionGlowTone;
  active?: boolean;
};

const toneClasses: Record<
  AttentionGlowTone,
  {
    glow: string;
    line: string;
  }
> = {
  warning: {
    glow: "bg-amber-400/25",
    line:
      "from-transparent via-amber-400 to-transparent",
  },

  danger: {
    glow: "bg-rose-400/25",
    line:
      "from-transparent via-rose-400 to-transparent",
  },

  success: {
    glow: "bg-emerald-400/18",
    line:
      "from-transparent via-emerald-400 to-transparent",
  },

  info: {
    glow: "bg-sky-400/20",
    line:
      "from-transparent via-sky-400 to-transparent",
  },
};

export default function AttentionGlow({
  tone,
  active = true,
}: AttentionGlowProps) {
  const classes = toneClasses[tone];

  return (
    <>
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute -right-16 -top-20 h-48 w-48 rounded-full blur-3xl transition duration-300 ${classes.glow} ${
          active ? "opacity-100" : "opacity-35"
        }`}
      />

      <span
        aria-hidden="true"
        className={`pointer-events-none absolute inset-x-8 top-0 h-px bg-gradient-to-r ${classes.line} ${
          active ? "opacity-100" : "opacity-50"
        }`}
      />
    </>
  );
}