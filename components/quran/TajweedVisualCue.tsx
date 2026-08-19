type Props = {
  visualKey: string | null;
  ruleLetters: string | null;
  exampleArabic: string | null;
};

function splitRuleItems(value: string | null) {
  if (!value) return [];
  return value
    .split("·")
    .map((item) => item.trim())
    .filter(Boolean);
}

function CountBars({ counts }: { counts: number[] }) {
  return (
    <div className="flex flex-wrap items-end justify-center gap-3">
      {counts.map((count) => (
        <div
          key={count}
          className="rounded-xl border border-sky-200 bg-white px-3 py-3 shadow-sm"
        >
          <div className="flex items-center gap-1.5">
            {Array.from({ length: count }).map((_, index) => (
              <span
                key={index}
                className="h-5 w-2 rounded-full bg-sky-500"
              />
            ))}
          </div>
          <p className="mt-2 text-center text-xs font-black text-sky-800">
            {count}
          </p>
        </div>
      ))}
    </div>
  );
}

function FlowArrow() {
  return (
    <span className="shrink-0 text-2xl font-black text-slate-300" aria-hidden>
      →
    </span>
  );
}

export default function TajweedVisualCue({
  visualKey,
  ruleLetters,
  exampleArabic,
}: Props) {
  if (!visualKey) return null;

  if (visualKey === "makhraj-five-regions") {
    const regions = splitRuleItems(ruleLetters);

    return (
      <div
        aria-hidden
        className="mt-3 rounded-xl border border-indigo-200 bg-indigo-50 p-4"
      >
        <div className="grid gap-2 sm:grid-cols-5">
          {regions.map((region, index) => (
            <div
              key={region}
              className="rounded-xl border border-indigo-100 bg-white px-3 py-3 text-center shadow-sm"
            >
              <span className="mx-auto grid h-8 w-8 place-items-center rounded-full bg-indigo-100 text-xs font-black text-indigo-700">
                {index + 1}
              </span>
              <p className="mt-2 text-xs font-black leading-5 text-indigo-950">
                {region}
              </p>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (visualKey === "thick-thin-letters") {
    return (
      <div
        aria-hidden
        className="mt-3 grid gap-3 rounded-xl border border-violet-200 bg-violet-50 p-4 sm:grid-cols-2"
      >
        <div className="rounded-xl bg-white px-4 py-4 text-center shadow-sm">
          <p dir="rtl" lang="ar" className="text-3xl font-black text-violet-950">
            {ruleLetters}
          </p>
          <div className="mt-3 flex justify-center gap-1">
            <span className="h-2 w-10 rounded-full bg-violet-700" />
            <span className="h-2 w-8 rounded-full bg-violet-500" />
            <span className="h-2 w-6 rounded-full bg-violet-300" />
          </div>
        </div>
        <div className="flex items-center justify-center gap-4 rounded-xl bg-white px-4 py-4 shadow-sm">
          <span className="text-4xl font-black text-slate-900">خَ</span>
          <span className="text-2xl font-black text-slate-300">↔</span>
          <span className="text-3xl font-medium text-slate-500">بَ</span>
        </div>
      </div>
    );
  }

  if (
    visualKey.startsWith("nun-tanwin-")
  ) {
    const isIqlab = visualKey === "nun-tanwin-iqlab";
    const noGhunnah = visualKey === "nun-tanwin-idgham-no-ghunnah";
    const isIzhar = visualKey === "nun-tanwin-izhar";

    return (
      <div
        aria-hidden
        className="mt-3 rounded-xl border border-fuchsia-200 bg-fuchsia-50 p-4"
      >
        <div className="flex flex-wrap items-center justify-center gap-3">
          <div className="rounded-xl bg-white px-4 py-3 text-center shadow-sm">
            <p dir="rtl" lang="ar" className="text-3xl font-black text-slate-950">
              نْ&nbsp;&nbsp; ـً&nbsp; ـٍ&nbsp; ـٌ
            </p>
          </div>

          <FlowArrow />

          <div className="rounded-xl bg-white px-4 py-3 text-center shadow-sm">
            <p dir="rtl" lang="ar" className="text-3xl font-black text-fuchsia-950">
              {isIqlab ? "مْ" : ruleLetters}
            </p>
          </div>

          {!isIzhar && (
            <>
              <FlowArrow />
              <div className="rounded-xl bg-white px-4 py-3 text-center shadow-sm">
                <p className="text-2xl font-black text-fuchsia-700">
                  {noGhunnah ? "≉" : "≈ ≈"}
                </p>
              </div>
            </>
          )}

          {isIqlab && (
            <>
              <FlowArrow />
              <div className="rounded-xl bg-white px-4 py-3 text-center shadow-sm">
                <p dir="rtl" lang="ar" className="text-3xl font-black text-slate-950">
                  ب
                </p>
              </div>
            </>
          )}
        </div>
      </div>
    );
  }

  if (visualKey.startsWith("mim-sakin-")) {
    const isIdgham = visualKey === "mim-sakin-idgham-mithlayn";
    const isIkhfa = visualKey === "mim-sakin-lip-ikhfa";

    return (
      <div
        aria-hidden
        className="mt-3 rounded-xl border border-rose-200 bg-rose-50 p-4"
      >
        <div className="flex flex-wrap items-center justify-center gap-3">
          <div className="rounded-xl bg-white px-5 py-3 text-center shadow-sm">
            <p dir="rtl" lang="ar" className="text-4xl font-black text-rose-950">
              مْ
            </p>
          </div>
          <FlowArrow />
          <div className="rounded-xl bg-white px-5 py-3 text-center shadow-sm">
            <p dir="rtl" lang="ar" className="text-3xl font-black text-rose-950">
              {isIdgham ? "مّ" : isIkhfa ? "ب" : "≠ ب، م"}
            </p>
          </div>
          {(isIdgham || isIkhfa) && (
            <>
              <FlowArrow />
              <div className="rounded-xl bg-white px-4 py-3 shadow-sm">
                <p className="text-2xl font-black text-rose-600">≈ ≈</p>
              </div>
            </>
          )}
        </div>
      </div>
    );
  }

  const maddCounts: Record<string, number[]> = {
    "madd-tabii": [2],
    "madd-muttasil": [4],
    "madd-munfasil": [4],
    "madd-lazim": [6],
    "madd-arid-stop": [2, 4, 6],
    "madd-lin": [2, 4, 6],
    "muqattaat-letter-names": [2, 4, 6],
  };

  if (maddCounts[visualKey]) {
    return (
      <div
        aria-hidden
        className="mt-3 rounded-xl border border-sky-200 bg-sky-50 p-4"
      >
        {exampleArabic && (
          <p
            dir="rtl"
            lang="ar"
            className="mb-4 text-center text-4xl font-black leading-loose text-sky-950"
          >
            {exampleArabic}
          </p>
        )}
        <CountBars counts={maddCounts[visualKey]} />
      </div>
    );
  }

  if (visualKey === "qalqalah-qutb-jad") {
    const letters = (ruleLetters ?? "ق ط ب ج د")
      .split(/\s+/)
      .filter(Boolean);

    return (
      <div
        aria-hidden
        className="mt-3 rounded-xl border border-orange-200 bg-orange-50 p-4"
      >
        <div className="flex flex-wrap justify-center gap-3">
          {letters.map((letter) => (
            <div
              key={letter}
              className="grid h-16 w-16 place-items-center rounded-full border-4 border-orange-200 bg-white shadow-sm ring-4 ring-orange-100"
            >
              <span dir="rtl" lang="ar" className="text-3xl font-black text-orange-950">
                {letter}
              </span>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (visualKey === "pronoun-ha-silah") {
    return (
      <div
        aria-hidden
        className="mt-3 rounded-xl border border-cyan-200 bg-cyan-50 p-4"
      >
        <div className="flex items-center justify-center gap-4">
          <span dir="rtl" lang="ar" className="text-4xl font-black text-cyan-950">
            هُۥ
          </span>
          <span className="text-2xl font-black text-cyan-300">/</span>
          <span dir="rtl" lang="ar" className="text-4xl font-black text-cyan-950">
            هِۦ
          </span>
          <FlowArrow />
          <div className="flex gap-1">
            <span className="h-5 w-2 rounded-full bg-cyan-500" />
            <span className="h-5 w-2 rounded-full bg-cyan-500" />
          </div>
        </div>
      </div>
    );
  }

  if (visualKey === "lafzatullah-thick-thin") {
    return (
      <div
        aria-hidden
        className="mt-3 grid gap-3 rounded-xl border border-teal-200 bg-teal-50 p-4 sm:grid-cols-2"
      >
        <div className="rounded-xl bg-white p-4 text-center shadow-sm">
          <p dir="rtl" lang="ar" className="text-3xl font-medium text-teal-700">
            بِاللَّهِ
          </p>
        </div>
        <div className="rounded-xl bg-white p-4 text-center shadow-sm">
          <p dir="rtl" lang="ar" className="text-4xl font-black text-teal-950">
            وَاللَّهِ
          </p>
        </div>
      </div>
    );
  }

  if (
    visualKey === "idgham-mithlayn" ||
    visualKey === "idgham-mutajanisayn" ||
    visualKey === "idgham-mutaqaribayn"
  ) {
    return (
      <div
        aria-hidden
        className="mt-3 rounded-xl border border-purple-200 bg-purple-50 p-4"
      >
        <div className="flex flex-wrap items-center justify-center gap-3">
          <div className="rounded-xl bg-white px-4 py-3 shadow-sm">
            <span dir="rtl" lang="ar" className="text-3xl font-black text-purple-950">
              ْ
            </span>
          </div>
          <span className="text-2xl font-black text-purple-300">+</span>
          <div className="rounded-xl bg-white px-4 py-3 shadow-sm">
            <span dir="rtl" lang="ar" className="text-3xl font-black text-purple-950">
              َ
            </span>
          </div>
          <FlowArrow />
          <div className="rounded-xl bg-white px-5 py-3 shadow-sm">
            <span dir="rtl" lang="ar" className="text-4xl font-black text-purple-950">
              ّ
            </span>
          </div>
        </div>
        {exampleArabic && (
          <p dir="rtl" lang="ar" className="mt-4 text-center text-3xl font-black text-slate-950">
            {exampleArabic}
          </p>
        )}
      </div>
    );
  }

  if (visualKey === "ra-thick-thin") {
    return (
      <div
        aria-hidden
        className="mt-3 grid gap-3 rounded-xl border border-lime-200 bg-lime-50 p-4 sm:grid-cols-2"
      >
        <div className="rounded-xl bg-white py-4 text-center shadow-sm">
          <p dir="rtl" lang="ar" className="text-4xl font-black text-lime-950">
            رَ&nbsp;&nbsp; رُ
          </p>
        </div>
        <div className="rounded-xl bg-white py-4 text-center shadow-sm">
          <p dir="rtl" lang="ar" className="text-3xl font-medium text-lime-700">
            رِ
          </p>
        </div>
      </div>
    );
  }

  if (visualKey === "sakt-four-places") {
    return (
      <div
        aria-hidden
        className="mt-3 rounded-xl border border-slate-300 bg-slate-50 p-4"
      >
        <div className="flex items-center justify-center gap-4">
          <span className="h-1 w-16 rounded-full bg-slate-400" />
          <span className="text-4xl font-black text-slate-900">│</span>
          <span className="h-1 w-16 rounded-full bg-slate-400" />
        </div>
        <div className="mt-3 flex justify-center gap-1">
          <span className="h-2 w-2 rounded-full bg-slate-400" />
          <span className="h-2 w-2 rounded-full bg-slate-400" />
          <span className="h-2 w-2 rounded-full bg-slate-400" />
        </div>
      </div>
    );
  }

  if (visualKey === "tilawat-sajdah") {
    return (
      <div
        aria-hidden
        className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-center"
      >
        <span dir="rtl" lang="ar" className="text-6xl font-black text-emerald-900">
          ۩
        </span>
      </div>
    );
  }

  if (visualKey === "waqf-signs") {
    return (
      <div
        aria-hidden
        className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-4"
      >
        <div className="flex flex-wrap items-center justify-center gap-4">
          {["م", "ط", "ج", "لا"].map((sign) => (
            <span
              key={sign}
              dir="rtl"
              lang="ar"
              className="grid h-16 min-w-16 place-items-center rounded-2xl border border-amber-200 bg-white px-3 text-3xl font-black text-amber-950 shadow-sm"
            >
              {sign}
            </span>
          ))}
        </div>
      </div>
    );
  }

  if (visualKey === "quran-reading-aid-signs") {
    return (
      <div
        aria-hidden
        className="mt-3 rounded-xl border border-blue-200 bg-blue-50 p-4"
      >
        <p
          dir="rtl"
          lang="ar"
          className="text-center text-2xl font-black leading-loose text-blue-950"
        >
          {ruleLetters}
        </p>
        {exampleArabic && (
          <p
            dir="rtl"
            lang="ar"
            className="mt-3 text-center text-4xl font-black leading-loose text-slate-950"
          >
            {exampleArabic}
          </p>
        )}
      </div>
    );
  }

  return null;
}