"use client";

import Link from "next/link";
import {
  useEffect,
  useState,
} from "react";
import type {
  EducationResourceUsageLocation,
  EducationResourceUsageSummary,
} from "@/lib/education/resources";

type AppLocale = "tr" | "de";

type Props = {
  locale: AppLocale;
  usage: EducationResourceUsageSummary;
  canManageAll: boolean;
};

const copy = {
  tr: {
    eyebrow: "KULLANIM",
    unused:
      "Henüz hiçbir yerde kullanılmıyor.",
    unavailable:
      "Kullanım bilgilerinin bir bölümü alınamadı.",
    where: "Nerede kullanılıyor?",
    usedIn: "yerde kullanılıyor",
    global: "KUBIFO önerisi",
    class: "sınıf",
    week: "Hafta",
    official:
      "KUBIFO Müfredat Önerisi",
    modalTitle:
      "Kaynak kullanım yerleri",
    openLocation:
      "Kullanım yerine git",
    close: "Kapat",
  },

  de: {
    eyebrow: "VERWENDUNG",
    unused:
      "Wird derzeit noch nirgendwo verwendet.",
    unavailable:
      "Ein Teil der Verwendungsinformationen konnte nicht geladen werden.",
    where: "Wo wird es verwendet?",
    usedIn: "Verwendungen",
    global:
      "KUBIFO-Empfehlung",
    class: "Klasse",
    week: "Woche",
    official:
      "KUBIFO-Lehrplanempfehlung",
    modalTitle:
      "Verwendung des Materials",
    openLocation:
      "Zur Verwendung",
    close: "Schließen",
  },
} as const;

function getLocationHref(
  location: EducationResourceUsageLocation,
  canManageAll: boolean,
) {
  if (
    location.kind === "class" &&
    location.classId
  ) {
    return (
      `/siniflar/${location.classId}` +
      `/mufredat?week=${location.weekNumber}` +
      `#week-${location.weekNumber}`
    );
  }

  if (
    location.kind === "global" &&
    canManageAll
  ) {
    return (
      `/mufredat/${location.curriculumProgramId}` +
      `?week=${location.weekNumber}` +
      `#curriculum-week-${location.weekNumber}`
    );
  }

  return null;
}

