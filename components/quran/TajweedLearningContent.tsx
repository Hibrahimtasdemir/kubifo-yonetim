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

export default function TajweedLearningContent({
  content,
  labels,
}: Props) {
  if (!content) {
    return (
      <div className="mt-3 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-3 text-sm font-semibold text-slate-500">
        {labels.comingSoon}
      </div>
    );
  }

  return (
    <section className="mt-3 space-y-3" aria-label={labels.ruleTitle}>
      <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
        <p className="text-[11px] font-black tracking-[0.09em] text-amber-700">
          {labels.ruleTitle}
        </p>
        <p className="mt-2 text-sm font-bold leading-6 text-amber-950">
          {content.shortDescription}
        </p>
      </div>

      <div className="grid gap-3 lg:grid-cols-[1.4fr_0.6fr]">
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
          <p className="text-[11px] font-black tracking-[0.09em] text-slate-500">
            {labels.explanationTitle}
          </p>
          <p className="mt-2 text-sm font-semibold leading-7 text-slate-700">
            {content.explanation}
          </p>
        </div>

        {content.ruleLetters && (
          <div className="rounded-xl border border-violet-200 bg-violet-50 p-4">
            <p className="text-[11px] font-black tracking-[0.09em] text-violet-700">
              {labels.ruleLetters}
            </p>
            <p
              lang="ar"
              dir="rtl"
              className="mt-3 text-center text-3xl font-bold leading-loose text-violet-950"
            >
              {content.ruleLetters}
            </p>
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
        <div className="overflow-hidden rounded-xl border border-emerald-200 bg-emerald-50">
          <div className="border-b border-emerald-200 px-4 py-3">
            <p className="text-[11px] font-black tracking-[0.09em] text-emerald-700">
              {labels.exampleTitle}
            </p>
          </div>

          <div className="grid gap-4 p-4 md:grid-cols-[0.8fr_1.2fr] md:items-center">
            <div className="rounded-xl bg-white px-4 py-4 text-center shadow-sm">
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
                <div className="mt-2">
                  <p className="text-[10px] font-black tracking-[0.08em] text-slate-400">
                    {labels.pronunciation}
                  </p>
                  <p className="mt-1 text-sm font-black text-slate-700">
                    {content.exampleTransliteration}
                  </p>
                </div>
              )}
            </div>

            {content.exampleExplanation && (
              <div>
                <p className="text-[11px] font-black tracking-[0.09em] text-emerald-700">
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
        <div className="rounded-xl border border-sky-200 bg-sky-50 p-4">
          <p className="text-[11px] font-black tracking-[0.09em] text-sky-700">
            {labels.teacherTip}
          </p>
          <p className="mt-2 text-sm font-semibold leading-6 text-sky-950">
            {content.teachingTip}
          </p>
        </div>
      )}
    </section>
  );
}