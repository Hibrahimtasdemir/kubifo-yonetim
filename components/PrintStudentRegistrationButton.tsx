"use client";

export default function PrintStudentRegistrationButton() {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="rounded-xl border border-blue-200 bg-blue-50 px-5 py-3 font-semibold text-blue-700 transition hover:bg-blue-100"
    >
      🖨️ Yazdır / PDF Kaydet
    </button>
  );
}