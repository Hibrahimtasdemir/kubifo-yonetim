"use client";

import { useFormStatus } from "react-dom";

export default function UpdateStudentRegistrationButton({
  disabled = false,
}: {
  disabled?: boolean;
}) {
  const { pending } = useFormStatus();

  return (
    <button
      type="submit"
      disabled={disabled || pending}
      aria-disabled={disabled || pending}
      className="inline-flex min-h-12 items-center justify-center rounded-xl bg-blue-600 px-6 py-3 font-bold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-600"
    >
      {pending
        ? "Değişiklikler Kaydediliyor..."
        : "Değişiklikleri Kaydet"}
    </button>
  );
}