export default function ResourceUsagePanel({
  locale,
  usage,
  canManageAll,
}: Props) {
  const t = copy[locale];

  const [
    isOpen,
    setIsOpen,
  ] = useState(false);

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    function handleKeyDown(
      event: KeyboardEvent,
    ) {
      if (
        event.key === "Escape"
      ) {
        setIsOpen(false);
      }
    }

    window.addEventListener(
      "keydown",
      handleKeyDown,
    );

    return () => {
      window.removeEventListener(
        "keydown",
        handleKeyDown,
      );
    };
  }, [isOpen]);

  if (
    usage.loadError &&
    usage.totalCount === 0
  ) {
    return (
      <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3">
        <p className="text-[11px] font-black tracking-[0.1em] text-amber-800">
          {t.eyebrow}
        </p>

        <p className="mt-1 text-sm font-semibold leading-6 text-amber-900">
          {t.unavailable}
        </p>
      </div>
    );
  }

  if (usage.totalCount === 0) {
    return (
      <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-3">
        <p className="text-[11px] font-black tracking-[0.1em] text-slate-500">
          {t.eyebrow}
        </p>

        <p className="mt-1 text-sm font-semibold text-slate-600">
          {t.unused}
        </p>
      </div>
    );
  }

  return (
    <>
      <div className="mt-4 rounded-xl border border-[#264253]/15 bg-[#edf4f7]/70 p-3">
        <p className="text-[11px] font-black tracking-[0.1em] text-[#264253]">
          {t.eyebrow}
        </p>

        <p className="mt-1 text-sm font-black text-slate-900">
          {usage.totalCount}{" "}
          {t.usedIn}
        </p>

        <p className="mt-1 text-xs font-semibold text-slate-600">
          {usage.globalCount}{" "}
          {t.global}
          {" · "}
          {usage.classCount}{" "}
          {t.class}
        </p>

        <button
          type="button"
          onClick={() =>
            setIsOpen(true)
          }
          className="mt-2 inline-flex min-h-9 items-center justify-center gap-2 rounded-lg border border-[#264253]/20 bg-white px-3 py-1.5 text-xs font-black text-[#264253] shadow-sm transition hover:border-[#264253]/35 hover:bg-[#edf4f7] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#264253]/10"
        >
          {t.where}

          <span
            aria-hidden="true"
          >
            →
          </span>
        </button>
      </div>

      {isOpen && (
        <div
          className="fixed inset-0 z-[110] flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-sm"
          role="presentation"
          onMouseDown={(
            event,
          ) => {
            if (
              event.currentTarget ===
              event.target
            ) {
              setIsOpen(false);
            }
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="resource-usage-title"
            className="max-h-[85vh] w-full max-w-2xl overflow-hidden rounded-3xl border border-slate-300 bg-white shadow-2xl"
          >
            <header className="flex items-start justify-between gap-4 border-b border-slate-200 bg-gradient-to-r from-[#edf4f7] via-white to-white p-5 sm:p-6">
              <div className="min-w-0">
                <p className="text-[11px] font-black tracking-[0.12em] text-[#31596f]">
                  {t.eyebrow}
                </p>

                <h2
                  id="resource-usage-title"
                  className="mt-1 text-xl font-black text-slate-950 sm:text-2xl"
                >
                  {t.modalTitle}
                </h2>

                <p className="mt-2 text-sm font-semibold text-slate-600">
                  {usage.totalCount}{" "}
                  {t.usedIn}
                  {" · "}
                  {usage.globalCount}{" "}
                  {t.global}
                  {" · "}
                  {usage.classCount}{" "}
                  {t.class}
                </p>
              </div>

              <button
                type="button"
                onClick={() =>
                  setIsOpen(false)
                }
                aria-label={
                  t.close
                }
                className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-slate-300 bg-white text-xl font-bold text-slate-500 transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#264253]/10"
              >
                ×
              </button>
            </header>

            <div className="max-h-[60vh] overflow-y-auto p-5 sm:p-6">
              {usage.loadError && (
                <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-semibold leading-6 text-amber-900">
                  {
                    t.unavailable
                  }
                </div>
              )}

              <div className="space-y-3">
                {usage.locations.map(
                  (location) => {
                    const href =
                      getLocationHref(
                        location,
                        canManageAll,
                      );

                    return (
                      <article
                        key={`${location.kind}-${location.classId ?? "global"}-${location.curriculumWeekId}`}
                        className="rounded-2xl border border-slate-200 bg-slate-50 p-4"
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`inline-flex rounded-full border px-2.5 py-1 text-[11px] font-black ${
                              location.kind ===
                              "global"
                                ? "border-blue-200 bg-blue-50 text-blue-800"
                                : "border-emerald-200 bg-emerald-50 text-emerald-800"
                            }`}
                          >
                            {location.kind ===
                            "global"
                              ? t.official
                              : location.className}
                          </span>

                          <span className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-black text-slate-600">
                            {
                              location.weekNumber
                            }
                            .{" "}
                            {
                              t.week
                            }
                          </span>
                        </div>

                        <h3 className="mt-3 text-base font-black text-slate-950">
                          {
                            location.mainTheme
                          }
                        </h3>

                        <p className="mt-1 text-sm font-semibold leading-6 text-slate-500">
                          {
                            location.curriculumProgramTitle
                          }
                        </p>

                        {href && (
                          <Link
                            href={href}
                            onClick={() =>
                              setIsOpen(false)
                            }
                            className="mt-4 inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-[#264253]/20 bg-white px-3.5 py-2 text-xs font-black text-[#264253] shadow-sm transition hover:border-[#264253]/35 hover:bg-[#edf4f7] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#264253]/10"
                          >
                            {
                              t.openLocation
                            }

                            <span
                              aria-hidden="true"
                            >
                              →
                            </span>
                          </Link>
                        )}
                      </article>
                    );
                  },
                )}
              </div>
            </div>

            <footer className="flex justify-end border-t border-slate-200 bg-slate-50 px-5 py-4 sm:px-6">
              <button
                type="button"
                onClick={() =>
                  setIsOpen(false)
                }
                className="inline-flex min-h-11 items-center justify-center rounded-xl bg-[#264253] px-5 py-2 text-sm font-black text-white transition hover:bg-[#1d3542] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#264253]/15"
              >
                {t.close}
              </button>
            </footer>
          </section>
        </div>
      )}
    </>
  );
}