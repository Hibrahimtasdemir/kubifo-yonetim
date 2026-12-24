import type { ReactNode } from "react";
import TajweedVisualCue from "@/components/quran/TajweedVisualCue";

export type TajweedLearningContentData = {
  shortDescription: string;
  explanation: string;
  ruleLetters: string | null;
  exampleArabic: string | null;
  exampleTransliteration: string | null;
  exampleExplanation: string | null;
  teachingTip: string | null;
  visualKey: string | null;
};

type Labels = {
  ruleTitle: string;
  explanationTitle: string;
  ruleLetters: string;
  exampleTitle: string;
  pronunciation: string;
  exampleExplanation: string;
  teacherTip: string;
  comingSoon: string;
};

type Props = {
  content: TajweedLearningContentData | null;
  labels: Labels;
};

type IconType = "rule" | "explanation" | "letters" | "example" | "tip" | "pending";

function ContentIcon({ type }: { type: IconType }) {
  const common = {
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 2,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    className: "h-4 w-4",
    "aria-hidden": true,
  };

  if (type === "rule") {
    return (
      <svg {...common}>
        <path d="M12 3 4 7v5c0 5 3.4 8.6 8 9 4.6-.4 8-4 8-9V7l-8-4Z" />
        <path d="m9 12 2 2 4-4" />
      </svg>
    );
  }

  if (type === "explanation") {
    return (
      <svg {...common}>
        <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H11v17H6.5A2.5 2.5 0 0 0 4 22Z" />
        <path d="M20 5.5A2.5 2.5 0 0 0 17.5 3H13v17h4.5A2.5 2.5 0 0 1 20 22Z" />
      </svg>
    );
  }

  if (type === "letters") {
    return (
      <svg {...common}>
        <path d="M5 5h14" />
        <path d="M8 9h8" />
        <path d="M10 13h4" />
        <path d="M7 19h10" />
        <path d="M12 13v6" />
      </svg>
    );
  }

  if (type === "example") {
    return (
      <svg {...common}>
        <circle cx="12" cy="12" r="9" />
        <path d="m9 12 2 2 4-4" />
      </svg>
    );
  }

  if (type === "tip") {
    return (
      <svg {...common}>
        <path d="M9 18h6" />
        <path d="M10 22h4" />
        <path d="M8.5 15.5A7 7 0 1 1 15.5 15.5C14.5 16.3 14 17 14 18h-4c0-1-.5-1.7-1.5-2.5Z" />
      </svg>
    );
  }

  return (
    <svg {...common}>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 8v4" />
      <path d="M12 16h.01" />
    </svg>
  );
}

function PanelLabel({
  icon,
  children,
  className,
}: {
  icon: IconType;
  children: ReactNode;
  className: string;
}) {
  return (
    <div className={`flex items-center gap-2 ${className}`}>
      <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg border border-current/15 bg-white/70 shadow-sm">
        <ContentIcon type={icon} />
      </span>
      <p className="text-[11px] font-black uppercase tracking-[0.09em]">
        {children}
      </p>
    </div>
  );
}

export default function TajweedLearningContent({
  content,
  labels,
}: Props) {
  if (!content) {
    return (
      <div className="mt-3 flex items-center gap-3 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-3 text-sm font-semibold text-slate-500">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-slate-200 bg-white text-slate-500 shadow-sm">
          <ContentIcon type="pending" />
        </span>
        <span>{labels.comingSoon}</span>
      </div>
    );
  }

  return (
    <section className="mt-3 space-y-3" aria-label={labels.ruleTitle}>
      <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 shadow-sm">
        <PanelLabel icon="rule" className="text-amber-800">
          {labels.ruleTitle}
        </PanelLabel>
        <p className="mt-3 text-sm font-bold leading-6 text-amber-950">
          {content.shortDescription}
        </p>
      </div>

      <div className="grid gap-3 lg:grid-cols-[1.45fr_0.55fr]">
        <div className="rounded-2xl border border-slate-300 bg-white p-4 shadow-sm">
          <PanelLabel icon="explanation" className="text-[#264253]">
            {labels.explanationTitle}
          </PanelLabel>
          <p className="mt-3 text-sm font-semibold leading-7 text-slate-700">
            {content.explanation}
          </p>
        </div>

        {content.ruleLetters && (
          <div className="rounded-2xl border border-[#264253]/20 bg-[#edf4f7] p-4 shadow-sm">
            <PanelLabel icon="letters" className="text-[#264253]">
              {labels.ruleLetters}
            </PanelLabel>
            <div className="mt-3 rounded-xl border border-white/80 bg-white px-4 py-3 shadow-sm">
              <p
                lang="ar"
                dir="rtl"
                className="text-center text-3xl font-bold leading-loose text-slate-950"
              >
                {content.ruleLetters}
              </p>
            </div>
          </div>
        )}
      </div>

      <TajweedVisualCue
        visualKey={content.visualKey}
        ruleLetters={content.ruleLetters}
        exampleArabic={content.exampleArabic}
      />

      {(content.exampleArabic ||
        content.exampleTransliteration ||
        content.exampleExplanation) && (
        <div className="overflow-hidden rounded-2xl border border-emerald-300 bg-emerald-50 shadow-sm">
          <div className="border-b border-emerald-200 px-4 py-3">
            <PanelLabel icon="example" className="text-emerald-800">
              {labels.exampleTitle}
            </PanelLabel>
          </div>

          <div className="grid gap-4 p-4 md:grid-cols-[0.8fr_1.2fr] md:items-center">
            <div className="rounded-2xl border border-emerald-100 bg-white px-4 py-4 text-center shadow-sm">
              {content.exampleArabic && (
                <p
                  lang="ar"
                  dir="rtl"
                  className="text-4xl font-bold leading-loose text-slate-950"
                >
                  {content.exampleArabic}
                </p>
              )}

              {content.exampleTransliteration && (
                <div className="mt-3 border-t border-slate-100 pt-3">
                  <p className="text-[11px] font-black uppercase tracking-[0.08em] text-slate-500">
                    {labels.pronunciation}
                  </p>
                  <p className="mt-1 text-sm font-black text-slate-700">
                    {content.exampleTransliteration}
                  </p>
                </div>
              )}
            </div>

            {content.exampleExplanation && (
              <div className="rounded-xl border border-emerald-200/80 bg-white/65 p-4">
                <p className="text-[11px] font-black uppercase tracking-[0.09em] text-emerald-800">
                  {labels.exampleExplanation}
                </p>
                <p className="mt-2 text-sm font-semibold leading-7 text-emerald-950">
                  {content.exampleExplanation}
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {content.teachingTip && (
        <div className="rounded-2xl border border-sky-300 bg-sky-50 p-4 shadow-sm">
          <PanelLabel icon="tip" className="text-sky-800">
            {labels.teacherTip}
          </PanelLabel>
          <p className="mt-3 text-sm font-semibold leading-6 text-sky-950">
            {content.teachingTip}
          </p>
        </div>
      )}
    </section>
  );
}
