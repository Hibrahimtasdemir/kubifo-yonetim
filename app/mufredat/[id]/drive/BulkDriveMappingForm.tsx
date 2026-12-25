"use client";

import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import SubmitButton from "@/components/ui/SubmitButton";
import { parseBulkDriveMappings } from "@/lib/curriculum/drive-links";
import { saveBulkCurriculumWeekDriveLinks } from "./drive-actions";

type BulkDriveMappingFormProps = {
  programId: string;
  locale: string;
  weeks: Array<{
    weekNumber: number;
    mainTheme: string;
  }>;
};

const copyByLocale = {
  tr: {
    title: "Hafta bağlantılarını toplu kaydet",
    description:
      "Her satıra hafta numarası ve Drive klasör bağlantısını yazın. Yalnızca listedeki haftalar güncellenir; diğer bağlantılar değişmeden kalır.",
    format: "Biçim",
    example: "1;https://drive.google.com/drive/folders/...",
    placeholder:
      "1;https://drive.google.com/drive/folders/klasor-kimligi\n2;https://drive.google.com/drive/folders/klasor-kimligi",
    valid: "Geçerli",
    errors: "Hatalı",
    untouched: "Dokunulmayacak",
    preview: "Kayıt önizlemesi",
    emptyPreview:
      "Önizleme için yukarıdaki biçimde en az bir satır yapıştırın.",
    validationErrors: "Düzeltilmesi gereken satırlar",
    line: "Satır",
    week: "Hafta",
    open: "Klasörü kontrol et",
    submit: "Geçerli bağlantıları kaydet",
    pending: "Bağlantılar kaydediliyor...",
    allOrNothing:
      "Güvenli kayıt: Bir satır bile hatalıysa hiçbir hafta güncellenmez.",
    errorMessages: {
      "input-too-large": "Metin izin verilen boyutu aşıyor.",
      "too-many-lines": "En fazla 100 dolu satır işlenebilir.",
      "missing-separator":
        "Hafta numarası ile bağlantı arasına noktalı virgül koyun.",
      "invalid-week": "Hafta numarası geçerli bir tam sayı değil.",
      "unknown-week": "Bu hafta seçili müfredatta bulunmuyor.",
      "duplicate-week": "Aynı hafta birden fazla satırda kullanılmış.",
      "invalid-url":
        "Geçerli bir Google Drive klasör bağlantısı girin; dosya bağlantısı kabul edilmez.",
    },
  },
  de: {
    title: "Wochenlinks gesammelt speichern",
    description:
      "Tragen Sie pro Zeile Wochennummer und Drive-Ordnerlink ein. Nur aufgeführte Wochen werden aktualisiert; alle anderen Links bleiben unverändert.",
    format: "Format",
    example: "1;https://drive.google.com/drive/folders/...",
    placeholder:
      "1;https://drive.google.com/drive/folders/ordner-id\n2;https://drive.google.com/drive/folders/ordner-id",
    valid: "Gültig",
    errors: "Fehlerhaft",
    untouched: "Unverändert",
    preview: "Vorschau",
    emptyPreview:
      "Fügen Sie mindestens eine Zeile im oben gezeigten Format ein.",
    validationErrors: "Zu korrigierende Zeilen",
    line: "Zeile",
    week: "Woche",
    open: "Ordner prüfen",
    submit: "Gültige Links speichern",
    pending: "Links werden gespeichert...",
    allOrNothing:
      "Sichere Speicherung: Bei nur einer fehlerhaften Zeile wird keine Woche aktualisiert.",
    errorMessages: {
      "input-too-large": "Der Text überschreitet die zulässige Größe.",
      "too-many-lines": "Es können höchstens 100 ausgefüllte Zeilen verarbeitet werden.",
      "missing-separator":
        "Trennen Sie Wochennummer und Link mit einem Semikolon.",
      "invalid-week": "Die Wochennummer ist keine gültige ganze Zahl.",
      "unknown-week": "Diese Woche gehört nicht zum gewählten Lehrplan.",
      "duplicate-week": "Dieselbe Woche wurde mehrfach eingetragen.",
      "invalid-url":
        "Geben Sie einen gültigen Google-Drive-Ordnerlink ein; Dateilinks sind nicht erlaubt.",
    },
  },
} as const;

