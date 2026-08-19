"use client";

import Link from "next/link";
import { useFormStatus } from "react-dom";
import {
  archiveAnnouncement,
  copyArchivedAnnouncement,
  publishAnnouncement,
} from "@/app/duyurular/[id]/actions";

type AnnouncementStatus = "draft" | "published" | "archived";

type Labels = {
  edit: string;
  publish: string;
  archive: string;
  copy: string;
  publishConfirm: string;
  archiveConfirm: string;
  copyConfirm: string;
};

type Props = {
  announcementId: string;
  status: AnnouncementStatus;
  labels: Labels;
};

function ActionButton({
  children,
  tone,
}: {
  children: string;
  tone: "primary" | "danger" | "neutral";
}) {
  const { pending } = useFormStatus();

  const className =
    tone === "primary"
      ? "inline-flex min-h-11 items-center justify-center rounded-xl bg-[#264253] px-4 py-2.5 text-sm font-black text-white transition hover:bg-[#1b3140] disabled:cursor-not-allowed disabled:bg-slate-300"
      : tone === "danger"
        ? "inline-flex min-h-11 items-center justify-center rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm font-black text-rose-700 transition hover:bg-rose-100 disabled:cursor-not-allowed disabled:opacity-50"
        : "inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-black text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50";

  return (
    <button type="submit" disabled={pending} className={className}>
      {pending ? "…" : children}
    </button>
  );
}

export default function AnnouncementAdminActions({
  announcementId,
  status,
  labels,
}: Props) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {status !== "archived" && (
        <Link
          href={`/duyurular/${announcementId}/duzenle`}
          className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-black text-slate-700 transition hover:bg-slate-50"
        >
          {labels.edit}
        </Link>
      )}

      {status === "draft" && (
        <form
          action={publishAnnouncement}
          onSubmit={(event) => {
            if (!window.confirm(labels.publishConfirm)) {
              event.preventDefault();
            }
          }}
        >
          <input
            type="hidden"
            name="announcementId"
            value={announcementId}
          />
          <ActionButton tone="primary">
            {labels.publish}
          </ActionButton>
        </form>
      )}

      {status !== "archived" && (
        <form
          action={archiveAnnouncement}
          onSubmit={(event) => {
            if (!window.confirm(labels.archiveConfirm)) {
              event.preventDefault();
            }
          }}
        >
          <input
            type="hidden"
            name="announcementId"
            value={announcementId}
          />
          <ActionButton tone="danger">
            {labels.archive}
          </ActionButton>
        </form>
      )}

      {status === "archived" && (
        <form
          action={copyArchivedAnnouncement}
          onSubmit={(event) => {
            if (!window.confirm(labels.copyConfirm)) {
              event.preventDefault();
            }
          }}
        >
          <input
            type="hidden"
            name="announcementId"
            value={announcementId}
          />
          <ActionButton tone="neutral">
            {labels.copy}
          </ActionButton>
        </form>
      )}
    </div>
  );
}