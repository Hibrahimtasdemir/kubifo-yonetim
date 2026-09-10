"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";

type TeacherStudentItem = {
  id: string;
  firstName: string;
  lastName: string;
  classId: string;
  className: string;
  programName: string;
};

type AdminStudentItem = {
  id: string;
  firstName: string;
  lastName: string;
  guardianName: string;
  className: string;
  programName: string;
  monthlyFeeLabel: string;
  paidAmountLabel: string;
  outstandingAmountLabel: string | null;
  feeStatusLabel: string;
  feeStatusTone: "success" | "warning" | "danger";
  statusLabel: string;
  classAssigned: boolean;
};

type TeacherProps = {
  mode: "teacher";
  students: TeacherStudentItem[];
  copy: {
    classLabel: string;
    programLabel: string;
    classAction: string;
  };
};

type AdminProps = {
  mode: "admin";
  students: AdminStudentItem[];
  copy: {
    guardianLabel: string;
    classLabel: string;
    programLabel: string;
    monthlyFeeLabel: string;
    feeStatusLabel: string;
    paidLabel: string;
    outstandingLabel: string;
    details: string;
  };
};

type Props = TeacherProps | AdminProps;

function Caret({ open }: { open: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={`inline-block h-0 w-0 border-x-[6px] border-x-transparent border-t-[7px] border-t-slate-950 transition-transform ${
        open ? "rotate-180" : ""
      }`}
    />
  );
}

