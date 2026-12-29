"use client";

import { useState } from "react";
import { IconLoader2, IconSend, IconStar } from "@tabler/icons-react";
import { submitReviewAction } from "@/actions/buyer-order.actions";
import { Button } from "@/components/ui/Button";
import { useToastAction } from "@/lib/hooks/useToastAction";
import { cn } from "@/lib/utils/cn";

export interface ReviewFormProps {
  orderId: string;
  orderItemId: string;
  productTitle: string;
}

/** Verified-buyer review form shown on completed order items that have no review yet. */
export function ReviewForm({ orderId, orderItemId, productTitle }: ReviewFormProps) {
  const [state, formAction, pending] = useToastAction(submitReviewAction);
  const [rating, setRating] = useState(0);
  const [hover, setHover] = useState(0);

  const fieldErrors = state && !state.ok ? (state.fieldErrors ?? {}) : {};
  const shown = hover || rating;

  return (
    <form action={formAction} className="rounded-2xl border border-line bg-surface-muted/50 p-4">
      <input type="hidden" name="orderId" value={orderId} />
      <input type="hidden" name="orderItemId" value={orderItemId} />
      <input type="hidden" name="rating" value={rating} />

      <p className="text-sm font-semibold text-ink">Review “{productTitle}”</p>
      <p className="mt-0.5 text-xs text-ink-muted">
        Only buyers with a completed order can review. Your first name and last initial are shown publicly.
      </p>

      <div className="mt-3">
        <span className="em-label" id={`rating-label-${orderItemId}`}>
          Your rating<span className="ml-0.5 text-danger">*</span>
        </span>
        <div className="flex items-center gap-1" role="radiogroup" aria-labelledby={`rating-label-${orderItemId}`}>
          {[1, 2, 3, 4, 5].map((value) => (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={rating === value}
              aria-label={`${value} star${value === 1 ? "" : "s"}`}
              onClick={() => setRating(value)}
              onMouseEnter={() => setHover(value)}
              onMouseLeave={() => setHover(0)}
              className="focus-ring rounded-lg p-1 transition hover:scale-110"
            >
              <IconStar
                className={cn(
                  "size-6",
                  value <= shown ? "fill-accent text-accent" : "fill-transparent text-line",
                )}
                aria-hidden="true"
              />
            </button>
          ))}
          <span className="ml-2 text-xs font-medium text-ink-muted">
            {rating > 0 ? `${rating} / 5` : "Tap to rate"}
          </span>
        </div>
        {fieldErrors.rating?.[0] ? (
          <p className="em-field-error" role="alert">{fieldErrors.rating[0]}</p>
        ) : null}
      </div>

      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor={`review-title-${orderItemId}`} className="em-label">
            Headline <span className="font-normal text-ink-faint">(optional)</span>
          </label>
          <input
            id={`review-title-${orderItemId}`}
            name="title"
            type="text"
            maxLength={100}
            placeholder="Sum it up in a few words"
            className="em-input"
          />
          {fieldErrors.title?.[0] ? <p className="em-field-error" role="alert">{fieldErrors.title[0]}</p> : null}
        </div>
        <div className="sm:row-span-2">
          <label htmlFor={`review-comment-${orderItemId}`} className="em-label">
            Your experience <span className="font-normal text-ink-faint">(optional)</span>
          </label>
          <textarea
            id={`review-comment-${orderItemId}`}
            name="comment"
            rows={3}
            maxLength={1500}
            placeholder="Was the delivery on time? Did it match the description?"
            className="em-textarea"
          />
          {fieldErrors.comment?.[0] ? <p className="em-field-error" role="alert">{fieldErrors.comment[0]}</p> : null}
        </div>
      </div>

      {state && !state.ok && state.message && !fieldErrors.rating ? (
        <p className="em-field-error" role="alert">{state.message}</p>
      ) : null}

      <Button type="submit" size="sm" disabled={pending || rating === 0} className="mt-3">
        {pending ? <IconLoader2 className="size-4 animate-spin" aria-hidden="true" /> : <IconSend className="size-4" aria-hidden="true" />}
        Publish review
      </Button>
      {rating === 0 ? <span className="ml-2 text-xs text-ink-faint">Choose a star rating to continue.</span> : null}
    </form>
  );
}

export default ReviewForm;
