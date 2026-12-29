/**
 * Shared helpers for Server Actions (NOT a "use server" module — these are
 * imported by the action modules only).
 */
import { ZodError, type ZodType } from "zod";
import { DomainError, type ActionState } from "@/types";

/** ZodError → field name → messages (dot-joined paths). */
export function fieldErrorsFromZod(error: ZodError): Record<string, string[]> {
  const errors: Record<string, string[]> = {};
  for (const issue of error.issues) {
    const key = issue.path.length > 0 ? issue.path.join(".") : "form";
    const existing = errors[key];
    if (existing) existing.push(issue.message);
    else errors[key] = [issue.message];
  }
  return errors;
}

/**
 * Convert any thrown value into a serialisable ActionState. Expected business
 * failures (DomainError) keep their message and field errors; Zod errors become
 * field errors; everything else is logged server-side and shown generically.
 */
export function toActionError(error: unknown): ActionState {
  if (error instanceof DomainError) {
    return {
      ok: false,
      message: error.message,
      ...(error.fieldErrors ? { fieldErrors: error.fieldErrors } : {}),
    };
  }
  if (error instanceof ZodError) {
    const fieldErrors = fieldErrorsFromZod(error);
    const first = error.issues[0]?.message;
    return {
      ok: false,
      message: first ? `${first}` : "Please check the highlighted fields.",
      fieldErrors,
    };
  }
  console.error("[action] unexpected error:", error);
  return { ok: false, message: "Something went wrong. Please try again." };
}

/** Parse with a Zod schema; throws ZodError on invalid input (handled by toActionError). */
export function parseInput<T extends ZodType>(schema: T, input: unknown): T["_output"] {
  return schema.parse(input);
}

/** Read a trimmed string field; empty strings become undefined. */
export function optionalString(formData: FormData, key: string): string | undefined {
  const value = formData.get(key);
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

/** Read a trimmed string field ("" when missing). */
export function stringField(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

/** Checkbox → true only when checked. */
export function checkboxField(formData: FormData, key: string): true | undefined {
  const value = formData.get(key);
  return value === "on" || value === "true" || value === "1" ? true : undefined;
}

/** Parse a JSON string field into an array of strings (invalid → []). */
export function stringArrayField(formData: FormData, key: string): string[] {
  const raw = formData.get(key);
  if (typeof raw !== "string" || raw.trim().length === 0) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((entry): entry is string => typeof entry === "string");
  } catch {
    return [];
  }
}
