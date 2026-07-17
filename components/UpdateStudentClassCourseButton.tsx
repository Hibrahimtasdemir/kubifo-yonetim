"use client";

import { useFormStatus } from "react-dom";

export default function UpdateStudentClassCourseButton({
  hasExistingEnrollment,
  disabled = false,
}: {
  hasExistingEnrollment: boolean;
  disabled?: boolean;
}) {
  const { pending } = useFormStatus();

  const buttonLabel =
    hasExistingEnrollment
      ? "Sınıf Kaydını Güncelle"
      : "Eğitim Kaydı Oluştur";

  return (
    <button
      type="submit"
      disabled={disabled || pending}
      aria-disabled={disabled || pending}
      className="inline-flex min-h-11 items-center justify-center rounded-xl bg-blue-600 px-6 py-3 text-sm font-black text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-600"
    >
      {pending
        ? "Kayıt İşleniyor..."
        : buttonLabel}
    </button>
  );
}