import { IconAlertTriangle, IconCheck } from "@tabler/icons-react";
import { cn } from "@/lib/utils/cn";

export type StepStatus = "complete" | "current" | "upcoming" | "error";

export interface StepItem {
  label: string;
  description?: string;
  status: StepStatus;
}

export interface StepperProps {
  steps: StepItem[];
  /** Accessible label for the progress list. */
  ariaLabel?: string;
  className?: string;
}

const CIRCLE_CLASSES: Record<StepStatus, string> = {
  complete: "border-brand bg-brand text-white",
  current: "border-brand bg-white text-brand-dark ring-4 ring-brand/10",
  upcoming: "border-line bg-white text-ink-faint",
  error: "border-danger bg-danger text-white",
};

const LABEL_CLASSES: Record<StepStatus, string> = {
  complete: "text-ink",
  current: "text-brand-dark",
  upcoming: "text-ink-faint",
  error: "text-danger",
};

/**
 * Horizontal progress stepper (used for the escrow timeline). Works on small
 * screens because labels are short and descriptions wrap under each step.
 */
export function Stepper({ steps, ariaLabel = "Progress", className }: StepperProps) {
  return (
    <ol aria-label={ariaLabel} className={cn("flex w-full items-start", className)}>
      {steps.map((step, index) => {
        const isLast = index === steps.length - 1;
        return (
          <li key={`${step.label}-${index}`} className="relative flex min-w-0 flex-1 flex-col">
            <div className="flex items-center">
              <span
                className={cn(
                  "z-10 flex size-8 shrink-0 items-center justify-center rounded-full border-2 text-xs font-bold",
                  CIRCLE_CLASSES[step.status],
                )}
                aria-hidden="true"
              >
                {step.status === "complete" ? (
                  <IconCheck className="size-4" stroke={3} />
                ) : step.status === "error" ? (
                  <IconAlertTriangle className="size-4" stroke={2.5} />
                ) : (
                  index + 1
                )}
              </span>
              {!isLast ? (
                <span
                  className={cn(
                    "h-0.5 flex-1 rounded-full",
                    step.status === "complete" ? "bg-brand" : "bg-line",
                  )}
                  aria-hidden="true"
                />
              ) : null}
            </div>
            <div className={cn("mt-2 pr-3", !isLast && "sm:pr-4")}>
              <p className={cn("text-xs font-semibold leading-4 sm:text-sm", LABEL_CLASSES[step.status])}>
                {step.label}
                <span className="sr-only">
                  {step.status === "complete"
                    ? " (completed)"
                    : step.status === "current"
                      ? " (current step)"
                      : step.status === "error"
                        ? " (needs attention)"
                        : " (upcoming)"}
                </span>
              </p>
              {step.description ? (
                <p className="mt-1 text-[11px] leading-4 text-ink-muted sm:text-xs">{step.description}</p>
              ) : null}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

export default Stepper;
