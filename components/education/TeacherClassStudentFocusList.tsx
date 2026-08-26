"use client";

import { useState } from "react";
import Link from "next/link";

export type TeacherClassStudentItem = {
  id: string;
  firstName: string;
  lastName: string;
  programName: string;
};

type Props = {
  locale: "tr" | "de";
  students: TeacherClassStudentItem[];
};

export default function TeacherClassStudentFocusList({
  locale,
  students,
}: Props) {
  const [openStudentId, setOpenStudentId] =
    useState<string | null>(null);

  const de = locale === "de";

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
      {students.map((student, index) => {
        const open =
          openStudentId === student.id;

        return (
          <section
            key={student.id}
            className={
              index > 0
                ? "border-t border-slate-200"
                : ""
            }
          >
            <button
              type="button"
              onClick={() =>
                setOpenStudentId(
                  (current) =>
                    current === student.id
                      ? null
                      : student.id
                )
              }
              aria-expanded={open}
              aria-controls={`class-student-${student.id}`}
              className={`flex w-full items-center justify-between gap-4 px-4 py-4 text-left transition sm:px-5 ${
                open
                  ? "bg-[#edf4f7]"
                  : "bg-white hover:bg-slate-50"
              }`}
            >
              <div className="flex min-w-0 items-center gap-3">
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-violet-100 text-xs font-black text-violet-700">
                  {index + 1}
                </span>

                <span className="truncate text-base font-black text-slate-950">
                  {student.firstName}{" "}
                  {student.lastName}
                </span>
              </div>

              <span
                aria-hidden="true"
                className={`inline-block h-0 w-0 shrink-0 border-x-[6px] border-x-transparent border-t-[7px] border-t-slate-950 transition-transform ${
                  open ? "rotate-180" : ""
                }`}
              />
            </button>

            {open && (
              <div
                id={`class-student-${student.id}`}
                className="border-t border-slate-200 bg-white p-4 sm:p-5"
              >
                <div className="rounded-xl bg-slate-50 p-3">
                  <p className="text-[11px] font-black uppercase tracking-[0.12em] text-slate-400">
                    {de
                      ? "BILDUNGSPROGRAMM"
                      : "EĞİTİM PROGRAMI"}
                  </p>
                  <p className="mt-1 text-sm font-semibold leading-6 text-slate-700">
                    {student.programName}
                  </p>
                </div>

                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  <Link
                    href={`/ogrenciler/${student.id}/gelisim-pasaportu`}
                    className="inline-flex min-h-11 items-center justify-center rounded-xl bg-[#264253] px-4 py-3 text-center text-sm font-black text-white transition hover:bg-[#1b3140]"
                  >
                    {de
                      ? "Entwicklungspass"
                      : "Gelişim Pasaportu"}
                  </Link>

                  <Link
                    href={`/ogrenciler/${student.id}/ezber-kuran`}
                    className="inline-flex min-h-11 items-center justify-center rounded-xl border border-teal-200 bg-teal-50 px-4 py-3 text-center text-sm font-black text-teal-700 transition hover:bg-teal-100"
                  >
                    {de
                      ? "Auswendiglernen & Koran"
                      : "Ezber & Kur’an"}
                  </Link>
                </div>
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}