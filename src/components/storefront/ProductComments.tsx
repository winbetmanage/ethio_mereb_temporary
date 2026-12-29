import Link from "next/link";
import { IconMessageCircle } from "@tabler/icons-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { formatDateTime } from "@/lib/utils/badges";
import type { ProductCommentItem } from "@/types";
import { CommentForm } from "./CommentForm";
import { DeleteCommentButton } from "./DeleteCommentButton";

export interface ProductCommentsProps {
  productId: string;
  /** This product's page, used to come back after logging in. */
  path: string;
  signedIn: boolean;
  total: number;
  comments: ProductCommentItem[];
  pageSize: number;
}

/** Comment section of the product page. */
export function ProductComments({ productId, path, signedIn, total, comments, pageSize }: ProductCommentsProps) {
  return (
    <section id="comments" className="mt-12 scroll-mt-24">
      <h2 className="em-section-title">
        Comments{total > 0 ? <span className="ml-2 font-semibold text-ink-faint">{total}</span> : null}
      </h2>

      <div className="em-card mt-4 p-5 sm:p-6">
        {signedIn ? (
          <CommentForm productId={productId} />
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-ink-muted">Log in to write a comment about this product.</p>
            <Button href={`/login?next=${encodeURIComponent(path)}`} variant="outline" size="sm">
              Log in
            </Button>
          </div>
        )}

        {comments.length === 0 ? (
          <div className="mt-5 border-t border-line pt-6 text-center">
            <IconMessageCircle className="mx-auto size-7 text-ink-faint" aria-hidden="true" />
            <p className="mt-2 text-sm font-semibold text-ink">No comments yet</p>
            <p className="mt-1 text-xs text-ink-muted">Be the first to say something about this product.</p>
          </div>
        ) : (
          <ul className="mt-5 divide-y divide-line border-t border-line">
            {comments.map((comment) => (
              <li key={comment.id} className="flex gap-3 py-4 last:pb-0">
                <span
                  className="flex size-9 shrink-0 items-center justify-center rounded-full bg-brand-light text-sm font-bold text-brand-dark"
                  aria-hidden="true"
                >
                  {comment.authorName.charAt(0).toUpperCase()}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
                      <span className="break-words text-sm font-semibold text-ink">{comment.authorName}</span>
                      {comment.isMine ? <span className="text-xs text-ink-muted">(you)</span> : null}
                      {comment.authorBadge ? (
                        <Badge tone={comment.authorBadge === "Admin" ? "gold" : "brand"}>{comment.authorBadge}</Badge>
                      ) : null}
                      <time dateTime={comment.createdAt} className="text-xs text-ink-faint">
                        {formatDateTime(comment.createdAt)}
                      </time>
                    </div>
                    {comment.canDelete ? (
                      <DeleteCommentButton commentId={comment.id} isMine={comment.isMine} />
                    ) : null}
                  </div>
                  <p className="mt-1 whitespace-pre-line break-words text-sm leading-6 text-ink-muted">
                    {comment.body}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        )}

        {total > comments.length ? (
          <div className="mt-4 text-center">
            <Link
              href={`${path}?comments=${comments.length + pageSize}`}
              scroll={false}
              className="focus-ring rounded-lg px-2 py-1 text-sm font-semibold text-brand-dark hover:underline"
            >
              Show older comments
            </Link>
          </div>
        ) : null}
      </div>
    </section>
  );
}

export default ProductComments;