export default function BulkDriveMappingForm({
  programId,
  locale,
  weeks,
}: BulkDriveMappingFormProps) {
  const [mappingText, setMappingText] = useState("");
  const auditT = useTranslations("FinalI18nAudit8.driveBulk");
  const copy = {
    ...(locale === "de" ? copyByLocale.de : copyByLocale.tr),
    eyebrow: auditT("eyebrow"),
    label: auditT("label"),
  };
  const weekByNumber = useMemo(
    () => new Map(weeks.map((week) => [week.weekNumber, week])),
    [weeks],
  );
  const parsed = useMemo(
    () =>
      parseBulkDriveMappings(
        mappingText,
        weeks.map((week) => week.weekNumber),
      ),
    [mappingText, weeks],
  );
  const canSubmit = parsed.rows.length > 0 && parsed.errors.length === 0;

  return (
    <section className="mb-6 rounded-2xl border border-violet-200 bg-white p-4 shadow-sm sm:p-6">
      <div className="flex flex-col gap-3 border-b border-slate-200 pb-5 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <p className="text-xs font-black tracking-[0.14em] text-violet-700">
            {copy.eyebrow}
          </p>
          <h2 className="mt-1 text-xl font-black text-slate-950">
            {copy.title}
          </h2>
          <p className="mt-2 max-w-4xl text-sm font-semibold leading-6 text-slate-600">
            {copy.description}
          </p>
        </div>
        <div className="shrink-0 rounded-xl border border-violet-200 bg-violet-50 px-4 py-3">
          <p className="text-xs font-black uppercase tracking-[0.08em] text-violet-700">
            {copy.format}
          </p>
          <code className="mt-1 block text-xs font-bold text-violet-950 sm:text-sm">
            {copy.example}
          </code>
        </div>
      </div>

      <form action={saveBulkCurriculumWeekDriveLinks} className="mt-5">
        <input type="hidden" name="programId" value={programId} />
        <label className="grid gap-2">
          <span className="text-xs font-black tracking-[0.08em] text-slate-600">
            {copy.label}
          </span>
          <textarea
            name="bulkMappings"
            value={mappingText}
            onChange={(event) => setMappingText(event.target.value)}
            placeholder={copy.placeholder}
            rows={7}
            spellCheck={false}
            className="w-full resize-y rounded-xl border border-slate-300 bg-slate-50 px-4 py-3 font-mono text-sm font-semibold leading-6 text-slate-900 outline-none transition placeholder:text-slate-500 focus:border-violet-500 focus:bg-white focus:ring-4 focus:ring-violet-100"
          />
        </label>

        <div
          className="mt-4 grid gap-3 sm:grid-cols-3"
          aria-live="polite"
          aria-atomic="true"
        >
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3">
            <p className="text-xs font-black text-emerald-700">{copy.valid}</p>
            <p className="mt-1 text-2xl font-black text-emerald-950">
              {parsed.rows.length}
            </p>
          </div>
          <div className="rounded-xl border border-red-200 bg-red-50 p-3">
            <p className="text-xs font-black text-red-700">{copy.errors}</p>
            <p className="mt-1 text-2xl font-black text-red-950">
              {parsed.errors.length}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <p className="text-xs font-black text-slate-600">
              {copy.untouched}
            </p>
            <p className="mt-1 text-2xl font-black text-slate-950">
              {parsed.untouchedCount}
            </p>
          </div>
        </div>

        {parsed.errors.length > 0 && (
          <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-4">
            <h3 className="font-black text-red-950">
              {copy.validationErrors}
            </h3>
            <ul className="mt-2 grid gap-2 text-sm font-semibold text-red-800">
              {parsed.errors.map((error, index) => (
                <li key={(error.lineNumber ?? "general") + "-" + index}>
                  {error.lineNumber ? copy.line + " " + error.lineNumber + ": " : ""}
                  {copy.errorMessages[error.code]}
                  {error.code === "duplicate-week" && error.duplicateOfLine
                    ? " (" + copy.line + " " + error.duplicateOfLine + ")"
                    : ""}
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
          <h3 className="font-black text-slate-950">{copy.preview}</h3>
          {parsed.rows.length === 0 ? (
            <p className="mt-2 text-sm font-semibold text-slate-500">
              {copy.emptyPreview}
            </p>
          ) : (
            <div className="mt-3 max-h-72 overflow-y-auto pr-1">
              <ul className="grid gap-2">
                {parsed.rows.map((row) => {
                  const week = weekByNumber.get(row.weekNumber);

                  return (
                    <li
                      key={row.weekNumber}
                      className="flex flex-col gap-2 rounded-xl border border-slate-200 bg-white p-3 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0">
                        <p className="font-black text-slate-950">
                          {copy.week} {row.weekNumber}
                        </p>
                        <p className="truncate text-xs font-semibold text-slate-500">
                          {week?.mainTheme}
                        </p>
                      </div>
                      <a
                        href={row.folderUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-10 shrink-0 items-center justify-center rounded-lg border border-blue-200 bg-blue-50 px-3 text-xs font-black text-blue-800 transition hover:bg-blue-100"
                      >
                        {copy.open} ↗
                      </a>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </div>

        <div className="mt-4 flex flex-col gap-3 rounded-xl border border-violet-200 bg-violet-50 p-4 lg:flex-row lg:items-center lg:justify-between">
          <p className="text-sm font-bold leading-6 text-violet-900">
            {copy.allOrNothing}
          </p>
          <SubmitButton
            pendingText={copy.pending}
            variant="primary"
            disabled={!canSubmit}
            className="min-h-12 shrink-0"
          >
            {copy.submit}
          </SubmitButton>
        </div>
      </form>
    </section>
  );
}
