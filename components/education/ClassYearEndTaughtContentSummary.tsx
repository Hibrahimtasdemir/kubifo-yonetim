"use client";

import {
  useEffect,
  useState,
} from "react";

type AppLocale =
  | "tr"
  | "de";

type TaughtContent = {
  mainThemes: string[];
  itikat: string[];
  siyer: string[];
  ahlak: string[];
  ibadet: string[];
  hadiths: string[];
};

type SectionKey =
  | "mainThemes"
  | "itikat"
  | "siyer"
  | "ahlak"
  | "ibadet"
  | "hadiths";

type Props = {
  locale: AppLocale;
  content: TaughtContent;
};

type SectionDefinition = {
  key: SectionKey;
  title: string;
  values: string[];
};

const PREVIEW_ITEM_COUNT = 3;

const copy = {
  tr: {
    countSuffix: "konu işlendi",
    empty: "Henüz işlenmiş içerik yok.",
    moreSuffix: "konu daha",
    modalEyebrow: "YILIN İÇERİK ÖZETİ",
    modalDescription:
      "Bu alanda yıl boyunca tamamlandı olarak işaretlenmiş müfredat haftalarındaki içerikler gösterilir.",
    close: "Kapat",
    mainThemes: "Ana Temalar",
    itikat: "İtikat",
    siyer: "Siyer",
    ahlak: "Ahlak / Değerler",
    ibadet: "İbadet",
    hadiths: "Hadisler",
  },

  de: {
    countSuffix: "Inhalte behandelt",
    empty: "Noch keine behandelten Inhalte.",
    moreSuffix: "weitere anzeigen",
    modalEyebrow: "INHALTSÜBERSICHT DES JAHRES",
    modalDescription:
      "Hier werden Inhalte aus Lehrplanwochen angezeigt, die im Laufe des Jahres als abgeschlossen markiert wurden.",
    close: "Schließen",
    mainThemes: "Hauptthemen",
    itikat: "Glaubenslehre",
    siyer: "Sira",
    ahlak: "Ethik / Werte",
    ibadet: "Gottesdienstlehre",
    hadiths: "Hadithe",
  },
} as const;

