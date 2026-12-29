"use server";
/** Product comment Server Actions. The service enforces who may delete what. */
import { revalidatePath } from "next/cache";
import { getSession } from "@/lib/auth/session";
import { commentSchema } from "@/lib/validators/comment.schema";
import { addProductComment, deleteProductComment } from "@/server/services/comment.service";
import type { ActionState } from "@/types";
import { parseInput, stringField, toActionError } from "./helpers";

export async function addCommentAction(_prevState: ActionState, formData: FormData): Promise<ActionState> {
  try {
    const session = await getSession();
    if (!session) return { ok: false, message: "Log in to write a comment." };

    const input = parseInput(commentSchema, {
      productId: stringField(formData, "productId"),
      body: stringField(formData, "body"),
    });
    const { slug } = await addProductComment({ id: session.id, role: session.role }, input);
    revalidatePath(`/product/${slug}`);
    return { ok: true, message: "Comment posted." };
  } catch (error) {
    return toActionError(error);
  }
}

export async function deleteCommentAction(_prevState: ActionState, formData: FormData): Promise<ActionState> {
  try {
    const session = await getSession();
    if (!session) return { ok: false, message: "Log in to delete your comment." };

    const { slug } = await deleteProductComment(
      { id: session.id, role: session.role },
      stringField(formData, "commentId"),
    );
    revalidatePath(`/product/${slug}`);
    return { ok: true, message: "Comment deleted." };
  } catch (error) {
    return toActionError(error);
  }
}
