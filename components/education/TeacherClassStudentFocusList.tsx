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
  const [openStudentId, setOpenStudentId] = useState<string | null>(null);
  const de = locale === "de";

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-300 bg-white shadow-sm">
      {students.map((student, index) => {
        const open = openStudentId === student.id;

        return (
          <section
            key={student.id}
            className={index > 0 ? "border-t border-slate-300" : ""}
          >
            <button
              type="button"
              onClick={() =>
                setOpenStudentId((current) =>
                  current === student.id ? null : student.id,
                )
              }
              aria-expanded={open}
              aria-controls={`class-student-${student.id}`}
              className={`flex w-full items-center justify-between gap-4 px-4 py-4 text-left transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-inset focus-visible:ring-[#264253]/15 sm:px-5 ${
                open
                  ? "bg-[#edf4f7]"
                  : "bg-white hover:bg-slate-50"
              }`}
            >
              <div className="flex min-w-0 items-center gap-3">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-[#264253]/20 bg-[#edf4f7] text-xs font-black text-[#264253] shadow-sm">
                  {index + 1}
                </span>

                <div className="min-w-0">
                  <span className="block truncate text-base font-black text-slate-950">
                    {student.firstName} {student.lastName}
                  </span>
                  <span className="mt-0.5 block truncate text-xs font-semibold text-slate-500">
                    {student.programName}
                  </span>
                </div>
              </div>

              <span
                aria-hidden="true"
                className={`inline-grid h-8 w-8 shrink-0 place-items-center rounded-full border border-slate-300 bg-white transition-transform ${
                  open ? "rotate-180" : ""
                }`}
              >
                <span className="inline-block h-0 w-0 border-x-[5px] border-x-transparent border-t-[6px] border-t-slate-700" />
              </span>
            </button>

            {open && (
              <div
                id={`class-student-${student.id}`}
                className="border-t border-slate-300 bg-white p-4 sm:p-5"
              >
                <div className="rounded-xl border border-slate-300 bg-slate-50 p-3 shadow-sm">
                  <p className="text-[11px] font-black uppercase tracking-[0.12em] text-slate-500">
                    {de ? "BILDUNGSPROGRAMM" : "EĞİTİM PROGRAMI"}
                  </p>
                  <p className="mt-1 text-sm font-semibold leading-6 text-slate-700">
                    {student.programName}
                  </p>
                </div>

                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  <Link
                    href={`/ogrenciler/${student.id}/gelisim-pasaportu`}
                    className="inline-flex min-h-11 items-center justify-center rounded-xl bg-gradient-to-r from-[#264253] to-[#31596f] px-4 py-3 text-center text-sm font-black text-white shadow-sm shadow-[#264253]/15 transition hover:from-[#1d3542] hover:to-[#264253] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#264253]/20"
                  >
                    {de ? "Entwicklungspass" : "Gelişim Pasaportu"}
                  </Link>

                  <Link
                    href={`/ogrenciler/${student.id}/ezber-kuran`}
                    className="inline-flex min-h-11 items-center justify-center rounded-xl border border-teal-300 bg-teal-50 px-4 py-3 text-center text-sm font-black text-teal-700 shadow-sm transition hover:border-teal-400 hover:bg-teal-100 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-teal-100"
                  >
                    {de ? "Auswendiglernen & Koran" : "Ezber & Kur’an"}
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
