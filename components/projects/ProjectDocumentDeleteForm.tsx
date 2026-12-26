"use client";

import { useFormStatus } from "react-dom";
import { deleteProjectDocument } from "@/app/projeler/[id]/belgeler/actions";
import { buttonClass } from "@/lib/ui/button-class";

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
      className={buttonClass({ variant: "danger", size: "sm" })}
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