"use client";

import { useFormStatus } from "react-dom";
import { deleteProjectDocument } from "@/app/projeler/[id]/belgeler/actions";

type Props = {
  projectId: string;
  documentId: string;
  label: string;
  pendingLabel: string;
  confirmMessage: string;
};

function DeleteButton({
  label,
  pendingLabel,
}: Pick<Props, "label" | "pendingLabel">) {
  const { pending } = useFormStatus();

  return (
    <button
      type="submit"
      disabled={pending}
      className="inline-flex min-h-10 items-center justify-center rounded-xl bg-rose-600 px-4 py-2 text-sm font-bold text-white transition hover:bg-rose-700 disabled:cursor-not-allowed disabled:opacity-60"
    >
      {pending ? pendingLabel : label}
    </button>
  );
}

export default function ProjectDocumentDeleteForm({
  projectId,
  documentId,
  label,
  pendingLabel,
  confirmMessage,
}: Props) {
  return (
    <form
      action={deleteProjectDocument}
      onSubmit={(event) => {
        if (!window.confirm(confirmMessage)) {
          event.preventDefault();
        }
      }}
    >
      <input
        type="hidden"
        name="projectId"
        value={projectId}
      />
      <input
        type="hidden"
        name="documentId"
        value={documentId}
      />

      <DeleteButton
        label={label}
        pendingLabel={pendingLabel}
      />
    </form>
  );
}