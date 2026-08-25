"use client";

import { useState } from "react";
import Link from "next/link";

export type TeacherAccordionItem = {
  id: string;
  displayName: string;
  phone: string | null;
  email: string | null;
  startDateLabel: string;
  roles: string[];
  classCount: number;
  studentCount: number;
  assignedClasses: Array<{
    id: string;
    name: string;
    roles: string[];
    meetingDay: string;
    startTime: string;
    endTime: string;
    studentCount: number;
  }>;
};

type Copy = {
  students: string;
  classes: string;
  noAssignment: string;
  contact: string;
  phone: string;
  email: string;
  startDate: string;
  unspecified: string;
  assignedClasses: string;
  noAssignedClasses: string;
  edit: string;
  viewStudents: string;
  deactivate: string;
  deleteCheck: string;
};

type Props = {
  teachers: TeacherAccordionItem[];
  canManage: boolean;
  copy: Copy;
};

export default function TeacherAccordionList({
  teachers,
  canManage,
  copy,
}: Props) {
  const [openTeacherId, setOpenTeacherId] = useState<string | null>(null);

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
      {teachers.map((teacher, index) => {
        const open = openTeacherId === teacher.id;

        return (
          <section
            key={teacher.id}
            className={index > 0 ? "border-t border-slate-200" : ""}
          >
            <button
              type="button"
              onClick={() =>
                setOpenTeacherId((current) =>
                  current === teacher.id ? null : teacher.id
                )
              }
              className={`flex w-full items-center justify-between gap-4 px-4 py-4 text-left transition sm:px-5 ${
                open
                  ? "bg-[#edf4f7] text-[#264253]"
                  : "bg-white text-slate-900 hover:bg-slate-50"
              }`}
              aria-expanded={open}
              aria-controls={`teacher-panel-${teacher.id}`}
            >
              <div className="min-w-0">
                <p className="truncate text-base font-black sm:text-lg">
                  {teacher.displayName}
                </p>
              </div>

              <div className="flex shrink-0 items-center gap-3">
                <div className="hidden items-center gap-2 sm:flex">
                  <span className="rounded-full bg-violet-50 px-2.5 py-1 text-xs font-black text-violet-700">
                    {teacher.classCount} {copy.classes}
                  </span>
                  <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-black text-emerald-700">
                    {teacher.studentCount} {copy.students}
                  </span>
                </div>

                <span
                  aria-hidden="true"
                  className={`inline-block h-0 w-0 border-x-[6px] border-x-transparent border-t-[7px] border-t-slate-950 transition-transform ${
                    open ? "rotate-180" : ""
                  }`}
                />
              </div>
            </button>

            {open && (
              <div
                id={`teacher-panel-${teacher.id}`}
                className="border-t border-slate-200 bg-white px-4 py-5 sm:px-5"
              >
                <div className="grid gap-5 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
                  <div className="space-y-4">
                    <div className="flex flex-wrap gap-2">
                      {teacher.roles.length > 0 ? (
                        teacher.roles.map((role) => (
                          <span
                            key={role}
                            className="rounded-full bg-violet-100 px-3 py-1 text-xs font-bold text-violet-700"
                          >
                            {role}
                          </span>
                        ))
                      ) : (
                        <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-700">
                          {copy.noAssignment}
                        </span>
                      )}
                    </div>

                    <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                      <p className="text-xs font-black tracking-[0.12em] text-slate-500">
                        {copy.contact}
                      </p>

                      <dl className="mt-3 grid gap-3 text-sm">
                        <div>
                          <dt className="font-black text-slate-500">{copy.phone}</dt>
                          <dd className="mt-0.5 break-words font-semibold text-slate-800">
                            {teacher.phone || copy.unspecified}
                          </dd>
                        </div>

                        <div>
                          <dt className="font-black text-slate-500">{copy.email}</dt>
                          <dd className="mt-0.5 break-all font-semibold text-slate-800">
                            {teacher.email || copy.unspecified}
                          </dd>
                        </div>

                        <div>
                          <dt className="font-black text-slate-500">{copy.startDate}</dt>
                          <dd className="mt-0.5 font-semibold text-slate-800">
                            {teacher.startDateLabel}
                          </dd>
                        </div>
                      </dl>
                    </div>
                  </div>

                  <div className="rounded-2xl bg-slate-50 p-4">
                    <div className="flex items-center justify-between gap-3">
                      <p className="text-xs font-black tracking-[0.12em] text-slate-500">
                        {copy.assignedClasses}
                      </p>
                      <span className="rounded-full bg-white px-3 py-1 text-xs font-bold text-slate-600">
                        {teacher.classCount} {copy.classes}
                      </span>
                    </div>

                    <div className="mt-3 space-y-3">
                      {teacher.assignedClasses.length > 0 ? (
                        teacher.assignedClasses.map((classRoom) => (
                          <div
                            key={classRoom.id}
                            className="border-b border-slate-200 pb-3 last:border-0 last:pb-0"
                          >
                            {canManage ? (
                              <Link
                                href={`/siniflar/${classRoom.id}`}
                                className="font-black text-slate-900 transition hover:text-violet-700 hover:underline"
                              >
                                {classRoom.name}
                              </Link>
                            ) : (
                              <p className="font-black text-slate-900">
                                {classRoom.name}
                              </p>
                            )}

                            <p className="mt-1 text-xs font-semibold text-slate-500">
                              {classRoom.roles.join(" · ")}
                            </p>
                            <p className="mt-1 text-xs text-slate-500">
                              {classRoom.meetingDay} {classRoom.startTime}–
                              {classRoom.endTime} · {classRoom.studentCount} {copy.students}
                            </p>
                          </div>
                        ))
                      ) : (
                        <p className="text-sm text-slate-500">
                          {copy.noAssignedClasses}
                        </p>
                      )}
                    </div>
                  </div>
                </div>

                {canManage && (
                  <div className="mt-5 grid gap-3 border-t border-slate-200 pt-5 sm:grid-cols-2 lg:grid-cols-4">
                    <Link
                      href={`/ogretmenler/${teacher.id}/duzenle`}
                      className="inline-flex min-h-11 items-center justify-center rounded-xl bg-blue-600 px-4 py-3 text-center text-sm font-bold text-white transition hover:bg-blue-700"
                    >
                      {copy.edit}
                    </Link>
                    <Link
                      href={`/ogrenciler?teacherId=${teacher.id}`}
                      className="inline-flex min-h-11 items-center justify-center rounded-xl bg-slate-800 px-4 py-3 text-center text-sm font-bold text-white transition hover:bg-slate-900"
                    >
                      {copy.viewStudents}
                    </Link>
                    <Link
                      href={`/ogretmenler/${teacher.id}/pasife-al`}
                      className="inline-flex min-h-11 items-center justify-center rounded-xl bg-red-600 px-4 py-3 text-center text-sm font-bold text-white transition hover:bg-red-700"
                    >
                      {copy.deactivate}
                    </Link>
                    <Link
                      href={`/ogretmenler/${teacher.id}/sil`}
                      className="inline-flex min-h-11 items-center justify-center rounded-xl bg-rose-700 px-4 py-3 text-center text-sm font-bold text-white transition hover:bg-rose-800"
                    >
                      {copy.deleteCheck}
                    </Link>
                  </div>
                )}
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}


export type InactiveTeacherAccordionItem = {
  id: string;
  displayName: string;
  phone: string | null;
  email: string | null;
  startDateLabel: string;
  inactiveDateLabel: string;
  inactiveReason: string | null;
};

type InactiveCopy = {
  inactive: string;
  startDate: string;
  inactiveDate: string;
  phone: string;
  email: string;
  reason: string;
  unspecified: string;
  edit: string;
  restore: string;
};

export function InactiveTeacherAccordionList({
  teachers,
  copy,
  restoreAction,
}: {
  teachers: InactiveTeacherAccordionItem[];
  copy: InactiveCopy;
  restoreAction: (formData: FormData) => void | Promise<void>;
}) {
  const [openTeacherId, setOpenTeacherId] = useState<string | null>(null);

  return (
    <div className="overflow-hidden rounded-2xl border border-amber-200 bg-white">
      {teachers.map((teacher, index) => {
        const open = openTeacherId === teacher.id;

        return (
          <section
            key={teacher.id}
            className={index > 0 ? "border-t border-amber-200" : ""}
          >
            <button
              type="button"
              onClick={() =>
                setOpenTeacherId((current) =>
                  current === teacher.id ? null : teacher.id
                )
              }
              className={`flex w-full items-center justify-between gap-4 px-4 py-4 text-left transition sm:px-5 ${
                open
                  ? "bg-amber-50 text-amber-950"
                  : "bg-white text-slate-900 hover:bg-amber-50/60"
              }`}
              aria-expanded={open}
              aria-controls={`inactive-teacher-panel-${teacher.id}`}
            >
              <span className="min-w-0 truncate text-base font-black sm:text-lg">
                {teacher.displayName}
              </span>

              <div className="flex shrink-0 items-center gap-3">
                <span className="hidden rounded-full bg-amber-100 px-2.5 py-1 text-xs font-black text-amber-800 sm:inline-flex">
                  {copy.inactive}
                </span>
                <span
                  aria-hidden="true"
                  className={`inline-block h-0 w-0 border-x-[6px] border-x-transparent border-t-[7px] border-t-slate-950 transition-transform ${
                    open ? "rotate-180" : ""
                  }`}
                />
              </div>
            </button>

            {open && (
              <div
                id={`inactive-teacher-panel-${teacher.id}`}
                className="border-t border-amber-200 bg-amber-50/40 p-4 sm:p-5"
              >
                <dl className="grid gap-4 rounded-2xl border border-amber-200 bg-white p-4 text-sm sm:grid-cols-2 lg:grid-cols-3">
                  <div>
                    <dt className="font-black text-slate-500">{copy.startDate}</dt>
                    <dd className="mt-1 font-semibold text-slate-800">
                      {teacher.startDateLabel}
                    </dd>
                  </div>
                  <div>
                    <dt className="font-black text-slate-500">{copy.inactiveDate}</dt>
                    <dd className="mt-1 font-semibold text-slate-800">
                      {teacher.inactiveDateLabel}
                    </dd>
                  </div>
                  <div>
                    <dt className="font-black text-slate-500">{copy.phone}</dt>
                    <dd className="mt-1 break-words font-semibold text-slate-800">
                      {teacher.phone || copy.unspecified}
                    </dd>
                  </div>
                  <div>
                    <dt className="font-black text-slate-500">{copy.email}</dt>
                    <dd className="mt-1 break-all font-semibold text-slate-800">
                      {teacher.email || copy.unspecified}
                    </dd>
                  </div>
                  <div className="sm:col-span-2">
                    <dt className="font-black text-slate-500">{copy.reason}</dt>
                    <dd className="mt-1 leading-6 font-semibold text-slate-800">
                      {teacher.inactiveReason || copy.unspecified}
                    </dd>
                  </div>
                </dl>

                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  <Link
                    href={`/ogretmenler/${teacher.id}/duzenle`}
                    className="inline-flex min-h-11 items-center justify-center rounded-xl border border-blue-200 bg-white px-4 py-3 text-center text-sm font-bold text-blue-700 transition hover:bg-blue-50"
                  >
                    {copy.edit}
                  </Link>

                  <form action={restoreAction}>
                    <input type="hidden" name="teacherId" value={teacher.id} />
                    <button
                      type="submit"
                      className="inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-emerald-600 px-4 py-3 text-sm font-bold text-white transition hover:bg-emerald-700"
                    >
                      {copy.restore}
                    </button>
                  </form>
                </div>
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}