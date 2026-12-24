"use client";

import { useState } from "react";

export type AttendanceStatus = "present" | "absent" | "excused" | "late";

const STATUS_CLASSES: Record<AttendanceStatus, string> = {
  present: "bg-emerald-50 text-emerald-800",
  absent: "bg-red-50 text-red-800",
  excused: "bg-amber-50 text-amber-800",
  late: "bg-violet-50 text-violet-800",
};

export default function AttendanceStatusSelect({
  name,
  label,
  defaultStatus,
  options,
}: {
  name: string;
  label: string;
  defaultStatus: AttendanceStatus;
  options: { value: AttendanceStatus; label: string }[];
}) {
  const [status, setStatus] = useState(defaultStatus);

  return (
    <select
      name={name}
      defaultValue={defaultStatus}
      onChange={(event) =>
        setStatus(event.target.value as AttendanceStatus)
      }
      aria-label={label}
      className={`h-12 min-w-40 rounded-xl border border-slate-300 px-3 py-2 text-sm font-bold shadow-sm outline-none transition hover:border-slate-400 focus:border-[#264253] focus:ring-4 focus:ring-[#264253]/10 ${STATUS_CLASSES[status]}`}
    >
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  );
}
