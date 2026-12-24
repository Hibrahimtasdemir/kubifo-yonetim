"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";

const NAVIGATION_DELAY_MS = 700;

function hasUnsavedAttendance(form: HTMLFormElement | null) {
  if (!form) return false;

  return Array.from(form.elements).some((element) => {
    if (element instanceof HTMLSelectElement) {
      return Array.from(element.options).some(
        (option) => option.selected !== option.defaultSelected,
      );
    }

    return (
      element instanceof HTMLInputElement &&
      element.name.startsWith("note_") &&
      element.value !== element.defaultValue
    );
  });
}

/**
 * Kaydedilen tarih her zaman ekranda yüklü olan yoklamanın tarihidir.
 * Tarih değişince önce o günün kayıtları açılır; açılana kadar kaydedilemez.
 */
export default function AttendanceDateField({
  loadedDate,
  isGerman,
}: {
  loadedDate: string;
  isGerman: boolean;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const inputRef = useRef<HTMLInputElement>(null);
  const [selectedDate, setSelectedDate] = useState(loadedDate);
  const [isPending, startTransition] = useTransition();
  const isDifferentDate = selectedDate !== loadedDate;

  useEffect(() => {
    inputRef.current?.setCustomValidity(
      isDifferentDate
        ? isGerman
          ? "Bitte warte, bis die Anwesenheit für dieses Datum geladen ist."
          : "Lütfen bu tarihin yoklaması yüklenene kadar bekle."
        : "",
    );

    if (!isDifferentDate || !/^2\d{3}-\d{2}-\d{2}$/.test(selectedDate)) {
      return;
    }

    const timer = window.setTimeout(() => {
      const canLeave =
        !hasUnsavedAttendance(inputRef.current?.form ?? null) ||
        window.confirm(
          isGerman
            ? "Nicht gespeicherte Änderungen gehen verloren. Trotzdem das Datum wechseln?"
            : "Kaydetmediğin değişiklikler kaybolacak. Yine de tarihi değiştirmek istiyor musun?",
        );

      if (!canLeave) {
        setSelectedDate(loadedDate);
        return;
      }

      startTransition(() => {
        router.push(`${pathname}?date=${selectedDate}`, { scroll: false });
      });
    }, NAVIGATION_DELAY_MS);

    return () => window.clearTimeout(timer);
  }, [
    isDifferentDate,
    isGerman,
    loadedDate,
    pathname,
    router,
    selectedDate,
  ]);

  return (
    <div className="w-full min-w-[220px]">
      <input type="hidden" name="attendanceDate" value={loadedDate} />

      <label
        htmlFor="attendanceDate"
        className="mb-2 block text-sm font-black text-slate-700"
      >
        {isGerman ? "Anwesenheitsdatum" : "Yoklama tarihi"}
      </label>

      <input
        ref={inputRef}
        id="attendanceDate"
        type="date"
        required
        value={selectedDate}
        onChange={(event) => setSelectedDate(event.target.value)}
        className="min-h-12 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-900 shadow-sm outline-none transition hover:border-slate-400 focus:border-[#264253] focus:ring-4 focus:ring-[#264253]/10"
      />

      <p
        role="status"
        className="mt-1 min-h-5 text-xs font-semibold text-slate-500"
      >
        {isDifferentDate || isPending
          ? isGerman
            ? "Anwesenheit wird geladen..."
            : "Yoklama yükleniyor..."
          : ""}
      </p>
    </div>
  );
}
