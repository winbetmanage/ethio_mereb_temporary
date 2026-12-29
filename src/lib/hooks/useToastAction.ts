"use client";

import { startTransition, useActionState, type FormEvent } from "react";
import { unstable_rethrow } from "next/navigation";
import { toast } from "@/components/shadcn/sonner";
import type { ActionState } from "@/types";

type FormServerAction = (prevState: ActionState, formData: FormData) => Promise<ActionState>;

/**
 * `useActionState` that also shows the result as a toast.
 *
 * The toast is raised as soon as the server answers, not from an effect: a
 * successful action often removes its own form from the page (an approved
 * payment leaves the queue), and an effect on it would then never run.
 */
export function useToastAction(action: FormServerAction) {
  return useActionState<ActionState, FormData>(async (prevState, formData) => {
    let result: ActionState;
    try {
      result = await action(prevState, formData);
    } catch (error) {
      unstable_rethrow(error); // redirects and not-found are handled by Next.js
      result = { ok: false, message: "That didn't go through. Check your connection and try again." };
    }
    if (result?.ok) toast.success(result.message ?? "Saved.");
    else if (result?.message) toast.error(result.message, { duration: 8000 });
    return result;
  }, null);
}

/**
 * onSubmit handler that keeps what the user typed. React clears a form after
 * its `action` runs, which would empty every field when one of them is wrong.
 */
export function keepValuesOnSubmit(formAction: (formData: FormData) => void) {
  return (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    startTransition(() => formAction(formData));
  };
}
