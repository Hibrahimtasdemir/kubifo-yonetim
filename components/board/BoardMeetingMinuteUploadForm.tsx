"use client";

import { type FormEvent, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import {
  createBoardMeetingMinuteUploadTicket,
  finalizeBoardMeetingMinuteUpload,
} from "@/app/yonetim-kurulu/protokoller/actions";
import {
  BOARD_MEETING_MINUTE_ACCEPT_ATTRIBUTE,
  BOARD_MEETING_MINUTES_BUCKET,
  MAX_BOARD_MEETING_MINUTE_BYTES,
} from "@/lib/board/meeting-minutes";
import { createClient } from "@/lib/supabase/client";
import ToastNotification from "@/components/ui/ToastNotification";

type BoardMeetingMinuteUploadFormProps = {
  defaultMeetingDate: string;
};

type ToastState = {
  id: number;
  type: "success" | "error";
  title: string;
  description: string;
};

const ERROR_MESSAGES_TR: Record<string, string> = {
  "invalid-meeting-date": "Geçerli bir toplantı tarihi girin.",
  "invalid-title": "Başlık 2 ile 200 karakter arasında olmalıdır.",
  "meeting-number-too-long": "Toplantı numarası en fazla 50 karakter olabilir.",
  "location-too-long": "Toplantı yeri en fazla 200 karakter olabilir.",
  "attendees-too-long": "Katılımcı bilgisi en fazla 2000 karakter olabilir.",
  "summary-too-long": "Açıklama en fazla 3000 karakter olabilir.",
  "invalid-status": "Geçerli bir protokol durumu seçin.",
  "invalid-file-name": "Geçerli bir dosya seçin.",
  "invalid-file-size": "Dosya boyutu 15 MB sınırını aşıyor.",
  "unsupported-file-type": "Yalnızca PDF veya DOCX dosyası yükleyebilirsin.",
  "upload-ticket-failed": "Dosya yükleme bağlantısı oluşturulamadı.",
  "storage-upload-failed": "Dosya Supabase Storage'a yüklenemedi.",
  "invalid-storage-path": "Dosya yolu doğrulanamadı.",
  "metadata-save-failed": "Protokol kaydı oluşturulamadı.",
  generic: "İşlem tamamlanamadı. Lütfen tekrar deneyin.",
};

const ERROR_MESSAGES_DE: Record<string, string> = {
  "invalid-meeting-date": "Bitte ein gültiges Sitzungsdatum eingeben.",
  "invalid-title": "Der Titel muss zwischen 2 und 200 Zeichen lang sein.",
  "meeting-number-too-long": "Die Sitzungsnummer darf höchstens 50 Zeichen lang sein.",
  "location-too-long": "Der Sitzungsort darf höchstens 200 Zeichen lang sein.",
  "attendees-too-long": "Teilnehmerangaben dürfen höchstens 2000 Zeichen lang sein.",
  "summary-too-long": "Die Beschreibung darf höchstens 3000 Zeichen lang sein.",
  "invalid-status": "Bitte einen gültigen Protokollstatus auswählen.",
  "invalid-file-name": "Bitte eine gültige Datei auswählen.",
  "invalid-file-size": "Die Datei überschreitet die Grenze von 15 MB.",
  "unsupported-file-type": "Es können nur PDF- oder DOCX-Dateien hochgeladen werden.",
  "upload-ticket-failed": "Upload-Link konnte nicht erstellt werden.",
  "storage-upload-failed": "Datei konnte nicht in Supabase Storage hochgeladen werden.",
  "invalid-storage-path": "Dateipfad konnte nicht validiert werden.",
  "metadata-save-failed": "Protokolleintrag konnte nicht erstellt werden.",
  generic: "Vorgang konnte nicht abgeschlossen werden. Bitte erneut versuchen.",
};

function getText(formData: FormData, fieldName: string) {
  const value = formData.get(fieldName);

  return typeof value === "string" ? value.trim() : "";
}

export default function BoardMeetingMinuteUploadForm({
  defaultMeetingDate,
}: BoardMeetingMinuteUploadFormProps) {
  const tAudit4 = useTranslations("FinalI18nAudit4");
  const router = useRouter();
  const isGerman = useLocale() === "de";
  const errorMessages = isGerman ? ERROR_MESSAGES_DE : ERROR_MESSAGES_TR;
  const [toast, setToast] = useState<ToastState | null>(null);
  const [isPending, startTransition] = useTransition();

  function showError(code: string) {
    setToast({
      id: Date.now(),
      type: "error",
      title: isGerman ? "Protokoll konnte nicht gespeichert werden." : "Protokol kaydedilemedi.",
      description: errorMessages[code] ?? errorMessages.generic,
    });
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const form = event.currentTarget;
    const formData = new FormData(form);
    const protocolFile = formData.get("protocolFile");

    if (!(protocolFile instanceof File) || protocolFile.size < 1) {
      showError("invalid-file-name");
      return;
    }

    if (protocolFile.size > MAX_BOARD_MEETING_MINUTE_BYTES) {
      showError("invalid-file-size");
      return;
    }

    const metadata = {
      meetingDate: getText(formData, "meetingDate"),
      title: getText(formData, "title"),
      meetingNumber: getText(formData, "meetingNumber"),
      location: getText(formData, "location"),
      attendees: getText(formData, "attendees"),
      summary: getText(formData, "summary"),
      status: getText(formData, "status"),
    };

    startTransition(async () => {
      const ticket = await createBoardMeetingMinuteUploadTicket({
        ...metadata,
        originalFileName: protocolFile.name,
        mimeType: protocolFile.type,
        fileSizeBytes: protocolFile.size,
      });

      if (!ticket.ok) {
        showError(ticket.code);
        return;
      }

      const supabase = createClient();

      const uploadResponse = await supabase.storage
        .from(BOARD_MEETING_MINUTES_BUCKET)
        .uploadToSignedUrl(ticket.path, ticket.token, protocolFile, {
          contentType: ticket.contentType,
          upsert: false,
        });

      if (uploadResponse.error) {
        console.error("[Protokol tarayıcı yüklemesi başarısız]", {
          message: uploadResponse.error.message,
        });

        showError("storage-upload-failed");
        return;
      }

      const finalizeResult = await finalizeBoardMeetingMinuteUpload({
        ...metadata,
        storagePath: ticket.path,
        originalFileName: protocolFile.name,
        mimeType: ticket.contentType,
        fileSizeBytes: protocolFile.size,
      });

      if (!finalizeResult.ok) {
        showError(finalizeResult.code);
        return;
      }

      router.push(
        `/yonetim-kurulu/protokoller/${finalizeResult.id}?success=created`
      );
      router.refresh();
    });
  }

  return (
    <>
      {toast && (
        <ToastNotification
          key={toast.id}
          type={toast.type}
          title={toast.title}
          description={toast.description}
        />
      )}

      <form
        onSubmit={handleSubmit}
        className="space-y-6 rounded-3xl bg-white p-6 shadow-sm"
      >
        <div className="grid gap-5 md:grid-cols-2">
          <div>
            <label
              htmlFor="meetingDate"
              className="mb-2 block text-sm font-bold"
            >
              {isGerman ? "Sitzungsdatum *" : "Toplantı Tarihi *"}
            </label>

            <input
              id="meetingDate"
              name="meetingDate"
              type="date"
              required
              defaultValue={defaultMeetingDate}
              className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-[#264253]"
            />
          </div>

          <div>
            <label
              htmlFor="meetingNumber"
              className="mb-2 block text-sm font-bold"
            >
              {isGerman ? "Sitzungsnr." : "Toplantı No"}
            </label>

            <input
              id="meetingNumber"
              name="meetingNumber"
              maxLength={50}
              placeholder={isGerman ? "z. B. 2026/08" : "Örn. 2026/08"}
              className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-[#264253]"
            />
          </div>

          <div className="md:col-span-2">
            <label htmlFor="title" className="mb-2 block text-sm font-bold">
              {isGerman ? "Titel *" : "Başlık *"}
            </label>

            <input
              id="title"
              name="title"
              required
              minLength={2}
              maxLength={200}
              placeholder={isGerman ? "z. B. Vorstandssitzung August 2026" : "Örn. Ağustos 2026 Yönetim Kurulu Toplantısı"}
              className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-[#264253]"
            />
          </div>

          <div className="md:col-span-2">
            <label
              htmlFor="location"
              className="mb-2 block text-sm font-bold"
            >
              {isGerman ? "Sitzungsort" : "Toplantı Yeri"}
            </label>

            <input
              id="location"
              name="location"
              maxLength={200}
              placeholder={isGerman ? "z. B. KUBIFO Vereinszentrum" : "Örn. KUBIFO Dernek Merkezi"}
              className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-[#264253]"
            />
          </div>

          <div className="md:col-span-2">
            <label
              htmlFor="attendees"
              className="mb-2 block text-sm font-bold"
            >
              {isGerman ? "Teilnehmer" : "Katılımcılar"}
            </label>

            <textarea
              id="attendees"
              name="attendees"
              rows={3}
              maxLength={2000}
              placeholder={isGerman ? "Teilnehmende Vorstandsmitglieder eintragen." : "Toplantıya katılan yönetim kurulu üyelerini yazabilirsin."}
              className="w-full resize-y rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-[#264253]"
            />

            <p className="mt-2 text-xs text-slate-500">
              {isGerman ? "Optional · maximal 2000 Zeichen." : "İsteğe bağlı · en fazla 2000 karakter."}
            </p>
          </div>

          <div className="md:col-span-2">
            <label
              htmlFor="summary"
              className="mb-2 block text-sm font-bold"
            >
              {isGerman ? "Kurzbeschreibung / Notiz" : "Kısa Açıklama / Not"}
            </label>

            <textarea
              id="summary"
              name="summary"
              rows={4}
              maxLength={3000}
              placeholder={isGerman ? "Hauptthemen der Sitzung oder kurze Protokollnotiz." : "Toplantının ana gündemini veya protokole ilişkin kısa notu yazabilirsin."}
              className="w-full resize-y rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-[#264253]"
            />

            <p className="mt-2 text-xs text-slate-500">
              {isGerman ? "Optional · maximal 3000 Zeichen." : "İsteğe bağlı · en fazla 3000 karakter."}
            </p>
          </div>

          <div>
            <label htmlFor="status" className="mb-2 block text-sm font-bold">
              {isGerman ? "Status *" : "Durum *"}
            </label>

            <select
              id="status"
              name="status"
              required
              defaultValue="final"
              className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 outline-none focus:border-[#264253]"
            >
              <option value="draft">{isGerman ? "Entwurf" : "Taslak"}</option>
              <option value="final">{tAudit4("board.finalApproved")}</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="protocolFile"
              className="mb-2 block text-sm font-bold"
            >
              {isGerman ? "Protokolldatei *" : "Protokol Dosyası *"}
            </label>

            <input
              id="protocolFile"
              name="protocolFile"
              type="file"
              required
              accept={BOARD_MEETING_MINUTE_ACCEPT_ATTRIBUTE}
              className="block w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm file:mr-4 file:rounded-lg file:border-0 file:bg-slate-100 file:px-4 file:py-2 file:font-bold file:text-slate-700"
            />

            <p className="mt-2 text-xs text-slate-500">
              {isGerman ? "PDF oder DOCX · maximal 15 MB." : "PDF veya DOCX · en fazla 15 MB."}
            </p>
          </div>
        </div>

        <div className="rounded-2xl border border-blue-200 bg-blue-50 p-4 text-sm leading-6 text-blue-900">
          {isGerman ? "Protokolldateien werden im privaten Supabase Storage gespeichert. Dieser Bereich ist in der ersten Version nur für berechtigte Administratoren zugänglich." : "Protokol dosyaları private Supabase Storage alanında saklanır. Bu bölüm ilk sürümde yalnızca yetkili yönetici kullanıcılarına açıktır."}
        </div>

        <button
          type="submit"
          disabled={isPending}
          className="inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-[#264253] px-5 py-3 font-bold text-white transition hover:bg-[#1b3140] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isPending ? (isGerman ? "Protokoll wird hochgeladen..." : "Protokol yükleniyor...") : (isGerman ? "Protokoll speichern" : "Protokolü Kaydet")}
        </button>
      </form>
    </>
  );
}