export default function ClassYearEndTaughtContentSummary({
  locale,
  content,
}: Props) {
  const t = copy[locale];

  const [
    selectedSection,
    setSelectedSection,
  ] =
    useState<SectionDefinition | null>(
      null,
    );

  const sections: SectionDefinition[] =
    [
      {
        key: "mainThemes",
        title: t.mainThemes,
        values:
          content.mainThemes,
      },
      {
        key: "itikat",
        title: t.itikat,
        values:
          content.itikat,
      },
      {
        key: "siyer",
        title: t.siyer,
        values:
          content.siyer,
      },
      {
        key: "ahlak",
        title: t.ahlak,
        values:
          content.ahlak,
      },
      {
        key: "ibadet",
        title: t.ibadet,
        values:
          content.ibadet,
      },
      {
        key: "hadiths",
        title: t.hadiths,
        values:
          content.hadiths,
      },
    ];

  useEffect(() => {
    if (!selectedSection) {
      return;
    }

    const previousOverflow =
      document.body.style
        .overflow;

    document.body.style.overflow =
      "hidden";

    function handleKeyDown(
      event: KeyboardEvent,
    ) {
      if (
        event.key ===
        "Escape"
      ) {
        setSelectedSection(
          null,
        );
      }
    }

    window.addEventListener(
      "keydown",
      handleKeyDown,
    );

    return () => {
      document.body.style.overflow =
        previousOverflow;

      window.removeEventListener(
        "keydown",
        handleKeyDown,
      );
    };
  }, [selectedSection]);

  return (
    <>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3 print:hidden">
        {sections.map(
          (section) => {
            const previewValues =
              section.values.slice(
                0,
                PREVIEW_ITEM_COUNT,
              );

            const remainingCount =
              Math.max(
                section.values
                  .length -
                  PREVIEW_ITEM_COUNT,
                0,
              );

            return (
              <article
                key={
                  section.key
                }
                className="flex h-full min-h-[220px] min-w-0 flex-col rounded-2xl border border-slate-200 bg-slate-50/70 p-5"
              >
                <div className="flex items-start justify-between gap-3">
                  <h3 className="text-base font-black text-[#264253]">
                    {
                      section.title
                    }
                  </h3>

                  <span className="inline-flex shrink-0 rounded-full border border-[#264253]/15 bg-white px-2.5 py-1 text-[10px] font-black text-[#31596f]">
                    {
                      section.values
                        .length
                    }
                  </span>
                </div>

                <p className="mt-1 text-xs font-bold text-slate-500">
                  {
                    section.values
                      .length
                  }{" "}
                  {
                    t.countSuffix
                  }
                </p>

                {previewValues.length >
                0 ? (
                  <ul className="mt-4 space-y-2">
                    {previewValues.map(
                      (
                        value,
                        index,
                      ) => (
                        <li
                          key={`${section.key}-${index}`}
                          className="flex min-w-0 gap-2 text-sm font-semibold leading-5 text-slate-700"
                        >
                          <span
                            aria-hidden="true"
                            className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#31596f]"
                          />

                          <span className="line-clamp-2 min-w-0">
                            {
                              value
                            }
                          </span>
                        </li>
                      ),
                    )}
                  </ul>
                ) : (
                  <p className="mt-4 text-sm font-semibold text-slate-500">
                    {
                      t.empty
                    }
                  </p>
                )}

                {remainingCount >
                  0 && (
                  <button
                    type="button"
                    aria-haspopup="dialog"
                    onClick={() =>
                      setSelectedSection(
                        section,
                      )
                    }
                    className="mt-auto pt-5 text-left text-sm font-black text-[#264253] transition hover:underline focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#264253]/10"
                  >
                    {locale ===
                    "de"
                      ? `${remainingCount} ${t.moreSuffix} →`
                      : `${remainingCount} ${t.moreSuffix} →`}
                  </button>
                )}
              </article>
            );
          },
        )}
      </div>

      <div className="hidden print:grid print:grid-cols-3 print:gap-2">
        {sections.map(
          (section) => {
            const previewValues =
              section.values.slice(
                0,
                PREVIEW_ITEM_COUNT,
              );

            const remainingCount =
              Math.max(
                section.values
                  .length -
                  PREVIEW_ITEM_COUNT,
                0,
              );

            return (
              <article
                key={
                  section.key
                }
                className="break-inside-avoid rounded-lg border border-slate-300 bg-white p-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-[9px] font-black text-[#264253]">
                    {
                      section.title
                    }
                  </h3>

                  <span className="text-[8px] font-black text-slate-500">
                    {
                      section.values
                        .length
                    }
                  </span>
                </div>

                {previewValues.length >
                0 ? (
                  <ul className="mt-1.5 space-y-1">
                    {previewValues.map(
                      (
                        value,
                        index,
                      ) => (
                        <li
                          key={`${section.key}-print-${index}`}
                          className="flex gap-1 text-[7.5px] font-semibold leading-[10px] text-slate-700"
                        >
                          <span
                            aria-hidden="true"
                            className="mt-[4px] h-1 w-1 shrink-0 rounded-full bg-slate-500"
                          />

                          <span>
                            {
                              value
                            }
                          </span>
                        </li>
                      ),
                    )}
                  </ul>
                ) : (
                  <p className="mt-1.5 text-[7.5px] font-semibold text-slate-500">
                    {
                      t.empty
                    }
                  </p>
                )}

                {remainingCount >
                  0 && (
                  <p className="mt-1.5 text-[7px] font-black text-slate-500">
                    +{" "}
                    {
                      remainingCount
                    }{" "}
                    {locale === "de"
                      ? "weitere"
                      : "konu daha"}
                  </p>
                )}
              </article>
            );
          },
        )}
      </div>

      {selectedSection && (
        <div
          className="fixed inset-0 z-[120] flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-sm print:hidden"
          role="presentation"
          onMouseDown={(
            event,
          ) => {
            if (
              event.currentTarget ===
              event.target
            ) {
              setSelectedSection(
                null,
              );
            }
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="class-year-end-content-modal-title"
            className="max-h-[88vh] w-full max-w-2xl overflow-hidden rounded-3xl border border-slate-300 bg-white shadow-2xl"
          >
            <header className="flex items-start justify-between gap-4 border-b border-slate-200 bg-gradient-to-r from-[#edf4f7] via-white to-white p-5 sm:p-6">
              <div className="min-w-0">
                <p className="text-[11px] font-black tracking-[0.12em] text-[#31596f]">
                  {
                    t.modalEyebrow
                  }
                </p>

                <h2
                  id="class-year-end-content-modal-title"
                  className="mt-1 text-xl font-black text-slate-950 sm:text-2xl"
                >
                  {
                    selectedSection.title
                  }
                </h2>

                <p className="mt-2 text-sm font-semibold leading-6 text-slate-600">
                  {
                    t.modalDescription
                  }
                </p>

                <p className="mt-2 text-xs font-black text-[#31596f]">
                  {
                    selectedSection
                      .values.length
                  }{" "}
                  {
                    t.countSuffix
                  }
                </p>
              </div>

              <button
                type="button"
                autoFocus
                aria-label={
                  t.close
                }
                onClick={() =>
                  setSelectedSection(
                    null,
                  )
                }
                className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-slate-300 bg-white text-xl font-bold text-slate-500 transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#264253]/10"
              >
                ×
              </button>
            </header>

            <div className="max-h-[60vh] overflow-y-auto p-5 sm:p-6">
              <div className="space-y-2">
                {selectedSection.values.map(
                  (
                    value,
                    index,
                  ) => (
                    <article
                      key={`${selectedSection.key}-${index}`}
                      className="flex gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4"
                    >
                      <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[#264253]/15 bg-white text-xs font-black text-[#264253]">
                        {
                          index + 1
                        }
                      </span>

                      <p className="min-w-0 text-sm font-semibold leading-6 text-slate-800">
                        {
                          value
                        }
                      </p>
                    </article>
                  ),
                )}
              </div>
            </div>

            <footer className="flex justify-end border-t border-slate-200 bg-slate-50 px-5 py-4 sm:px-6">
              <button
                type="button"
                onClick={() =>
                  setSelectedSection(
                    null,
                  )
                }
                className="inline-flex min-h-11 items-center justify-center rounded-xl bg-[#264253] px-5 py-2 text-sm font-black text-white transition hover:bg-[#1d3542] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#264253]/15"
              >
                {
                  t.close
                }
              </button>
            </footer>
          </section>
        </div>
      )}
    </>
  );
}