function StatusBadge({
  tone,
  children,
}: {
  tone: "success" | "warning" | "danger" | "brand" | "neutral";
  children: ReactNode;
}) {
  const classes = {
    success: "border-emerald-300 bg-emerald-50 text-emerald-700",
    warning: "border-amber-300 bg-amber-50 text-amber-700",
    danger: "border-red-300 bg-red-50 text-red-700",
    brand: "border-[#264253]/30 bg-[#edf4f7] text-[#264253]",
    neutral: "border-slate-300 bg-slate-100 text-slate-600",
  };

  return (
    <span
      className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-black ${classes[tone]}`}
    >
      {children}
    </span>
  );
}

function TeacherStudentAccordion({
  students,
  copy,
}: Omit<TeacherProps, "mode">) {
  const [openStudentId, setOpenStudentId] = useState<string | null>(null);

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-300 bg-white shadow-sm md:hidden">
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
                  current === student.id ? null : student.id
                )
              }
              className={`flex w-full items-center justify-between gap-3 px-4 py-4 text-left transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-inset focus-visible:ring-[#264253]/10 ${
                open ? "bg-[#edf4f7]" : "bg-white hover:bg-slate-50"
              }`}
              aria-expanded={open}
              aria-controls={`teacher-student-panel-${student.id}`}
            >
              <span className="min-w-0 truncate text-base font-black text-slate-950">
                {student.firstName} {student.lastName}
              </span>
              <Caret open={open} />
            </button>

            {open && (
              <div
                id={`teacher-student-panel-${student.id}`}
                className="border-t border-slate-300 bg-white p-4"
              >
                <div className="grid gap-3">
                  <div className="rounded-xl border border-slate-300 bg-slate-50 p-3">
                    <p className="text-[11px] font-black tracking-[0.12em] text-slate-500">
                      {copy.classLabel}
                    </p>
                    <div className="mt-2">
                      <StatusBadge tone="brand">{student.className}</StatusBadge>
                    </div>
                  </div>

                  <div className="rounded-xl border border-slate-300 bg-slate-50 p-3">
                    <p className="text-[11px] font-black tracking-[0.12em] text-slate-500">
                      {copy.programLabel}
                    </p>
                    <p className="mt-1 break-words text-sm font-semibold leading-6 text-slate-700">
                      {student.programName}
                    </p>
                  </div>

                  <Link
                    href={`/siniflar/${student.classId}`}
                    className="inline-flex min-h-11 w-full items-center justify-center rounded-xl border border-slate-300 bg-white px-4 py-3 text-center text-sm font-black text-[#264253] shadow-sm transition hover:border-slate-400 hover:bg-slate-50"
                  >
                    {copy.classAction}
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

function AdminStudentAccordion({
  students,
  copy,
}: Omit<AdminProps, "mode">) {
  const [openStudentId, setOpenStudentId] = useState<string | null>(null);

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-300 bg-white shadow-sm md:hidden">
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
                  current === student.id ? null : student.id
                )
              }
              className={`flex w-full items-center justify-between gap-3 px-4 py-4 text-left transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-inset focus-visible:ring-[#264253]/10 ${
                open ? "bg-[#edf4f7]" : "bg-white hover:bg-slate-50"
              }`}
              aria-expanded={open}
              aria-controls={`admin-student-panel-${student.id}`}
            >
              <span className="min-w-0 truncate text-base font-black text-slate-950">
                {student.firstName} {student.lastName}
              </span>
              <Caret open={open} />
            </button>

            {open && (
              <div
                id={`admin-student-panel-${student.id}`}
                className="border-t border-slate-300 bg-white p-4"
              >
                <div className="grid gap-3">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="rounded-xl border border-slate-300 bg-slate-50 p-3">
                      <p className="text-[11px] font-black tracking-[0.12em] text-slate-500">
                        {copy.guardianLabel}
                      </p>
                      <p className="mt-1 break-words text-sm font-semibold text-slate-700">
                        {student.guardianName}
                      </p>
                    </div>

                    <div className="rounded-xl border border-slate-300 bg-slate-50 p-3">
                      <p className="text-[11px] font-black tracking-[0.12em] text-slate-500">
                        {copy.classLabel}
                      </p>
                      <div className="mt-2">
                        <StatusBadge
                          tone={student.classAssigned ? "brand" : "warning"}
                        >
                          {student.className}
                        </StatusBadge>
                      </div>
                    </div>
                  </div>

                  <div className="rounded-xl border border-slate-300 bg-slate-50 p-3">
                    <p className="text-[11px] font-black tracking-[0.12em] text-slate-500">
                      {copy.programLabel}
                    </p>
                    <p className="mt-1 break-words text-sm font-semibold leading-6 text-slate-700">
                      {student.programName}
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="min-w-0 rounded-xl border border-[#264253]/25 bg-[#edf4f7] p-3">
                      <p className="text-[11px] font-black tracking-[0.12em] text-[#264253]">
                        {copy.monthlyFeeLabel}
                      </p>
                      <p className="mt-1 break-words text-base font-black tabular-nums text-[#264253]">
                        {student.monthlyFeeLabel}
                      </p>
                    </div>

                    <div className="min-w-0 rounded-xl border border-slate-300 bg-slate-50 p-3">
                      <p className="text-[11px] font-black tracking-[0.12em] text-slate-500">
                        {copy.feeStatusLabel}
                      </p>
                      <div className="mt-2">
                        <StatusBadge tone={student.feeStatusTone}>
                          {student.feeStatusLabel}
                        </StatusBadge>
                      </div>
                    </div>
                  </div>

                  <div className="rounded-xl border border-slate-300 bg-white p-3 shadow-sm">
                    <p className="text-xs font-semibold text-slate-500">
                      {copy.paidLabel}: {student.paidAmountLabel}
                    </p>

                    {student.outstandingAmountLabel && (
                      <p className="mt-1 text-xs font-bold text-red-600">
                        {copy.outstandingLabel}: {student.outstandingAmountLabel}
                      </p>
                    )}
                  </div>

                  <Link
                    href={`/ogrenciler/${student.id}`}
                    className="inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-gradient-to-r from-[#264253] to-[#31596f] px-4 py-3 text-center text-sm font-black text-white shadow-sm transition hover:from-[#1d3542] hover:to-[#264253]"
                  >
                    {copy.details}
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

export default function StudentMobileAccordion(props: Props) {
  if (props.mode === "teacher") {
    return (
      <TeacherStudentAccordion students={props.students} copy={props.copy} />
    );
  }

  return <AdminStudentAccordion students={props.students} copy={props.copy} />;
}
