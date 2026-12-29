"use client";

import { startTransition, useState } from "react";
import { IconTrash } from "@tabler/icons-react";
import { deleteCommentAction } from "@/actions/comment.actions";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { useToastAction } from "@/lib/hooks/useToastAction";

/** Shown only to the comment's writer and to admins; the server checks again. */
export function DeleteCommentButton({ commentId, isMine }: { commentId: string; isMine: boolean }) {
  const [open, setOpen] = useState(false);
  const [, formAction, pending] = useToastAction(deleteCommentAction);

  const handleConfirm = () => {
    const formData = new FormData();
    formData.set("commentId", commentId);
    startTransition(() => formAction(formData));
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Delete comment"
        title="Delete comment"
        className="focus-ring -mr-2 -mt-1.5 flex size-9 shrink-0 items-center justify-center rounded-lg text-ink-faint transition hover:bg-danger-soft hover:text-danger"
      >
        <IconTrash className="size-4" aria-hidden="true" />
      </button>
      <ConfirmDialog
        open={open}
        onClose={() => setOpen(false)}
        onConfirm={handleConfirm}
        title="Delete this comment?"
        description={isMine ? "Your comment will be removed from this page." : "This person's comment will be removed from this page."}
        note="You can't undo this."
        confirmLabel="Delete"
        variant="danger"
        loading={pending}
      />
    </>
  );
}

export default DeleteCommentButton;
