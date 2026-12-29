"use client";

import { useEffect, useState } from "react";
import { IconLoader2, IconSend } from "@tabler/icons-react";
import { addCommentAction } from "@/actions/comment.actions";
import { Button } from "@/components/ui/Button";
import { keepValuesOnSubmit, useToastAction } from "@/lib/hooks/useToastAction";
import { COMMENT_MAX_LENGTH } from "@/lib/validators/comment.schema";

export function CommentForm({ productId }: { productId: string }) {
  const [body, setBody] = useState("");
  const [state, formAction, pending] = useToastAction(addCommentAction);

  useEffect(() => {
    if (state?.ok) setBody("");
  }, [state]);

  return (
    <form onSubmit={keepValuesOnSubmit(formAction)}>
      <input type="hidden" name="productId" value={productId} />
      <label htmlFor="comment-body" className="em-label">
        Write a comment
      </label>
      <textarea
        id="comment-body"
        name="body"
        rows={3}
        required
        maxLength={COMMENT_MAX_LENGTH}
        value={body}
        onChange={(event) => setBody(event.target.value)}
        readOnly={pending}
        placeholder="Ask a question or say what you think about this product."
        className="em-textarea"
      />
      <div className="mt-2 flex items-center justify-between gap-3">
        <span className="em-field-hint">
          {body.length}/{COMMENT_MAX_LENGTH}
        </span>
        <Button type="submit" disabled={pending || body.trim().length === 0}>
          {pending ? (
            <IconLoader2 className="size-4 animate-spin" aria-hidden="true" />
          ) : (
            <IconSend className="size-4" aria-hidden="true" />
          )}
          Post comment
        </Button>
      </div>
    </form>
  );
}

export default CommentForm;
